import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';

export async function GET(req: Request) {
  try {
    await requireSessionActor();
    const url = new URL(req.url);
    const state = url.searchParams.get('state');
    const params: unknown[] = [];
    let where = '';
    if (state) {
      params.push(state);
      where = `WHERE d.state = $1`;
    }

    const res = await query(
      `SELECT d.id, d.trip_id, UPPER(LEFT(t.id::text, 8)) AS trip_code, v.plate AS plate_no,
              d.expected_kg::text, d.received_kg::text, d.state,
              d.arrived_at, d.accepted_at, d.discrepancy_reason, d.proof_ref,
              u.display_name AS reported_by_name
       FROM deliveries d
       JOIN trips t ON t.id = d.trip_id
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN users u ON u.id = d.reported_by
       ${where}
       ORDER BY d.arrived_at DESC
       LIMIT 100`,
      params,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}
