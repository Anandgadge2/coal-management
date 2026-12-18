import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { assertIsoDate, DomainError } from '@/domain/quota';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireSessionActor(['buyer']);
    const { id: allocationId } = await context.params;
    const body = (await req.json()) as {
      carrierId?: string;
      validFrom?: string;
      validTo?: string;
    };

    if (!body.carrierId || !body.validFrom || !body.validTo) {
      throw new DomainError('MISSING_FIELDS', 'carrierId, validFrom, and validTo are required.', 422);
    }
    assertIsoDate(body.validFrom, 'validFrom');
    assertIsoDate(body.validTo, 'validTo');
    if (body.validFrom > body.validTo) {
      throw new DomainError('INVALID_RANGE', 'validFrom must be on or before validTo.', 422);
    }

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: `POST /api/v1/allocations/${allocationId}/nominations`,
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const allocRes = await tx.query<{
          id: string;
          buyer_id: string;
          start_day: string;
          end_day: string;
        }>(
          `SELECT id, buyer_id, start_day::text, end_day::text FROM allocations WHERE id = $1 FOR UPDATE`,
          [allocationId],
        );
        const alloc = allocRes.rows[0];
        if (!alloc || alloc.buyer_id !== actor.membership.orgId) {
          throw new DomainError('NOT_FOUND', 'Allocation not found.', 404);
        }
        if (body.validFrom! < alloc.start_day || body.validTo! > alloc.end_day) {
          throw new DomainError(
            'NOMINATION_OUT_OF_PERIOD',
            `Nomination dates must stay within allocation window (${alloc.start_day} to ${alloc.end_day}).`,
            422,
          );
        }

        const carrierRes = await tx.query<{ id: string }>(
          `SELECT id FROM organisations WHERE id = $1 AND kind = 'transporter' AND status = 'active'`,
          [body.carrierId],
        );
        if (!carrierRes.rows[0]) {
          throw new DomainError('INVALID_CARRIER', 'Active transporter organisation not found.', 404);
        }

        const inserted = await tx.query<{ id: string }>(
          `INSERT INTO nominations (allocation_id, carrier_id, valid_from, valid_to, active, created_by)
           VALUES ($1, $2, $3, $4, true, $5)
           RETURNING id`,
          [allocationId, body.carrierId, body.validFrom, body.validTo, actor.userId],
        );

        const nominationId = inserted.rows[0]!.id;
        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'allocation.nominate', 'nomination', $3, $4::jsonb)`,
          [
            actor.userId,
            actor.membership.orgId,
            nominationId,
            JSON.stringify({ allocationId, carrierId: body.carrierId }),
          ],
        );

        return { status: 201, payload: { nominationId, allocationId, carrierId: body.carrierId } };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
