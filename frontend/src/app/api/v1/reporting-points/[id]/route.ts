import { requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['queue.decide', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      poolId?: string;
      code?: string;
      name?: string;
      districtCode?: string;
      address?: string;
      hours?: string;
      active?: boolean;
    }>(req);

    const existing = await query<{
      id: string;
      pool_id: string;
      code: string;
      name: string;
      district_code: string;
      address: string;
      hours: string;
      active: boolean;
    }>(
      `SELECT id, pool_id, code, name, district_code, address, hours, active
       FROM reporting_points WHERE id = $1 LIMIT 1`,
      [id],
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Reporting point not found.', 404);
    }

    const poolId = body.poolId?.trim() || current.pool_id;
    const code = body.code !== undefined ? body.code.trim().toUpperCase() : current.code;
    const name = body.name !== undefined ? body.name.trim() : current.name;
    const districtCode =
      body.districtCode !== undefined
        ? body.districtCode.trim().toUpperCase()
        : current.district_code;
    const address = body.address !== undefined ? body.address.trim() : current.address;
    const hours = body.hours !== undefined ? body.hours.trim() : current.hours;
    const active = body.active !== undefined ? Boolean(body.active) : current.active;

    if (!code || !name || !districtCode || !address) {
      throw new DomainError(
        'INVALID_INPUT',
        'Code, name, district code, and address are required.',
        422,
      );
    }

    if (code !== current.code) {
      const dup = await query<{ id: string }>(
        `SELECT id FROM reporting_points WHERE UPPER(code) = $1 AND id <> $2 LIMIT 1`,
        [code, id],
      );
      if (dup.rows[0]) {
        throw new DomainError(
          'DUPLICATE_CODE',
          `Another reporting point with code "${code}" already exists.`,
          409,
        );
      }
    }

    const updated = await query(
      `UPDATE reporting_points
       SET pool_id = $1, code = $2, name = $3, district_code = $4,
           address = $5, hours = $6, active = $7
       WHERE id = $8
       RETURNING id, pool_id, code, name, district_code, address, hours, active`,
      [poolId, code, name, districtCode, address, hours || '06:00-22:00 IST', active, id],
    );

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'reporting_point.update', 'reporting_point', $3, $4::jsonb)`,
      [
        actor.userId,
        actor.membership.orgId,
        id,
        JSON.stringify({ code, name, districtCode, active }),
      ],
    ).catch(() => {});

    return jsonOk({ item: updated.rows[0] });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['queue.decide', 'roles.manage']);
    const { id } = await context.params;

    const existing = await query<{
      name: string;
      code: string;
      entry_count: number;
    }>(
      `SELECT rp.name,
              rp.code,
              COALESCE((SELECT COUNT(*) FROM queue_entries qe WHERE qe.point_id = rp.id), 0)::int AS entry_count
       FROM reporting_points rp
       WHERE rp.id = $1
       LIMIT 1`,
      [id],
    );

    const row = existing.rows[0];
    if (!row) {
      throw new DomainError('NOT_FOUND', 'Reporting point not found.', 404);
    }

    if (row.entry_count > 0) {
      throw new DomainError(
        'POINT_IN_USE',
        `Cannot delete "${row.name}" because it has ${row.entry_count} truck queue entry record(s) linked to it.`,
        409,
      );
    }

    await query(`DELETE FROM reporting_points WHERE id = $1`, [id]);

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'reporting_point.delete', 'reporting_point', $3, $4::jsonb)`,
      [actor.userId, actor.membership.orgId, id, JSON.stringify({ code: row.code, name: row.name })],
    ).catch(() => {});

    return jsonOk({ deleted: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
