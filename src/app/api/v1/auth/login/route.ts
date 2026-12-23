import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/server/db';
import { loadActorByUserId, SESSION_COOKIE, signSessionToken } from '@/server/auth';
import { jsonError } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { DEMO_PASSWORD } from '@/domain/rbac';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      email?: string;
      userId?: string;
      password?: string;
    };
    const email = body.email?.trim().toLowerCase();
    const userId = body.userId?.trim();
    const password = body.password;

    if (!email && !userId) {
      throw new DomainError('INVALID_INPUT', 'Provide email or userId to sign in.', 422);
    }

    if (typeof password === 'string' && password.length > 0 && password !== DEMO_PASSWORD) {
      throw new DomainError(
        'INVALID_CREDENTIALS',
        `Invalid password. For pilot demo accounts, use ${DEMO_PASSWORD}.`,
        401,
      );
    }

    const userRes = await query<{ id: string }>(
      `SELECT id FROM users WHERE ${userId ? 'id = $1' : 'lower(email) = $1'} AND status = 'active' LIMIT 1`,
      [userId ?? email],
    );

    const foundId = userRes.rows[0]?.id;
    if (!foundId) {
      throw new DomainError('ACCOUNT_NOT_FOUND', 'No active account found for that email.', 404);
    }

    const actor = await loadActorByUserId(foundId);
    if (!actor) {
      throw new DomainError(
        'NO_ACTIVE_MEMBERSHIP',
        'Account has no active organisation membership.',
        403,
      );
    }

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
