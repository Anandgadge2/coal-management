import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';

export async function GET() {
  try {
    await requireSessionActor();
    const res = await query(
      `SELECT dr.id, dr.assignment_id, dr.type, dr.starts_at, dr.ends_at,
              dr.reason, dr.evidence_ref, dr.state, dr.review_note,
              dr.created_at, dr.submitted_by,
              tb.reference AS booking_ref, v.plate AS plate_no,
              a.base_deadline, a.adjusted_deadline,
              u.display_name AS submitted_by_name
       FROM delay_reviews dr
       JOIN assignments a ON a.id = dr.assignment_id
       JOIN transport_bookings tb ON tb.id = a.booking_id
       JOIN queue_entries qe ON qe.id = a.entry_id
       JOIN vehicles v ON v.id = qe.vehicle_id
       LEFT JOIN users u ON u.id = dr.submitted_by
       ORDER BY dr.created_at DESC
       LIMIT 100`,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}
