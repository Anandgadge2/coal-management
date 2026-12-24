import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';

export async function GET() {
  try {
    const actor = await requireSessionActor();
    const isBuyer = actor.membership.role === 'buyer';
    const isSupplier = actor.membership.role === 'supplier_officer';

    const params: unknown[] = [];
    let where = '';
    if (isBuyer) {
      params.push(actor.membership.orgId);
      where = `WHERE r.buyer_id = $1`;
    } else if (isSupplier) {
      params.push(actor.membership.orgId);
      where = `WHERE s.supplier_id = $1`;
    }

    const res = await query(
      `SELECT al.id, al.approved_kg::text, al.start_day, al.end_day, al.policy_version,
              s.name AS site_name, b.name AS buyer_name,
              COALESCE(SUM(qb.held_kg), 0)::text AS held_kg,
              COALESCE(SUM(qb.lifted_kg), 0)::text AS lifted_kg,
              COALESCE(SUM(qb.expired_kg), 0)::text AS expired_kg
       FROM allocations al
       JOIN requests r ON r.id = al.request_id
       JOIN listings l ON l.id = r.listing_id
       JOIN sites s ON s.id = l.site_id
       JOIN organisations b ON b.id = r.buyer_id
       LEFT JOIN quota_buckets qb ON qb.allocation_id = al.id
       ${where}
       GROUP BY al.id, s.name, b.name
       ORDER BY al.created_at DESC
       LIMIT 100`,
      params,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}
