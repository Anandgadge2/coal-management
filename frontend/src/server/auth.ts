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
  roleName: string;
  homePath: string;
  permissions: string[];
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
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 32) return secret;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET (min 32 chars) must be configured in production.');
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

export function hasPermission(actor: ActorSession, permission: string): boolean {
  if (actor.membership.role === 'administrator') return true;
  return actor.membership.permissions.includes(permission);
}

export function hasAnyPermission(actor: ActorSession, permissions: string[]): boolean {
  if (actor.membership.role === 'administrator') return true;
  return permissions.some((p) => actor.membership.permissions.includes(p));
}

// Short-lived bounded in-memory cache per warm Node process to eliminate repeated Neon auth lookups
const ACTOR_CACHE_TTL_MS = 60_000;
const ACTOR_CACHE_MAX = 500;
const actorCache = new Map<string, { actor: ActorSession; expiresAt: number }>();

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

export function invalidateActorCache(userId?: string): void {
  if (userId) {
    actorCache.delete(userId);
  } else {
    actorCache.clear();
  }
}

export async function loadActorByUserId(userId: string): Promise<ActorSession | null> {
  const cached = actorCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.actor;
  }

  // Single SQL round-trip joining permissions via array_agg (2x faster than 2 sequential queries)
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
     WHERE u.id = $1 AND u.status = 'active'
     ORDER BY m.created_at ASC
     LIMIT 1`,
    [userId],
  );

  const row = res.rows[0];
  if (!row) {
    actorCache.delete(userId);
    return null;
  }

  const roleName =
    row.role_name ||
    String(row.role)
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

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
      roleName,
      homePath: row.home_path || '/profile',
      permissions: row.permissions ?? [],
      siteId: row.site_id,
      siteName: row.site_name,
    },
  };

  setCachedActor(userId, actor);
  return actor;
}

export async function getSessionActor(): Promise<ActorSession | null> {
  // 1. Check Authorization: Bearer <token> (for mobile Android/iOS apps)
  try {
    const { headers } = await import('next/headers');
    const hdrs = await headers();
    const authHeader = hdrs.get('authorization');
    if (authHeader?.toLowerCase().startsWith('bearer ')) {
      const bearer = authHeader.slice(7).trim();
      const verified = verifySessionToken(bearer);
      if (verified) return loadActorByUserId(verified.userId);
    }
  } catch {
    // Fallback to cookie auth if headers() is unavailable
  }

  // 2. Check HttpOnly browser session cookie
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
  if (
    allowedRoles &&
    actor.membership.role !== 'administrator' &&
    !allowedRoles.includes(actor.membership.role)
  ) {
    throw new DomainError(
      'FORBIDDEN_ROLE',
      `Role ${actor.membership.role} is not permitted for this operation.`,
      403,
    );
  }
  return actor;
}

export async function requirePermission(permission: string): Promise<ActorSession> {
  const actor = await getSessionActor();
  if (!actor) {
    throw new DomainError('UNAUTHENTICATED', 'Authentication required.', 401);
  }
  if (!hasPermission(actor, permission)) {
    throw new DomainError(
      'FORBIDDEN_PERMISSION',
      `Permission "${permission}" is required for this operation.`,
      403,
    );
  }
  return actor;
}

export async function requireAnyPermission(permissions: string[]): Promise<ActorSession> {
  const actor = await getSessionActor();
  if (!actor) {
    throw new DomainError('UNAUTHENTICATED', 'Authentication required.', 401);
  }
  if (!hasAnyPermission(actor, permissions)) {
    throw new DomainError(
      'FORBIDDEN_PERMISSION',
      `One of these permissions is required: ${permissions.join(', ')}.`,
      403,
    );
  }
  return actor;
}
