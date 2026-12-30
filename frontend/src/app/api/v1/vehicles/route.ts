import { requireAnyPermission } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET() {
  try {
    const actor = await requireAnyPermission([
      'fleet.manage',
      'queue.decide',
      'gate.admit',
      'weights.settle',
      'roles.manage',
    ]);
    const isDispatcher = actor.membership.role === 'dispatcher';
    const res = await query(
      `SELECT v.id, v.carrier_id, o.name AS carrier_name, v.plate, v.capacity_kg::text, v.active,
              COALESCE((SELECT COUNT(*) FROM trips t WHERE t.vehicle_id = v.id), 0)::int AS trip_count,
              COALESCE((SELECT COUNT(*) FROM queue_entries qe WHERE qe.vehicle_id = v.id), 0)::int AS queue_count
       FROM vehicles v
       JOIN organisations o ON o.id = v.carrier_id
       ${isDispatcher ? 'WHERE v.carrier_id = $1' : ''}
       ORDER BY v.plate ASC`,
      isDispatcher ? [actor.membership.orgId] : [],
    );
    return jsonOk({ items: res.rows });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['fleet.manage', 'queue.decide', 'roles.manage']);
    const body = await readJsonBody<{
      carrierId?: string;
      plate?: string;
      capacityKg?: number | string;
    }>(req);

    const carrierId =
      actor.membership.role === 'dispatcher'
        ? actor.membership.orgId
        : body.carrierId?.trim() || actor.membership.orgId;
    const plate = body.plate?.trim().toUpperCase() || '';
    const normalisedPlate = plate.replace(/[^A-Z0-9]/g, '');
    const capacityKg = Math.round(Number(body.capacityKg));

    if (normalisedPlate.length < 4 || normalisedPlate.length > 20) {
      throw new DomainError('INVALID_PLATE', 'Enter a valid vehicle registration plate.', 422);
    }
    if (!Number.isSafeInteger(capacityKg) || capacityKg <= 0) {
      throw new DomainError('INVALID_CAPACITY', 'Capacity must be a positive number.', 422);
    }

    const dup = await query<{ id: string }>(
      `SELECT id FROM vehicles WHERE normalised_plate = $1 LIMIT 1`,
      [normalisedPlate],
    );
    if (dup.rows[0]) {
      throw new DomainError('DUPLICATE_PLATE', `Vehicle "${plate}" already exists.`, 409);
    }

    const ins = await query<{ id: string; plate: string; capacity_kg: string; active: boolean }>(
      `INSERT INTO vehicles (carrier_id, plate, normalised_plate, capacity_kg, active)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id, plate, capacity_kg::text, active`,
      [carrierId, plate, normalisedPlate, String(capacityKg)],
    );

    invalidateCachePrefix('master-options:');
    return jsonOk({ item: ins.rows[0] }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
