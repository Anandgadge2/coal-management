import { requireAnyPermission } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['fleet.manage', 'queue.decide', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      fullName?: string;
      driverCode?: string;
      contactRef?: string;
      active?: boolean;
      carrierId?: string;
    }>(req);

    const existing = await query<{
      id: string;
      carrier_id: string;
      full_name: string;
      driver_code: string;
      contact_ref: string;
      active: boolean;
    }>(`SELECT id, carrier_id, full_name, driver_code, contact_ref, active FROM drivers WHERE id = $1 LIMIT 1`, [id]);
    const cur = existing.rows[0];
    if (!cur) throw new DomainError('NOT_FOUND', 'Driver not found.', 404);
    if (actor.membership.role === 'dispatcher' && cur.carrier_id !== actor.membership.orgId) {
      throw new DomainError('FORBIDDEN', 'Driver does not belong to your carrier.', 403);
    }

    const fullName = body.fullName !== undefined ? body.fullName.trim() : cur.full_name;
    const driverCode = body.driverCode !== undefined ? body.driverCode.trim().toUpperCase() : cur.driver_code;
    const contactRef = body.contactRef !== undefined ? body.contactRef.trim() : cur.contact_ref;
    const active = body.active !== undefined ? Boolean(body.active) : cur.active;
    const carrierId =
      actor.membership.role === 'dispatcher'
        ? cur.carrier_id
        : body.carrierId?.trim() || cur.carrier_id;

    if (fullName.length < 2 || !contactRef) {
      throw new DomainError('INVALID_INPUT', 'Driver name and contact are required.', 422);
    }

    const updated = await query(
      `UPDATE drivers SET full_name = $1, driver_code = $2, contact_ref = $3, active = $4, carrier_id = $5
       WHERE id = $6 RETURNING id, driver_code, full_name, contact_ref, active`,
      [fullName, driverCode, contactRef, active, carrierId, id],
    );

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
    const actor = await requireAnyPermission(['fleet.manage', 'queue.decide', 'roles.manage']);
    const { id } = await context.params;

    const counts = await query<{
      carrier_id: string;
      full_name: string;
      trip_count: number;
      queue_count: number;
    }>(
      `SELECT d.carrier_id, d.full_name,
              COALESCE((SELECT COUNT(*) FROM trips t WHERE t.driver_id = d.id), 0)::int AS trip_count,
              COALESCE((SELECT COUNT(*) FROM queue_entries qe WHERE qe.driver_id = d.id), 0)::int AS queue_count
       FROM drivers d WHERE d.id = $1 LIMIT 1`,
      [id],
    );
    const d = counts.rows[0];
    if (!d) throw new DomainError('NOT_FOUND', 'Driver not found.', 404);
    if (actor.membership.role === 'dispatcher' && d.carrier_id !== actor.membership.orgId) {
      throw new DomainError('FORBIDDEN', 'Driver does not belong to your carrier.', 403);
    }
    if (d.trip_count > 0 || d.queue_count > 0) {
      throw new DomainError(
        'DRIVER_IN_USE',
        `Cannot delete "${d.full_name}" because they have linked trips or queue entries.`,
        409,
      );
    }

    await query(`DELETE FROM drivers WHERE id = $1`, [id]);
    invalidateCachePrefix('master-options:');
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
