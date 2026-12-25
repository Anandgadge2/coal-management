import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';

export async function GET(req: Request) {
  try {
    const actor = await requireSessionActor();
    const url = new URL(req.url);
    const poolId = url.searchParams.get('poolId');
    const status = url.searchParams.get('status');

    const params: unknown[] = [];
    const where: string[] = [];

    if (poolId) {
      params.push(poolId);
      where.push(`qe.pool_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      where.push(`qe.status = $${params.length}`);
    }
    if (actor.membership.role === 'dispatcher') {
      params.push(actor.membership.orgId);
      where.push(`v.carrier_id = $${params.length}`);
    }

    const res = await query(
      `SELECT qe.id, qe.pool_id, qp.name AS pool_name, qe.point_id, rp.name AS point_name,
              qe.seq::text, qe.reported_at, qe.status, qe.previous_entry_id,
              v.plate AS plate_no, v.capacity_kg::text,
              d.full_name AS driver_name,
              COALESCE(
                (SELECT json_agg(json_build_object('rank', qpr.rank, 'destinationId', qpr.destination_id, 'destinationName', dst.name) ORDER BY qpr.rank ASC)
                 FROM queue_preferences qpr
                 JOIN destinations dst ON dst.id = qpr.destination_id
                 WHERE qpr.entry_id = qe.id),
                '[]'::json
              ) AS preferences,
              (SELECT md.reason_code FROM match_decisions md WHERE md.entry_id = qe.id ORDER BY md.checked_at DESC LIMIT 1) AS last_match_reason
       FROM queue_entries qe
       JOIN queue_pools qp ON qp.id = qe.pool_id
       JOIN reporting_points rp ON rp.id = qe.point_id
       JOIN vehicles v ON v.id = qe.vehicle_id
       JOIN drivers d ON d.id = qe.driver_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY qe.pool_id, qe.seq ASC
       LIMIT 100`,
      params,
    );

    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}
