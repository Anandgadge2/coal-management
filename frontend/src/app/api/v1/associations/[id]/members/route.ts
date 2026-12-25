import { requireAnyPermission, requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireSessionActor();
    const { id } = await context.params;
    const res = await query(
      `SELECT am.id, am.association_org_id, am.carrier_org_id, o.name AS carrier_name,
              am.state, am.valid_from, am.valid_to, am.reason,
              COALESCE(cp.ownership_kind, 'fleet') AS ownership_kind
       FROM association_members am
       JOIN organisations o ON o.id = am.carrier_org_id
       LEFT JOIN carrier_profiles cp ON cp.org_id = am.carrier_org_id
       WHERE am.association_org_id = $1
       ORDER BY o.name ASC`,
      [id],
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['supply.manage', 'queue.decide', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      carrierOrgId?: string;
      ownershipKind?: 'fleet' | 'individual_owner';
      validFrom?: string;
      reason?: string;
    }>(req);

    if (!body.carrierOrgId) {
      throw new DomainError('INVALID_INPUT', 'carrierOrgId is required.', 422);
    }

    const res = await query<{ id: string }>(
      `INSERT INTO association_members (association_org_id, carrier_org_id, verified_by, valid_from, state, reason)
       VALUES ($1, $2, $3, COALESCE($4::date, CURRENT_DATE), 'active', $5)
       ON CONFLICT (association_org_id, carrier_org_id)
       DO UPDATE SET state = 'active', reason = EXCLUDED.reason, updated_at = now()
       RETURNING id`,
      [id, body.carrierOrgId, actor.userId, body.validFrom || null, body.reason || null],
    );
    const row = res.rows[0];
    if (!row) throw new DomainError('INTERNAL_ERROR', 'Failed to save membership.', 500);
    return jsonOk({ id: row.id, state: 'active' }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
