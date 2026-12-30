import { hasAnyPermission, requireAnyPermission, requireSessionActor } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

const VALID_KINDS = new Set(['supplier', 'buyer', 'transporter', 'authority']);

export async function GET() {
  try {
    const actor = await requireSessionActor();
    const canViewAll = hasAnyPermission(actor, [
      'roles.manage',
      'settings.manage',
      'settings.view',
      'queue.decide',
      'supply.manage',
    ]);
    if (!canViewAll && !hasAnyPermission(actor, ['fleet.manage', 'allocations.nominate'])) {
      throw new DomainError(
        'FORBIDDEN_PERMISSION',
        'Permission required to list organisations.',
        403,
      );
    }

    const res = await query(
      `SELECT o.id, o.name, o.kind, o.status, o.created_at,
              COALESCE((SELECT COUNT(*) FROM memberships m WHERE m.org_id = o.id), 0)::int AS member_count,
              COALESCE((SELECT COUNT(*) FROM sites s WHERE s.supplier_id = o.id), 0)::int AS site_count,
              COALESCE((SELECT COUNT(*) FROM vehicles v WHERE v.carrier_id = o.id), 0)::int AS vehicle_count,
              COALESCE((SELECT COUNT(*) FROM drivers d WHERE d.carrier_id = o.id), 0)::int AS driver_count
       FROM organisations o
       ${canViewAll ? '' : 'WHERE o.id = $1'}
       ORDER BY o.name ASC`,
      canViewAll ? [] : [actor.membership.orgId],
    );
    return jsonOk({ items: res.rows });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['settings.manage', 'roles.manage']);
    const body = await readJsonBody<{
      name?: string;
      kind?: string;
    }>(req);

    const name = body.name?.trim() || '';
    const kind = body.kind?.trim().toLowerCase() || '';

    if (name.length < 2 || name.length > 120) {
      throw new DomainError('INVALID_NAME', 'Organisation name must be 2–120 characters.', 422);
    }
    if (!VALID_KINDS.has(kind)) {
      throw new DomainError(
        'INVALID_KIND',
        'Kind must be supplier, buyer, transporter, or authority.',
        422,
      );
    }

    const dup = await query<{ id: string }>(
      `SELECT id FROM organisations WHERE lower(name) = lower($1) LIMIT 1`,
      [name],
    );
    if (dup.rows[0]) {
      throw new DomainError('DUPLICATE_ORG', `Organisation "${name}" already exists.`, 409);
    }

    const ins = await query<{ id: string; name: string; kind: string; status: string }>(
      `INSERT INTO organisations (name, kind, status)
       VALUES ($1, $2, 'active')
       RETURNING id, name, kind, status`,
      [name, kind],
    );

    const org = ins.rows[0]!;
    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'organisation.create', 'organisation', $3, $4::jsonb)`,
      [actor.userId, actor.membership.orgId, org.id, JSON.stringify({ name, kind })],
    ).catch(() => {});

    invalidateCachePrefix('master-options:');
    return jsonOk({ item: org }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
