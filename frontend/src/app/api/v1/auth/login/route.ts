import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/server/db';
import { SESSION_COOKIE, signSessionToken, type ActorSession } from '@/server/auth';
import { jsonError } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { DEMO_PASSWORD } from '@/domain/rbac';
import type { Role } from '@/domain/types';
import { checkRateLimit, getClientIp, isSameOriginRequest, maskEmail } from '@/server/security';

function constantTimeEquals(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export async function POST(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) {
      throw new DomainError('FORBIDDEN_ORIGIN', 'Cross-origin sign-in request blocked.', 403);
    }

    const ip = getClientIp(req);
    const limit = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      throw new DomainError(
        'RATE_LIMITED',
        'Too many sign-in attempts. Please wait before trying again.',
        429,
        { retryAfterSeconds: limit.retryAfterSeconds },
      );
    }

    const body = (await req.json()) as {
      email?: string;
      userId?: string;
      password?: string;
    };
    const email = body.email?.trim().toLowerCase();
    const userId = body.userId?.trim();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email && !userId) {
      throw new DomainError('INVALID_INPUT', 'Provide email or userId to sign in.', 422);
    }

    if (!password || !constantTimeEquals(password, DEMO_PASSWORD)) {
      throw new DomainError(
        'INVALID_CREDENTIALS',
        'Invalid email or password. Please check your credentials and try again.',
        401,
      );
    }

    // Single round-trip login query: user + membership + org + role + permissions (2x faster!)
    const res = await query<{
      user_id: string;
      display_name: string;
      email: string;
      membership_id: string;
      org_id: string;
      org_name: string;
      org_kind: 'supplier' | 'buyer' | 'transporter' | 'authority';
      role: Role;
      role_name: string | null;
      home_path: string | null;
      site_id: string | null;
      site_name: string | null;
      permissions: string[] | null;
    }>(
      `SELECT
         u.id AS user_id,
         u.display_name,
         u.email,
         m.id AS membership_id,
         o.id AS org_id,
         o.name AS org_name,
         o.kind AS org_kind,
         m.role,
         r.name AS role_name,
         r.home_path AS home_path,
         m.site_id,
         s.name AS site_name,
         COALESCE(
           (SELECT array_agg(rp.permission_key ORDER BY rp.permission_key ASC)
            FROM role_permissions rp
            WHERE rp.role_key = m.role),
           ARRAY[]::text[]
         ) AS permissions
       FROM users u
       JOIN memberships m ON m.user_id = u.id AND m.active = true
       JOIN organisations o ON o.id = m.org_id AND o.status = 'active'
       LEFT JOIN roles r ON r.key = m.role
       LEFT JOIN sites s ON s.id = m.site_id
       WHERE ${userId ? 'u.id = $1' : 'lower(u.email) = $1'} AND u.status = 'active'
       ORDER BY m.created_at ASC
       LIMIT 1`,
      [userId ?? email],
    );

    const row = res.rows[0];
    if (!row) {
      throw new DomainError(
        'INVALID_CREDENTIALS',
        'Invalid email or password. Please check your credentials and try again.',
        401,
      );
    }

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
        roleName:
          row.role_name ||
          String(row.role)
            .replaceAll('_', ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase()),
        homePath: row.home_path || '/profile',
        permissions: row.permissions ?? [],
        siteId: row.site_id,
        siteName: row.site_name,
      },
    };

    // Fire-and-forget audit log (never blocks login response latency)
    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'auth.login', 'user', $1, $3::jsonb)`,
      [actor.userId, actor.membership.orgId, JSON.stringify({ email: maskEmail(actor.email) })],
    ).catch(() => {});

    const token = signSessionToken(actor.userId);
    const out = NextResponse.json({ actor, token }, { status: 200 });
    out.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 86400 * 7,
    });
    return out;
  } catch (err) {
    return jsonError(err);
  }
}
