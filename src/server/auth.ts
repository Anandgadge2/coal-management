import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { query } from './db';
import type { Role } from '@/domain/types';
import { DomainError } from '@/domain/quota';

export const SESSION_COOKIE = 'coalflow_session';

export interface ActiveMembership {
  membershipId: string;
  orgId: string;
  orgName: string;
  orgKind: 'supplier' | 'buyer' | 'transporter' | 'authority';
  role: Role;
  siteId: string | null;
  siteName: string | null;
}

export interface ActorSession {
  userId: string;
  displayName: string;
  email: string;
  membership: ActiveMembership;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    // Fallback deterministic secret only if env var wasn't configured yet,
    // though production deployment should always set SESSION_SECRET.
    return process.env.VERCEL_PROJECT_ID || 'coalflow-prod-fallback-secret-key';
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

export function verifySessionToken(token: string): { userId: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      userId?: string;
      exp?: number;
    };
    if (!parsed.userId || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { userId: parsed.userId, exp: parsed.exp };
  } catch {
    return null;
  }
}

export async function loadActorByUserId(userId: string): Promise<ActorSession | null> {
  const res = await query<{
    user_id: string;
    display_name: string;
    email: string;
    user_status: string;
    membership_id: string;
    org_id: string;
    org_name: string;
    org_kind: 'supplier' | 'buyer' | 'transporter' | 'authority';
    role: Role;
    site_id: string | null;
    site_name: string | null;
  }>(
    `SELECT
       u.id AS user_id,
       u.display_name,
       u.email,
       u.status AS user_status,
       m.id AS membership_id,
       o.id AS org_id,
       o.name AS org_name,
       o.kind AS org_kind,
       m.role,
       m.site_id,
       s.name AS site_name
     FROM users u
     JOIN memberships m ON m.user_id = u.id AND m.active = true
     JOIN organisations o ON o.id = m.org_id AND o.status = 'active'
     LEFT JOIN sites s ON s.id = m.site_id
     WHERE u.id = $1 AND u.status = 'active'
     ORDER BY m.created_at ASC
     LIMIT 1`,
    [userId],
  );

  const row = res.rows[0];
  if (!row) return null;

  return {
    userId: row.user_id,
    displayName: row.display_name,
    email: row.email,
    membership: {
      membershipId: row.membership_id,
      orgId: row.org_id,
      orgName: row.org_name,
      orgKind: row.org_kind,
      role: row.role,
      siteId: row.site_id,
      siteName: row.site_name,
    },
  };
}

export async function getSessionActor(): Promise<ActorSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  return loadActorByUserId(verified.userId);
}

export async function requireSessionActor(allowedRoles?: Role[]): Promise<ActorSession> {
  const actor = await getSessionActor();
  if (!actor) {
    throw new DomainError('UNAUTHENTICATED', 'Authentication required.', 401);
  }
  if (allowedRoles && !allowedRoles.includes(actor.membership.role)) {
    throw new DomainError(
      'FORBIDDEN_ROLE',
      `Role ${actor.membership.role} is not permitted for this operation.`,
      403,
    );
  }
  return actor;
}
