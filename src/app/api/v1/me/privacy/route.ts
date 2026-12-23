import { NextRequest } from 'next/server';
import { query } from '@/server/db';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { maskEmail } from '@/server/security';

/**
 * DPDP Act 2023 — Data Principal Rights API
 * GET  /api/v1/me/privacy  → Access & export personal data held for the authenticated user
 * POST /api/v1/me/privacy  → Submit an audited correction or erasure request (never cascades immutable coal/audit ledgers)
 */
export async function GET() {
  try {
    const actor = await requireSessionActor();

    const [prefsRes, toursRes, reqCountRes] = await Promise.all([
      query(
        `SELECT surface, locale, reduced_motion, density, updated_at
         FROM preferences WHERE user_id = $1`,
        [actor.userId],
      ),
      query(
        `SELECT surface, tour_key, tour_version, state, completed_at, skipped_at, last_event_at
         FROM onboarding_progress
         WHERE membership_id = $1`,
        [actor.membership.membershipId],
      ),
      query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM audit WHERE actor_id = $1 AND action = 'dpdp.request'`,
        [actor.userId],
      ),
    ]);

    return jsonOk({
      framework: 'DPDP Act 2023 (India)',
      exportedAt: new Date().toISOString(),
      principal: {
        userId: actor.userId,
        displayName: actor.displayName,
        email: actor.email,
        organisation: actor.membership.orgName,
        role: actor.membership.roleName,
        site: actor.membership.siteName,
      },
      preferences: prefsRes.rows,
      onboardingProgress: toursRes.rows,
      submittedPrivacyRequests: Number(reqCountRes.rows[0]?.cnt ?? '0'),
      retentionNotice:
        'Operational quota ledgers, weighbridge slips, and audit logs are retained per statutory obligations and are not cascaded on account erasure.',
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor();
    const body = await readJsonBody<{
      requestType?: 'correction' | 'erasure' | 'consent_withdrawal' | 'grievance';
      note?: string;
    }>(req);

    const allowed = new Set(['correction', 'erasure', 'consent_withdrawal', 'grievance']);
    if (!body.requestType || !allowed.has(body.requestType)) {
      throw new DomainError(
        'INVALID_REQUEST_TYPE',
        'requestType must be correction, erasure, consent_withdrawal, or grievance.',
        422,
      );
    }

    const res = await query<{ id: string; created_at: string }>(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'dpdp.request', 'user', $1, $3::jsonb)
       RETURNING id, created_at`,
      [
        actor.userId,
        actor.membership.orgId,
        JSON.stringify({
          requestType: body.requestType,
          email: maskEmail(actor.email),
          note: (body.note ?? '').slice(0, 500),
          status: 'logged_for_dpo_review',
        }),
      ],
    );

    return jsonOk(
      {
        ticketId: res.rows[0]?.id,
        requestType: body.requestType,
        status: 'logged_for_dpo_review',
        submittedAt: res.rows[0]?.created_at,
      },
      201,
    );
  } catch (err) {
    return jsonError(err);
  }
}
