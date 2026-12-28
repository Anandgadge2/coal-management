import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { getOrSetCache } from '@/server/cache';
import { jsonError, jsonOk } from '@/server/http';

export async function GET(req: Request) {
  try {
    const actor = await requireSessionActor();
    const url = new URL(req.url);
    const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50) || 50));
    const offset = (page - 1) * limit;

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

    const cacheKey = `allocations:${actor.membership.role}:${actor.membership.orgId}:${page}:${limit}`;
    const payload = await getOrSetCache(cacheKey, 15_000, async () => {
      const [res, countRes] = await Promise.all([
        query(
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
           LEFT JOIN buckets qb ON qb.allocation_id = al.id
           ${where}
           GROUP BY al.id, s.name, b.name
           ORDER BY al.created_at DESC
           LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, limit, offset],
        ),
        query<{ total: number }>(
          `SELECT COUNT(*)::int AS total
           FROM allocations al
           JOIN requests r ON r.id = al.request_id
           JOIN listings l ON l.id = r.listing_id
           JOIN sites s ON s.id = l.site_id
           ${where}`,
          params,
        ),
      ]);
      return {
        items: res.rows,
        page,
        limit,
        total: countRes.rows[0]?.total ?? res.rows.length,
        asOf: new Date().toISOString(),
      };
    });

    return jsonOk(payload, 200, {
      'Cache-Control': 'private, max-age=15, stale-while-revalidate=60',
    });
  } catch (err) {
    return jsonError(err);
  }
}
