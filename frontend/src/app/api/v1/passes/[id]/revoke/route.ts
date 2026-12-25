import { NextRequest } from 'next/server';
import { requireAnyPermission } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['fleet.manage', 'queue.decide']);
    const { id: passId } = await context.params;
    const body = (await req.json()) as { reason?: string };

    if (!body.reason || body.reason.trim().length < 3) {
      throw new DomainError('REASON_REQUIRED', 'A revocation reason is required.', 422);
    }

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: `POST /api/v1/passes/${passId}/revoke`,
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const passRes = await tx.query<{
          id: string;
          trip_id: string;
          revoked_at: string | null;
          consumed_at: string | null;
          carrier_id: string;
          site_id: string;
        }>(
          `SELECT p.id, p.trip_id, p.revoked_at, p.consumed_at, n.carrier_id, t.site_id
           FROM passes p
           JOIN trips t ON t.id = p.trip_id
           JOIN nominations n ON n.id = t.nomination_id
           WHERE p.id = $1 FOR UPDATE`,
          [passId],
        );
        const pass = passRes.rows[0];
        if (!pass) {
          throw new DomainError('NOT_FOUND', 'Pass not found.', 404);
        }
        if (actor.membership.role === 'dispatcher' && pass.carrier_id !== actor.membership.orgId) {
          throw new DomainError('NOT_FOUND', 'Pass outside fleet scope.', 404);
        }
        if (actor.membership.siteId && actor.membership.siteId !== pass.site_id) {
          throw new DomainError('NOT_FOUND', 'Pass outside site scope.', 404);
        }
        if (pass.consumed_at) {
          throw new DomainError(
            'PASS_ALREADY_CONSUMED',
            'Vehicle already admitted. Escalate to site supervisor.',
            409,
          );
        }
        if (pass.revoked_at) {
          return { status: 200, payload: { id: passId, revoked: true } };
        }

        await tx.query(
          `UPDATE passes SET revoked_at = now(), revoke_reason = $2 WHERE id = $1`,
          [passId, body.reason!.trim()],
        );
        await tx.query(
          `UPDATE trips SET state = 'cancelled' WHERE id = $1 AND state IN ('assigned', 'pass_issued')`,
          [pass.trip_id],
        );

        return { status: 200, payload: { id: passId, revoked: true } };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
