import { requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAnyPermission(['queue.decide', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      code?: string;
      name?: string;
      active?: boolean;
    }>(req);

    const existing = await query<{
      id: string;
      code: string;
      name: string;
      active: boolean;
    }>(`SELECT id, code, name, active FROM queue_pools WHERE id = $1 LIMIT 1`, [id]);
    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Queue pool not found.', 404);
    }

    const code = body.code !== undefined ? body.code.trim().toUpperCase() : current.code;
    const name = body.name !== undefined ? body.name.trim() : current.name;
    const active = body.active !== undefined ? Boolean(body.active) : current.active;

    if (!code || !name) {
      throw new DomainError('INVALID_INPUT', 'Pool code and name are required.', 422);
    }

    if (code !== current.code) {
      const dup = await query<{ id: string }>(
        `SELECT id FROM queue_pools WHERE UPPER(code) = $1 AND id <> $2 LIMIT 1`,
        [code, id],
      );
      if (dup.rows[0]) {
        throw new DomainError(
          'DUPLICATE_CODE',
          `Another queue pool with code "${code}" already exists.`,
          409,
        );
      }
    }

    const updated = await query(
      `UPDATE queue_pools SET code = $1, name = $2, active = $3 WHERE id = $4
       RETURNING id, code, name, active`,
      [code, name, active, id],
    );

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
    await requireAnyPermission(['queue.decide', 'roles.manage']);
    const { id } = await context.params;

    const existing = await query<{
      name: string;
      point_count: number;
    }>(
      `SELECT qp.name,
              COALESCE((SELECT COUNT(*) FROM reporting_points rp WHERE rp.pool_id = qp.id), 0)::int AS point_count
       FROM queue_pools qp
       WHERE qp.id = $1
       LIMIT 1`,
      [id],
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Queue pool not found.', 404);
    }
    if (current.point_count > 0) {
      throw new DomainError(
        'POOL_IN_USE',
        `Cannot delete "${current.name}" because it has ${current.point_count} reporting point(s) linked to it.`,
        409,
      );
    }

    await query(`DELETE FROM queue_pools WHERE id = $1`, [id]);
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
