import { requireAnyPermission, requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET() {
  try {
    await requireSessionActor();
    const res = await query(
      `SELECT rp.id, rp.pool_id, qp.name AS pool_name, rp.code, rp.name,
              rp.district_code, rp.address, rp.hours, rp.active,
              COUNT(qe.id) FILTER (WHERE qe.status = 'waiting')::int AS waiting_count
       FROM reporting_points rp
       JOIN queue_pools qp ON qp.id = rp.pool_id
       LEFT JOIN queue_entries qe ON qe.point_id = rp.id
       GROUP BY rp.id, qp.name
       ORDER BY rp.name ASC`,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['queue.decide', 'roles.manage']);
    const body = await readJsonBody<{
      poolId?: string;
      code?: string;
      name?: string;
      districtCode?: string;
      address?: string;
      hours?: string;
    }>(req);

    if (!body.poolId || !body.code?.trim() || !body.name?.trim() || !body.districtCode?.trim() || !body.address?.trim()) {
      throw new DomainError(
        'INVALID_INPUT',
        'poolId, code, name, districtCode, and address are required.',
        422,
      );
    }

    const res = await query<{ id: string }>(
      `INSERT INTO reporting_points (pool_id, code, name, district_code, address, hours, verifier_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        body.poolId,
        body.code.trim().toUpperCase(),
        body.name.trim(),
        body.districtCode.trim().toUpperCase(),
        body.address.trim(),
        body.hours?.trim() || '06:00-22:00 IST',
        actor.userId,
      ],
    );
    const row = res.rows[0];
    if (!row) throw new DomainError('INTERNAL_ERROR', 'Failed to create reporting point.', 500);
    return jsonOk({ id: row.id }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
