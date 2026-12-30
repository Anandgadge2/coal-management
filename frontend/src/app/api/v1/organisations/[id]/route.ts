import { requireAnyPermission } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

const VALID_KINDS = new Set(['supplier', 'buyer', 'transporter', 'authority']);
const VALID_STATUSES = new Set(['active', 'suspended']);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['settings.manage', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{ name?: string; kind?: string; status?: string }>(req);

    const existing = await query<{ id: string; name: string; kind: string; status: string }>(
      `SELECT id, name, kind, status FROM organisations WHERE id = $1 LIMIT 1`,
      [id],
    );
    const current = existing.rows[0];
    if (!current) throw new DomainError('NOT_FOUND', 'Organisation not found.', 404);

    const name = body.name !== undefined ? body.name.trim() : current.name;
    const kind = body.kind !== undefined ? body.kind.trim().toLowerCase() : current.kind;
    const status = body.status !== undefined ? body.status.trim().toLowerCase() : current.status;

    if (name.length < 2 || name.length > 120) {
      throw new DomainError('INVALID_NAME', 'Organisation name must be 2–120 characters.', 422);
    }
    if (!VALID_KINDS.has(kind)) {
      throw new DomainError('INVALID_KIND', 'Invalid organisation kind.', 422);
    }
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('INVALID_STATUS', 'Status must be active or suspended.', 422);
    }

    const updated = await query<{ id: string; name: string; kind: string; status: string }>(
      `UPDATE organisations SET name = $1, kind = $2, status = $3 WHERE id = $4
       RETURNING id, name, kind, status`,
      [name, kind, status, id],
    );

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'organisation.update', 'organisation', $3, $4::jsonb)`,
      [actor.userId, actor.membership.orgId, id, JSON.stringify({ name, kind, status })],
    ).catch(() => {});

    invalidateCachePrefix('master-options:');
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
    const actor = await requireAnyPermission(['roles.manage']);
    const { id } = await context.params;

    const counts = await query<{
      name: string;
      member_count: number;
      site_count: number;
      vehicle_count: number;
      driver_count: number;
    }>(
      `SELECT o.name,
              COALESCE((SELECT COUNT(*) FROM memberships m WHERE m.org_id = o.id), 0)::int AS member_count,
              COALESCE((SELECT COUNT(*) FROM sites s WHERE s.supplier_id = o.id), 0)::int AS site_count,
              COALESCE((SELECT COUNT(*) FROM vehicles v WHERE v.carrier_id = o.id), 0)::int AS vehicle_count,
              COALESCE((SELECT COUNT(*) FROM drivers d WHERE d.carrier_id = o.id), 0)::int AS driver_count
       FROM organisations o
       WHERE o.id = $1 LIMIT 1`,
      [id],
    );
    const org = counts.rows[0];
    if (!org) throw new DomainError('NOT_FOUND', 'Organisation not found.', 404);

    const totalLinks =
      org.member_count + org.site_count + org.vehicle_count + org.driver_count;
    if (totalLinks > 0) {
      throw new DomainError(
        'ORG_IN_USE',
        `Cannot delete "${org.name}" because it has linked members, sites, vehicles, or drivers.`,
        409,
      );
    }

    await query(`DELETE FROM organisations WHERE id = $1`, [id]);
    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'organisation.delete', 'organisation', $3, $4::jsonb)`,
      [actor.userId, actor.membership.orgId, id, JSON.stringify({ name: org.name })],
    ).catch(() => {});

    invalidateCachePrefix('master-options:');
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
