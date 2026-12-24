import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';

export async function GET(req: Request) {
  try {
    const actor = await requireSessionActor(['administrator', 'supervisor', 'supplier_officer']);
    const url = new URL(req.url);
    const action = url.searchParams.get('action')?.trim();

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

    const res = await query(
      `SELECT a.id, a.action, a.record_type, a.record_id, a.details, a.created_at,
              u.display_name AS actor_name, o.name AS org_name
       FROM audit a
       LEFT JOIN users u ON u.id = a.actor_id
       LEFT JOIN organisations o ON o.id = a.org_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY a.created_at DESC
       LIMIT 100`,
      params,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}
