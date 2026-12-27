import { NextRequest } from 'next/server';
import { requirePermission, requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { assertIsoDate, DomainError } from '@/domain/quota';

export async function GET() {
  try {
    const actor = await requireSessionActor();
    const role = actor.membership.role;
    const params: unknown[] = [];
    let whereSql = '';

    if (role === 'driver') {
      params.push(actor.userId);
      whereSql = 'WHERE d.user_id = $1';
    } else if (role === 'dispatcher') {
      params.push(actor.membership.orgId);
      whereSql = 'WHERE v.carrier_id = $1';
    } else if (role === 'buyer') {
      params.push(actor.membership.orgId);
      whereSql = 'WHERE r.buyer_id = $1';
    } else if (role === 'supplier_operator' || role === 'mine_manager' || role === 'gate_operator') {
      if (actor.membership.siteId) {
        params.push(actor.membership.siteId);
        whereSql = 'WHERE t.site_id = $1';
      }
    }

    const res = await query<{
      id: string;
      plate_no: string;
      driver_name: string;
      site_name: string;
      destination_name: string | null;
      planned_kg: string;
      service_day: string;
      state: string;
      pass_short_ref: string | null;
      pass_expires_at: string | null;
      adjusted_deadline: string | null;
      created_at: string;
    }>(
      `SELECT
         t.id,
         v.plate AS plate_no,
         d.full_name AS driver_name,
         s.name AS site_name,
         dst.name AS destination_name,
         t.planned_kg::text,
         t.service_day::text,
         t.state,
         p.short_ref AS pass_short_ref,
         p.expires_at::text AS pass_expires_at,
         a.adjusted_deadline::text AS adjusted_deadline,
         t.created_at::text
       FROM trips t
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN drivers d ON d.id = t.driver_id
       JOIN sites s ON s.id = t.site_id
       JOIN allocations al ON al.id = t.allocation_id
       JOIN requests r ON r.id = al.request_id
       LEFT JOIN assignments a ON a.trip_id = t.id
       LEFT JOIN transport_bookings tb ON tb.id = a.booking_id
       LEFT JOIN destinations dst ON dst.id = tb.destination_id
       LEFT JOIN passes p ON p.trip_id = t.id AND p.revoked_at IS NULL AND p.consumed_at IS NULL
       ${whereSql}
       ORDER BY t.created_at DESC
       LIMIT 50`,
      params,
    );

    return jsonOk({
      items: res.rows.map((row) => ({
        id: row.id,
        code: row.pass_short_ref || `TRP-${row.id.slice(0, 8).toUpperCase()}`,
        plate_no: row.plate_no,
        driver_name: row.driver_name,
        site_name: row.site_name,
        destination_name: row.destination_name ?? 'Destination pending',
        planned_kg: row.planned_kg,
        service_day: row.service_day,
        state: row.state,
        pass_token: row.pass_short_ref,
        pass_expires_at: row.pass_expires_at,
        adjusted_deadline: row.adjusted_deadline,
        created_at: row.created_at,
      })),
      asOf: new Date().toISOString(),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission('fleet.manage');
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
