import { NextRequest } from 'next/server';
import { withTransaction } from '@/server/db';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

/**
 * Confirms loaded vehicle exit from the mine site.
 * Acceptance Case A07: blocks exit if weighbridge slip is missing or visit has an exception.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireSessionActor(['gate_officer', 'supervisor', 'administrator']);
    const { id: visitId } = await context.params;
    const body = await readJsonBody<{ exitGateId?: string }>(req);
    const exitGateId = body.exitGateId?.trim() || 'EXIT-1';

    const result = await withTransaction(async (tx) => {
      const visitRes = await tx.query<{
        id: string;
        trip_id: string;
        site_id: string;
        net_kg: string | null;
        posted_at: string | null;
        exception_reason: string | null;
        exit_at: string | null;
      }>(
        `SELECT id, trip_id, site_id, net_kg::text, posted_at, exception_reason, exit_at
         FROM visits
         WHERE id = $1
         FOR UPDATE`,
        [visitId],
      );

      const visit = visitRes.rows[0];
      if (!visit) {
        throw new DomainError('VISIT_NOT_FOUND', 'Visit not found.', 404);
      }
      if (visit.exit_at) {
        throw new DomainError('ALREADY_EXITED', 'Vehicle exit has already been recorded.', 409);
      }
      if (visit.exception_reason) {
        throw new DomainError(
          'EXIT_BLOCKED_EXCEPTION',
          `Exit blocked pending exception resolution: ${visit.exception_reason}`,
          409,
        );
      }
      if (!visit.posted_at || !visit.net_kg) {
        throw new DomainError(
          'WEIGHT_REQUIRED_BEFORE_EXIT',
          'Posted weighbridge record is required before vehicle exit.',
          409,
        );
      }

      const updated = await tx.query<{ exit_at: string }>(
        `UPDATE visits
         SET exit_gate_id = $1, exit_officer_id = $2, exit_at = now()
         WHERE id = $3
         RETURNING exit_at`,
        [exitGateId, actor.userId, visitId],
      );

      await tx.query(
        `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
         VALUES ($1, $2, 'visit.exit', 'visit', $3, $4::jsonb)`,
        [actor.userId, actor.membership.orgId, visitId, JSON.stringify({ exitGateId, netKg: visit.net_kg })],
      );

      return {
        visitId,
        tripId: visit.trip_id,
        exitGateId,
        exitAt: updated.rows[0]?.exit_at,
        netKg: visit.net_kg,
      };
    });

    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
