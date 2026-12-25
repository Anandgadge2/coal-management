import { requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAnyPermission(['supply.manage', 'queue.decide', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      decision?: 'open' | 'returned' | 'declined';
      poolId?: string;
      reason?: string;
    }>(req);

    if (!body.decision || !['open', 'returned', 'declined'].includes(body.decision)) {
      throw new DomainError('INVALID_DECISION', 'Decision must be open, returned, or declined.', 422);
    }
    if ((body.decision === 'returned' || body.decision === 'declined') && !body.reason?.trim()) {
      throw new DomainError('REASON_REQUIRED', 'A reason is mandatory when returning or declining a booking.', 422);
    }

    const res = await query<{ id: string; status: string }>(
      `UPDATE transport_bookings
       SET status = $2,
           point_pool_id = COALESCE($3, point_pool_id),
           review_reason = $4,
           opened_at = CASE WHEN $2 = 'open' THEN now() ELSE opened_at END,
           version = version + 1,
           updated_at = now()
       WHERE id = $1
       RETURNING id, status`,
      [id, body.decision, body.poolId || null, body.reason?.trim() || null],
    );
    if (!res.rows[0]) {
      throw new DomainError('NOT_FOUND', 'Transport booking not found.', 404);
    }
    return jsonOk(res.rows[0]);
  } catch (err) {
    return jsonError(err);
  }
}
