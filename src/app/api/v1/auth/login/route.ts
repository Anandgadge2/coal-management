import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/server/db';
import { loadActorByUserId, SESSION_COOKIE, signSessionToken } from '@/server/auth';
import { jsonError } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { DEMO_PASSWORD } from '@/domain/rbac';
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

    const userRes = await query<{ id: string }>(
      `SELECT id FROM users WHERE ${userId ? 'id = $1' : 'lower(email) = $1'} AND status = 'active' LIMIT 1`,
      [userId ?? email],
    );

    const foundId = userRes.rows[0]?.id;
    if (!foundId) {
      // Generic message prevents user enumeration (VAPT)
      throw new DomainError(
        'INVALID_CREDENTIALS',
        'Invalid email or password. Please check your credentials and try again.',
        401,
      );
    }

    const actor = await loadActorByUserId(foundId);
    if (!actor) {
      throw new DomainError(
        'NO_ACTIVE_MEMBERSHIP',
        'Account has no active organisation membership.',
        403,
      );
    }

    // Audit sign-in with masked email (DPDP data minimization)
    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'auth.login', 'user', $1, $3::jsonb)`,
      [actor.userId, actor.membership.orgId, JSON.stringify({ email: maskEmail(actor.email) })],
    ).catch(() => {});

    const token = signSessionToken(actor.userId);
    const res = NextResponse.json({ actor }, { status: 200 });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 86400 * 7,
    });
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
