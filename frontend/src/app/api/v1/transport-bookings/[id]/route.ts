import { requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { assertIsoDate, DomainError } from '@/domain/quota';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['queue.decide', 'supply.manage', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      requestedKg?: number | string;
      fromDay?: string;
      toDay?: string;
      contactRef?: string;
      reviewReason?: string;
    }>(req);

    const existingRes = await query<{
      id: string;
      reference: string;
      requested_kg: string;
      assigned_kg: string;
      from_day: string;
      to_day: string;
      contact_ref: string;
      review_reason: string | null;
      status: string;
    }>(
      `SELECT tb.id, tb.reference, tb.requested_kg::text,
              COALESCE(SUM(a.planned_kg) FILTER (WHERE a.state IN ('active', 'arrived', 'admitted')), 0)::text AS assigned_kg,
              tb.from_day::text, tb.to_day::text, tb.contact_ref, tb.review_reason, tb.status
       FROM transport_bookings tb
       LEFT JOIN assignments a ON a.booking_id = tb.id
       WHERE tb.id = $1
       GROUP BY tb.id
       LIMIT 1`,
      [id],
    );

    const current = existingRes.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Transport booking not found.', 404);
    }
    if (current.status === 'completed' || current.status === 'cancelled') {
      throw new DomainError(
        'BOOKING_LOCKED',
        `Cannot edit a ${current.status} booking.`,
        409,
      );
    }

    const assignedKg = Number(current.assigned_kg);
    const requestedKg =
      body.requestedKg !== undefined ? Math.round(Number(body.requestedKg)) : Number(current.requested_kg);

    if (!Number.isSafeInteger(requestedKg) || requestedKg <= 0) {
      throw new DomainError('INVALID_QUANTITY', 'requestedKg must be a positive integer.', 422);
    }
    if (requestedKg < assignedKg) {
      throw new DomainError(
        'BELOW_ASSIGNED',
        `Requested tonnage cannot be less than already assigned tonnage (${(assignedKg / 1000).toFixed(3)} t).`,
        422,
      );
    }

    const fromDay = body.fromDay !== undefined ? body.fromDay.trim() : current.from_day.slice(0, 10);
    const toDay = body.toDay !== undefined ? body.toDay.trim() : current.to_day.slice(0, 10);
    assertIsoDate(fromDay, 'fromDay');
    assertIsoDate(toDay, 'toDay');
    if (fromDay > toDay) {
      throw new DomainError('INVALID_WINDOW', 'From day must be on or before To day.', 422);
    }

    const contactRef = body.contactRef !== undefined ? body.contactRef.trim() : current.contact_ref;
    if (!contactRef) {
      throw new DomainError('INVALID_CONTACT', 'Contact reference cannot be empty.', 422);
    }

    const reviewReason =
      body.reviewReason !== undefined ? body.reviewReason.trim() || null : current.review_reason;

    await query(
      `UPDATE transport_bookings
       SET requested_kg = $1,
           from_day = $2::date,
           to_day = $3::date,
           contact_ref = $4,
           review_reason = $5,
           updated_at = now()
       WHERE id = $6`,
      [String(requestedKg), fromDay, toDay, contactRef, reviewReason, id],
    );

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'booking.update', 'transport_booking', $3, $4::jsonb)`,
      [
        actor.userId,
        actor.membership.orgId,
        id,
        JSON.stringify({ requestedKg, fromDay, toDay, contactRef }),
      ],
    ).catch(() => {});

    return jsonOk({ id, reference: current.reference, requestedKg, fromDay, toDay, contactRef });
  } catch (err) {
    return jsonError(err);
  }
}
