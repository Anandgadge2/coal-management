import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export const authRouter = Router();

const SESSION_COOKIE = 'coalflow_session';

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (env.nodeEnv === 'production') {
    throw new Error('SESSION_SECRET (min 32 chars) must be configured in backend.');
  }
  return 'coalflow-local-dev-secret-key-do-not-use-in-prod';
}

function signSessionToken(userId: string, ttlSeconds = 86400 * 7): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ userId, exp }), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { userId: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      userId?: string;
      exp?: number;
    };
    if (!parsed.userId || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return { userId: parsed.userId };
  } catch {
    return null;
  }
}

function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.cookie;
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(422).json({ code: 'INVALID_INPUT', message: 'Email and password are required.' });
      return;
    }

    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(env.demoPassword, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      return;
    }

    const q = await pool.query(
      `SELECT
         u.id AS user_id, u.display_name, u.email,
         m.id AS membership_id, m.role, m.site_id,
         o.id AS org_id, o.name AS org_name, o.kind AS org_kind,
         r.name AS role_name, r.home_path,
         s.name AS site_name,
         COALESCE(
           (SELECT array_agg(rp.permission_key ORDER BY rp.permission_key ASC)
            FROM role_permissions rp WHERE rp.role_key = m.role),
           ARRAY[]::text[]
         ) AS permissions
       FROM users u
       JOIN memberships m ON m.user_id = u.id AND m.active = true
       JOIN organisations o ON o.id = m.org_id AND o.status = 'active'
       LEFT JOIN roles r ON r.key = m.role
       LEFT JOIN sites s ON s.id = m.site_id
       WHERE lower(u.email) = $1 AND u.status = 'active'
       ORDER BY m.created_at ASC
       LIMIT 1`,
      [email],
    );

    const row = q.rows[0];
    if (!row) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(row.user_id);
    const isProd = env.nodeEnv === 'production';
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
      maxAge: 86400 * 7 * 1000,
    });

    res.json({
      actor: {
        userId: row.user_id,
        displayName: row.display_name,
        email: row.email,
        membership: {
          membershipId: row.membership_id,
          orgId: row.org_id,
          orgName: row.org_name,
          orgKind: row.org_kind,
          role: row.role,
          roleName: row.role_name || row.role,
          homePath: row.home_path || '/supply',
          permissions: row.permissions ?? [],
          siteId: row.site_id,
          siteName: row.site_name,
        },
      },
    });
  } catch (err) {
    logger.error('Login error', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
});

authRouter.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

authRouter.get('/me', async (req: Request, res: Response) => {
  try {
    const token = readCookie(req, SESSION_COOKIE);
    if (!token) {
      res.status(401).json({ code: 'UNAUTHENTICATED', message: 'Authentication required.' });
      return;
    }
    const verified = verifySessionToken(token);
    if (!verified) {
      res.status(401).json({ code: 'UNAUTHENTICATED', message: 'Session expired.' });
      return;
    }
    const q = await pool.query(
      `SELECT
         u.id AS user_id, u.display_name, u.email,
         m.id AS membership_id, m.role, m.site_id,
         o.id AS org_id, o.name AS org_name, o.kind AS org_kind,
         r.name AS role_name, r.home_path,
         s.name AS site_name,
         COALESCE(
           (SELECT array_agg(rp.permission_key ORDER BY rp.permission_key ASC)
            FROM role_permissions rp WHERE rp.role_key = m.role),
           ARRAY[]::text[]
         ) AS permissions
       FROM users u
       JOIN memberships m ON m.user_id = u.id AND m.active = true
       JOIN organisations o ON o.id = m.org_id AND o.status = 'active'
       LEFT JOIN roles r ON r.key = m.role
       LEFT JOIN sites s ON s.id = m.site_id
       WHERE u.id = $1 AND u.status = 'active'
       ORDER BY m.created_at ASC
       LIMIT 1`,
      [verified.userId],
    );
    const row = q.rows[0];
    if (!row) {
      res.status(401).json({ code: 'UNAUTHENTICATED', message: 'Account not found.' });
      return;
    }
    res.json({
      actor: {
        userId: row.user_id,
        displayName: row.display_name,
        email: row.email,
        membership: {
          membershipId: row.membership_id,
          orgId: row.org_id,
          orgName: row.org_name,
          orgKind: row.org_kind,
          role: row.role,
          roleName: row.role_name || row.role,
          homePath: row.home_path || '/supply',
          permissions: row.permissions ?? [],
          siteId: row.site_id,
          siteName: row.site_name,
        },
      },
    });
  } catch (err) {
    logger.error('GET /api/v1/auth/me error', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
});
