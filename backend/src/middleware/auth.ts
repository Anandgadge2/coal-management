import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export const SESSION_COOKIE = 'coalflow_session';

export interface ActorSession {
  userId: string;
  displayName: string;
  email: string;
  membership: {
    membershipId: string;
    orgId: string;
    orgName: string;
    orgKind: 'supplier' | 'buyer' | 'transporter' | 'authority';
    role: string;
    roleName: string;
    homePath: string;
    permissions: string[];
    siteId: string | null;
    siteName: string | null;
  };
}

export interface AuthedRequest extends Request {
  actor?: ActorSession;
}

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (env.nodeEnv === 'production') {
    throw new Error('SESSION_SECRET (min 32 chars) must be configured in backend.');
  }
  return 'coalflow-local-dev-secret-key-do-not-use-in-prod';
}

export function signSessionToken(userId: string, ttlSeconds = 86400 * 7): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ userId, exp }), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { userId: string } | null {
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

export function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.cookie;
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

const ACTOR_CACHE_MAX = 500;
const ACTOR_CACHE_TTL_MS = 30_000;
const actorCache = new Map<string, { actor: ActorSession; expiresAt: number }>();

export function invalidateBackendActorCache(userId?: string): void {
  if (userId) actorCache.delete(userId);
  else actorCache.clear();
}

function setCachedActor(userId: string, actor: ActorSession): void {
  const now = Date.now();
  if (actorCache.size >= ACTOR_CACHE_MAX) {
    for (const [k, v] of actorCache.entries()) {
      if (v.expiresAt <= now) actorCache.delete(k);
    }
    while (actorCache.size >= ACTOR_CACHE_MAX) {
      const oldest = actorCache.keys().next().value;
      if (oldest === undefined) break;
      actorCache.delete(oldest);
    }
  }
  actorCache.set(userId, { actor, expiresAt: now + ACTOR_CACHE_TTL_MS });
}

export async function loadActorByUserId(userId: string): Promise<ActorSession | null> {
  const cached = actorCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.actor;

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
    [userId],
  );
  const row = q.rows[0];
  if (!row) return null;

  const actor: ActorSession = {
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
  };
  setCachedActor(userId, actor);
  return actor;
}

export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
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
    const actor = await loadActorByUserId(verified.userId);
    if (!actor) {
      res.status(401).json({ code: 'UNAUTHENTICATED', message: 'Account not found.' });
      return;
    }
    req.actor = actor;
    next();
  } catch (err) {
    logger.error('Auth middleware error', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
}
