import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';

export const authRouter = Router();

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
    console.error('[CoalFlow Backend] Login error:', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
});
