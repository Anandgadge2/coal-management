import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';

export async function GET() {
  try {
    await requireSessionActor();
    const res = await query(
      `SELECT ac.id, ac.assignment_id, ac.reason, ac.released_kg::text,
              ac.replacement_entry_id, ac.occurred_at,
              tb.reference AS booking_ref,
              orig.seq::text AS original_seq,
              rep.seq::text AS replacement_seq,
              v.plate AS plate_no
       FROM assignment_cancellations ac
       JOIN assignments a ON a.id = ac.assignment_id
       JOIN transport_bookings tb ON tb.id = a.booking_id
       JOIN queue_entries orig ON orig.id = a.entry_id
       LEFT JOIN queue_entries rep ON rep.id = ac.replacement_entry_id
       JOIN vehicles v ON v.id = orig.vehicle_id
       ORDER BY ac.occurred_at DESC
       LIMIT 100`,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}
