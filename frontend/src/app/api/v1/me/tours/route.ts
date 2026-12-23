import { NextRequest } from 'next/server';
import { query } from '@/server/db';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk } from '@/server/http';
import { getTourForRole } from '@/domain/v3';

export async function GET(req: NextRequest) {
  try {
    const actor = await requireSessionActor();
    const surface = req.nextUrl.searchParams.get('surface') === 'mobile' ? 'mobile' : 'web';
    const tourDef = getTourForRole(actor.membership.role);

    const res = await query<{
      tour_key: string;
      tour_version: number;
      surface: string;
      step_key: string | null;
      state: 'unseen' | 'active' | 'completed' | 'skipped';
      completed_at: string | null;
      skipped_at: string | null;
      last_event_at: string;
    }>(
      `SELECT tour_key, tour_version, surface, step_key, state, completed_at, skipped_at, last_event_at
       FROM onboarding_progress
       WHERE membership_id = $1 AND surface = $2
       ORDER BY last_event_at DESC`,
      [actor.membership.membershipId, surface],
    );

    const existing = res.rows.find(
      (r) => r.tour_key === tourDef.tourKey && r.tour_version === tourDef.version,
    );

    return jsonOk({
      activeTour: tourDef,
      progress: existing
        ? {
            tourKey: existing.tour_key,
            tourVersion: existing.tour_version,
            surface: existing.surface,
            stepKey: existing.step_key,
            state: existing.state,
            completedAt: existing.completed_at,
            skippedAt: existing.skipped_at,
            lastEventAt: existing.last_event_at,
          }
        : {
            tourKey: tourDef.tourKey,
            tourVersion: tourDef.version,
            surface,
            stepKey: null,
            state: 'unseen',
            completedAt: null,
            skippedAt: null,
            lastEventAt: null,
          },
      history: res.rows,
    });
  } catch (err) {
    return jsonError(err);
  }
}
