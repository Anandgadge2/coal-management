import { NextRequest } from 'next/server';
import { query } from '@/server/db';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

const VALID_ACTIONS = new Set(['start', 'step', 'complete', 'skip', 'replay']);

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  try {
    const actor = await requireSessionActor();
    const { key } = await context.params;
    const body = await readJsonBody<{
      surface?: string;
      version?: number;
      stepKey?: string | null;
      action?: string;
    }>(req);

    const surface = body.surface === 'mobile' ? 'mobile' : 'web';
    const version = Number.isInteger(body.version) && (body.version ?? 0) >= 1 ? Number(body.version) : 1;
    const action = body.action ?? 'step';
    if (!VALID_ACTIONS.has(action)) {
      throw new DomainError('INVALID_ACTION', `Unsupported tour action: ${action}.`, 422);
    }

    const nextState =
      action === 'complete'
        ? 'completed'
        : action === 'skip'
          ? 'skipped'
          : action === 'replay' || action === 'start' || action === 'step'
            ? 'active'
            : 'active';

    const stepKey = action === 'complete' || action === 'skip' ? (body.stepKey ?? null) : (body.stepKey ?? null);

    const res = await query<{
      tour_key: string;
      tour_version: number;
      surface: string;
      step_key: string | null;
      state: string;
      completed_at: string | null;
      skipped_at: string | null;
      last_event_at: string;
    }>(
      `INSERT INTO onboarding_progress
         (membership_id, surface, tour_key, tour_version, step_key, state, completed_at, skipped_at, last_event_at)
       VALUES
         ($1, $2, $3, $4, $5, $6,
          CASE WHEN $6 = 'completed' THEN now() ELSE NULL END,
          CASE WHEN $6 = 'skipped' THEN now() ELSE NULL END,
          now())
       ON CONFLICT (membership_id, surface, tour_key, tour_version)
       DO UPDATE SET
         step_key = EXCLUDED.step_key,
         state = EXCLUDED.state,
         completed_at = CASE WHEN EXCLUDED.state = 'completed' THEN now() WHEN EXCLUDED.state = 'active' THEN NULL ELSE onboarding_progress.completed_at END,
         skipped_at = CASE WHEN EXCLUDED.state = 'skipped' THEN now() WHEN EXCLUDED.state = 'active' THEN NULL ELSE onboarding_progress.skipped_at END,
         last_event_at = now()
       RETURNING tour_key, tour_version, surface, step_key, state, completed_at, skipped_at, last_event_at`,
      [actor.membership.membershipId, surface, key, version, stepKey, nextState],
    );

    const row = res.rows[0]!;
    return jsonOk({
      tourKey: row.tour_key,
      tourVersion: row.tour_version,
      surface: row.surface,
      stepKey: row.step_key,
      state: row.state,
      completedAt: row.completed_at,
      skippedAt: row.skipped_at,
      lastEventAt: row.last_event_at,
    });
  } catch (err) {
    return jsonError(err);
  }
}
