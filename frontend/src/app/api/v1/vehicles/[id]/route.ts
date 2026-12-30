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
      plate?: string;
      capacityKg?: number | string;
      active?: boolean;
      carrierId?: string;
    }>(req);

    const existing = await query<{
      id: string;
      carrier_id: string;
      plate: string;
      capacity_kg: string;
      active: boolean;
    }>(`SELECT id, carrier_id, plate, capacity_kg::text, active FROM vehicles WHERE id = $1 LIMIT 1`, [id]);
    const cur = existing.rows[0];
    if (!cur) throw new DomainError('NOT_FOUND', 'Vehicle not found.', 404);
    if (actor.membership.role === 'dispatcher' && cur.carrier_id !== actor.membership.orgId) {
      throw new DomainError('FORBIDDEN', 'Vehicle does not belong to your carrier.', 403);
    }

    const plate = body.plate !== undefined ? body.plate.trim().toUpperCase() : cur.plate;
    const normalisedPlate = plate.replace(/[^A-Z0-9]/g, '');
    const capacityKg =
      body.capacityKg !== undefined ? Math.round(Number(body.capacityKg)) : Number(cur.capacity_kg);
    const active = body.active !== undefined ? Boolean(body.active) : cur.active;
    const carrierId =
      actor.membership.role === 'dispatcher'
        ? cur.carrier_id
        : body.carrierId?.trim() || cur.carrier_id;

    if (normalisedPlate.length < 4 || !Number.isSafeInteger(capacityKg) || capacityKg <= 0) {
      throw new DomainError('INVALID_INPUT', 'Enter valid plate and positive capacity.', 422);
    }

    const updated = await query(
      `UPDATE vehicles SET plate = $1, normalised_plate = $2, capacity_kg = $3, active = $4, carrier_id = $5
       WHERE id = $6 RETURNING id, plate, capacity_kg::text, active`,
      [plate, normalisedPlate, String(capacityKg), active, carrierId, id],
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
      plate: string;
      trip_count: number;
      queue_count: number;
    }>(
      `SELECT v.carrier_id, v.plate,
              COALESCE((SELECT COUNT(*) FROM trips t WHERE t.vehicle_id = v.id), 0)::int AS trip_count,
              COALESCE((SELECT COUNT(*) FROM queue_entries qe WHERE qe.vehicle_id = v.id), 0)::int AS queue_count
       FROM vehicles v WHERE v.id = $1 LIMIT 1`,
      [id],
    );
    const v = counts.rows[0];
    if (!v) throw new DomainError('NOT_FOUND', 'Vehicle not found.', 404);
    if (actor.membership.role === 'dispatcher' && v.carrier_id !== actor.membership.orgId) {
      throw new DomainError('FORBIDDEN', 'Vehicle does not belong to your carrier.', 403);
    }
    if (v.trip_count > 0 || v.queue_count > 0) {
      throw new DomainError(
        'VEHICLE_IN_USE',
        `Cannot delete "${v.plate}" because it has linked trips or queue entries.`,
        409,
      );
    }

    await query(`DELETE FROM vehicles WHERE id = $1`, [id]);
    invalidateCachePrefix('master-options:');
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
