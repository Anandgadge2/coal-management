import { NextRequest } from 'next/server';
import { withTransaction } from '@/server/db';
import { requireAnyPermission } from '@/server/auth';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

/**
 * Driver or dispatcher reports arrival at buyer destination with received quantity & optional proof.
 * Creates or updates a delivery row in `awaiting_receipt` state. Does NOT modify mine quota.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['driver.pass', 'fleet.manage', 'queue.decide', 'roles.manage']);
    const { id: tripId } = await context.params;
    const body = await readJsonBody<{
      receivedKg?: number;
      proofRef?: string;
      note?: string;
    }>(req);

    if (!Number.isSafeInteger(body.receivedKg) || (body.receivedKg ?? -1) < 0) {
      throw new DomainError('INVALID_QUANTITY', 'receivedKg must be a non-negative integer.', 422);
    }

    const result = await withTransaction(async (tx) => {
      const visitRes = await tx.query<{ net_kg: string | null; planned_kg: string }>(
        `SELECT v.net_kg::text, t.planned_kg::text
         FROM trips t
         LEFT JOIN visits v ON v.trip_id = t.id
         WHERE t.id = $1`,
        [tripId],
      );
      const row = visitRes.rows[0];
      if (!row) {
        throw new DomainError('TRIP_NOT_FOUND', 'Trip not found.', 404);
      }
      const expectedKg = Number(row.net_kg ?? row.planned_kg);

      const delivRes = await tx.query<{ id: string; state: string }>(
        `INSERT INTO deliveries (trip_id, reported_by, expected_kg, received_kg, state, proof_ref)
         VALUES ($1, $2, $3, $4, 'awaiting_receipt', $5)
         ON CONFLICT (trip_id) DO NOTHING
         RETURNING id, state`,
        [tripId, actor.userId, expectedKg, body.receivedKg!, body.proofRef ?? null],
      );

      const delivery = delivRes.rows[0];
      if (!delivery) {
        throw new DomainError('DELIVERY_ALREADY_REPORTED', 'Arrival already reported for this trip.', 409);
      }

      await tx.query(
        `INSERT INTO delivery_events (delivery_id, actor_id, action, note)
         VALUES ($1, $2, 'arrival_reported', $3)`,
        [delivery.id, actor.userId, body.note ?? null],
      );

      return {
        deliveryId: delivery.id,
        tripId,
        expectedKg: String(expectedKg),
        receivedKg: String(body.receivedKg),
        state: delivery.state,
      };
    });

    return jsonOk(result, 201);
  } catch (err) {
    return jsonError(err);
  }
}
