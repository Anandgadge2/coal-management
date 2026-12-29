import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';

export async function GET(req: Request) {
  try {
    const actor = await requireSessionActor();
    const url = new URL(req.url);
    const state = url.searchParams.get('state');
    const deadline = url.searchParams.get('deadline');

    const params: unknown[] = [];
    const where: string[] = [];
    if (state) {
      params.push(state);
      where.push(`a.state = $${params.length}`);
    }
    if (deadline === 'near') {
      where.push(`a.state = 'active' AND a.adjusted_deadline <= now() + interval '5 minutes'`);
    }
    if (actor.membership.role === 'dispatcher') {
      params.push(actor.membership.orgId);
      where.push(`v.carrier_id = $${params.length}`);
    }

    const res = await query(
      `SELECT a.id, a.entry_id, qe.seq::text, a.booking_id, tb.reference AS booking_ref,
              a.trip_id, a.planned_kg::text, a.assigned_at, a.base_deadline, a.adjusted_deadline,
              a.state, v.plate AS plate_no, d.full_name AS driver_name, dst.name AS destination_name,
              (SELECT p.short_ref FROM passes p WHERE p.trip_id = a.trip_id AND p.revoked_at IS NULL ORDER BY p.created_at DESC LIMIT 1) AS pass_ref,
              (SELECT COUNT(*)::int FROM delay_reviews dr WHERE dr.assignment_id = a.id AND dr.state = 'pending') AS pending_delays
       FROM assignments a
       JOIN queue_entries qe ON qe.id = a.entry_id
       JOIN transport_bookings tb ON tb.id = a.booking_id
       JOIN destinations dst ON dst.id = tb.destination_id
       JOIN vehicles v ON v.id = qe.vehicle_id
       JOIN drivers d ON d.id = qe.driver_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY a.assigned_at DESC
       LIMIT 100`,
      params,
    );

    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}
