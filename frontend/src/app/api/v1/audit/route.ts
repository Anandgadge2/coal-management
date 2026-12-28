import { requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { checkRateLimit, getClientIp } from '@/server/security';
import { jsonError, jsonOk } from '@/server/http';

export async function GET(req: Request) {
  try {
    const actor = await requireAnyPermission(['settings.view', 'roles.manage']);
    const rate = checkRateLimit(`audit:${actor.userId}:${getClientIp(req)}`, 60, 60_000);
    if (!rate.allowed) {
      return jsonOk(
        { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' },
        429,
        { 'Retry-After': String(rate.retryAfterSeconds) },
      );
    }

    const url = new URL(req.url);
    const action = url.searchParams.get('action')?.trim();
    const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50) || 50));
    const offset = (page - 1) * limit;

    const params: unknown[] = [];
    const where: string[] = [];

    if (actor.membership.role !== 'administrator') {
      params.push(actor.membership.orgId);
      where.push(`a.org_id = $${params.length}`);
    }
    if (action) {
      params.push(`%${action}%`);
      where.push(`a.action ILIKE $${params.length}`);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [res, countRes] = await Promise.all([
      query(
        `SELECT a.id, a.action, a.record_type, a.record_id, a.details, a.created_at,
                u.display_name AS actor_name, o.name AS org_name
         FROM audit a
         LEFT JOIN users u ON u.id = a.actor_id
         LEFT JOIN organisations o ON o.id = a.org_id
         ${whereClause}
         ORDER BY a.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM audit a ${whereClause}`,
        params,
      ),
    ]);

    return jsonOk(
      {
        items: res.rows,
        page,
        limit,
        total: countRes.rows[0]?.total ?? res.rows.length,
        asOf: new Date().toISOString(),
      },
      200,
      { 'Cache-Control': 'private, max-age=10, stale-while-revalidate=30' },
    );
  } catch (err) {
    return jsonError(err);
  }
}
