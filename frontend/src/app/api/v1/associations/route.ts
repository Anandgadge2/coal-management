import { requireAnyPermission, requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET() {
  try {
    await requireSessionActor();
    const res = await query(
      `SELECT qp.id, qp.code, qp.name, qp.active, qp.next_sequence::text,
              o.id AS association_org_id, o.name AS association_name,
              COUNT(DISTINCT rp.id)::int AS reporting_point_count,
              COUNT(DISTINCT am.id)::int AS member_count
       FROM queue_pools qp
       JOIN organisations o ON o.id = qp.association_org_id
       LEFT JOIN reporting_points rp ON rp.pool_id = qp.id AND rp.active = true
       LEFT JOIN association_members am ON am.association_org_id = qp.association_org_id AND am.state = 'active'
       GROUP BY qp.id, o.id
       ORDER BY qp.name ASC`,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAnyPermission(['queue.decide', 'roles.manage']);
    const body = await readJsonBody<{
      associationOrgId?: string;
      code?: string;
      name?: string;
    }>(req);

    if (!body.associationOrgId || !body.code?.trim() || !body.name?.trim()) {
      throw new DomainError('INVALID_INPUT', 'associationOrgId, code, and name are required.', 422);
    }

    const res = await query<{ id: string }>(
      `INSERT INTO queue_pools (association_org_id, code, name)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [body.associationOrgId, body.code.trim().toUpperCase(), body.name.trim()],
    );
    const row = res.rows[0];
    if (!row) throw new DomainError('INTERNAL_ERROR', 'Failed to create queue pool.', 500);
    return jsonOk({ id: row.id }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
