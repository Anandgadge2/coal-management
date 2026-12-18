import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { assertIsoDate, DomainError } from '@/domain/quota';

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(['dispatcher']);
    const body = (await req.json()) as {
      nominationId?: string;
      vehicleId?: string;
      driverId?: string;
      serviceDay?: string;
      plannedKg?: number;
    };

    const plannedKg = Number(body.plannedKg);
    if (!body.nominationId || !body.vehicleId || !body.driverId || !body.serviceDay) {
      throw new DomainError(
        'MISSING_FIELDS',
        'nominationId, vehicleId, driverId, and serviceDay are required.',
        422,
      );
    }
    assertIsoDate(body.serviceDay, 'serviceDay');
    if (!Number.isSafeInteger(plannedKg) || plannedKg <= 0) {
      throw new DomainError('INVALID_QUANTITY', 'plannedKg must be a positive integer.', 422);
    }

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: 'POST /api/v1/trips',
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const nomRes = await tx.query<{
          id: string;
          allocation_id: string;
          carrier_id: string;
          valid_from: string;
          valid_to: string;
          active: boolean;
          site_id: string;
        }>(
          `SELECT n.id, n.allocation_id, n.carrier_id, n.valid_from::text, n.valid_to::text, n.active, a.site_id
           FROM nominations n
           JOIN allocations a ON a.id = n.allocation_id
           WHERE n.id = $1 FOR UPDATE`,
          [body.nominationId],
        );
        const nom = nomRes.rows[0];
        if (!nom || nom.carrier_id !== actor.membership.orgId || !nom.active) {
          throw new DomainError('NOT_FOUND', 'Active nomination not found for your fleet.', 404);
        }
        if (body.serviceDay! < nom.valid_from || body.serviceDay! > nom.valid_to) {
          throw new DomainError(
            'INVALID_SERVICE_DAY',
            `serviceDay must be within nomination window (${nom.valid_from} to ${nom.valid_to}).`,
            422,
          );
        }

        const vehRes = await tx.query<{ id: string; carrier_id: string; active: boolean }>(
          `SELECT id, carrier_id, active FROM vehicles WHERE id = $1`,
          [body.vehicleId],
        );
        const veh = vehRes.rows[0];
        if (!veh || veh.carrier_id !== actor.membership.orgId || !veh.active) {
          throw new DomainError('INVALID_VEHICLE', 'Active vehicle not found in your fleet.', 404);
        }

        const drvRes = await tx.query<{ id: string; carrier_id: string; active: boolean }>(
          `SELECT id, carrier_id, active FROM drivers WHERE id = $1`,
          [body.driverId],
        );
        const drv = drvRes.rows[0];
        if (!drv || drv.carrier_id !== actor.membership.orgId || !drv.active) {
          throw new DomainError('INVALID_DRIVER', 'Active driver not found in your fleet.', 404);
        }

        // Check active trip overlap for this vehicle
        const overlap = await tx.query<{ id: string }>(
          `SELECT id FROM trips WHERE vehicle_id = $1 AND state IN ('assigned', 'pass_issued', 'admitted') LIMIT 1`,
          [body.vehicleId],
        );
        if (overlap.rows[0]) {
          throw new DomainError(
            'VEHICLE_ALREADY_ASSIGNED',
            'Vehicle already has an active trip. Complete or cancel/revoke it before reassigning.',
            409,
          );
        }

        const inserted = await tx.query<{ id: string }>(
          `INSERT INTO trips (
             nomination_id, allocation_id, site_id, vehicle_id, driver_id,
             planned_kg, service_day, state, created_by
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'assigned', $8)
           RETURNING id`,
          [
            nom.id,
            nom.allocation_id,
            nom.site_id,
            body.vehicleId,
            body.driverId,
            plannedKg,
            body.serviceDay,
            actor.userId,
          ],
        );

        const tripId = inserted.rows[0]!.id;
        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'trip.create', 'trip', $3, $4::jsonb)`,
          [
            actor.userId,
            actor.membership.orgId,
            tripId,
            JSON.stringify({ plannedKg, serviceDay: body.serviceDay }),
          ],
        );

        return { status: 201, payload: { tripId, state: 'assigned' } };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
