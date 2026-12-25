import { NextRequest } from 'next/server';
import { withTransaction } from '@/server/db';
import { requireAnyPermission } from '@/server/auth';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

/**
 * Authorised receiver accepts or disputes a destination delivery.
 * Enforces CoalFlow v3 §5.3 & Acceptance Case A07:
 *  - A driver cannot accept their own delivery.
 *  - Short receipt (receivedKg < expectedKg) opens a dispute without changing mine lift.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['allocations.nominate', 'offers.view', 'queue.decide', 'roles.manage']);
    const { id: deliveryId } = await context.params;
    const body = await readJsonBody<{
      decision?: 'accept' | 'dispute';
      discrepancyReason?: string;
    }>(req);

    if (body.decision !== 'accept' && body.decision !== 'dispute') {
      throw new DomainError('INVALID_DECISION', 'decision must be "accept" or "dispute".', 422);
    }

    const result = await withTransaction(async (tx) => {
      const delivRes = await tx.query<{
        id: string;
        trip_id: string;
        reported_by: string;
        expected_kg: string;
        received_kg: string;
        state: string;
      }>(
        `SELECT id, trip_id, reported_by, expected_kg::text, received_kg::text, state
         FROM deliveries
         WHERE id = $1
         FOR UPDATE`,
        [deliveryId],
      );

      const d = delivRes.rows[0];
      if (!d) {
        throw new DomainError('DELIVERY_NOT_FOUND', 'Delivery not found.', 404);
      }
      if (d.reported_by === actor.userId && actor.membership.role !== 'administrator') {
        throw new DomainError(
          'SELF_ACCEPT_FORBIDDEN',
          'A driver cannot accept their own delivery.',
          403,
        );
      }
      if (d.state !== 'awaiting_receipt') {
        throw new DomainError('DELIVERY_ALREADY_DECIDED', `Delivery is already ${d.state}.`, 409);
      }

      const isShort = Number(d.received_kg) < Number(d.expected_kg);
      const nextState = body.decision === 'dispute' || isShort ? 'disputed' : 'delivered';
      if (nextState === 'disputed' && !body.discrepancyReason?.trim()) {
        throw new DomainError(
          'REASON_REQUIRED',
          'A discrepancy reason is required for disputed or short receipts.',
          422,
        );
      }

      await tx.query(
        `UPDATE deliveries
         SET state = $1, receiver_id = $2, accepted_at = now(), discrepancy_reason = $3, version = version + 1, updated_at = now()
         WHERE id = $4`,
        [nextState, actor.userId, body.discrepancyReason?.trim() || null, deliveryId],
      );

      await tx.query(
        `INSERT INTO delivery_events (delivery_id, actor_id, action, note)
         VALUES ($1, $2, $3, $4)`,
        [deliveryId, actor.userId, nextState === 'disputed' ? 'disputed' : 'accepted', body.discrepancyReason?.trim() || null],
      );

      return {
        deliveryId,
        tripId: d.trip_id,
        expectedKg: d.expected_kg,
        receivedKg: d.received_kg,
        state: nextState,
        liftChanged: false,
      };
    });

    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
