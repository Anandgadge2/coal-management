import { redirect } from 'next/navigation';
import { hasAnyPermission, requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { getSiteToday } from '@/domain/quota';
import { AppShell } from '@/components/AppShell';
import { FleetClient } from './FleetClient';
import {
  FleetMasterPanel,
  type CarrierOption,
  type FleetDriverRow,
  type FleetVehicleRow,
} from './FleetMasterPanel';

export const dynamic = 'force-dynamic';

export default async function FleetPage() {
  const actor = await requireAnyPermission([
    'fleet.manage',
    'queue.decide',
    'roles.manage',
  ]).catch(() => null);
  if (!actor) redirect('/login');
  const isDispatcher = actor.membership.role === 'dispatcher' && !hasAnyPermission(actor, ['queue.decide', 'roles.manage']);

  const nomsRes = await query<{
    id: string;
    allocation_id: string;
    buyer_name: string;
    site_name: string;
    valid_from: string;
    valid_to: string;
  }>(
    `SELECT n.id, n.allocation_id, o.name AS buyer_name, s.name AS site_name,
            n.valid_from::text, n.valid_to::text
     FROM nominations n
     JOIN allocations a ON a.id = n.allocation_id
     JOIN organisations o ON o.id = a.buyer_id
     JOIN sites s ON s.id = a.site_id
     WHERE n.carrier_id = $1 AND n.active = true
     ORDER BY n.created_at DESC`,
    [actor.membership.orgId],
  );

  const vehiclesRes = await query<{ id: string; plate: string; capacity_kg: string }>(
    `SELECT id, plate, capacity_kg::text FROM vehicles WHERE carrier_id = $1 AND active = true ORDER BY plate ASC`,
    [actor.membership.orgId],
  );

  const driversRes = await query<{ id: string; full_name: string; driver_code: string }>(
    `SELECT id, full_name, driver_code FROM drivers WHERE carrier_id = $1 AND active = true ORDER BY full_name ASC`,
    [actor.membership.orgId],
  );

  const tripsRes = await query<{
    id: string;
    plate: string;
    driver_name: string;
    driver_code: string;
    site_name: string;
    planned_kg: string;
    service_day: string;
    state: string;
    pass_id: string | null;
    short_ref: string | null;
    pass_revoked_at: string | null;
    pass_consumed_at: string | null;
  }>(
    `SELECT t.id, v.plate, d.full_name AS driver_name, d.driver_code, s.name AS site_name,
            t.planned_kg::text, t.service_day::text, t.state,
            p.id AS pass_id, p.short_ref, p.revoked_at AS pass_revoked_at, p.consumed_at AS pass_consumed_at
     FROM trips t
     JOIN nominations n ON n.id = t.nomination_id
     JOIN vehicles v ON v.id = t.vehicle_id
     JOIN drivers d ON d.id = t.driver_id
     JOIN sites s ON s.id = t.site_id
     LEFT JOIN LATERAL (
       SELECT id, short_ref, revoked_at, consumed_at
       FROM passes WHERE trip_id = t.id ORDER BY created_at DESC LIMIT 1
     ) p ON true
     WHERE n.carrier_id = $1
     ORDER BY t.created_at DESC`,
    [actor.membership.orgId],
  );

  const [masterVehiclesRes, masterDriversRes, carriersRes] = await Promise.all([
    query<FleetVehicleRow>(
      `SELECT v.id, v.carrier_id, o.name AS carrier_name, v.plate, v.capacity_kg::text, v.active,
              COALESCE((SELECT COUNT(*) FROM trips t WHERE t.vehicle_id = v.id), 0)::int AS trip_count,
              COALESCE((SELECT COUNT(*) FROM queue_entries qe WHERE qe.vehicle_id = v.id), 0)::int AS queue_count
       FROM vehicles v
       JOIN organisations o ON o.id = v.carrier_id
       ${isDispatcher ? 'WHERE v.carrier_id = $1' : ''}
       ORDER BY v.plate ASC`,
      isDispatcher ? [actor.membership.orgId] : [],
    ),
    query<FleetDriverRow>(
      `SELECT d.id, d.carrier_id, o.name AS carrier_name, d.driver_code, d.full_name,
              d.contact_ref, d.active,
              COALESCE((SELECT COUNT(*) FROM trips t WHERE t.driver_id = d.id), 0)::int AS trip_count,
              COALESCE((SELECT COUNT(*) FROM queue_entries qe WHERE qe.driver_id = d.id), 0)::int AS queue_count
       FROM drivers d
       JOIN organisations o ON o.id = d.carrier_id
       ${isDispatcher ? 'WHERE d.carrier_id = $1' : ''}
       ORDER BY d.full_name ASC`,
      isDispatcher ? [actor.membership.orgId] : [],
    ),
    query<CarrierOption>(
      `SELECT id, name FROM organisations WHERE kind = 'transporter' AND status = 'active' ORDER BY name ASC`,
    ),
  ]);

  const today = getSiteToday(new Date(), 'Asia/Kolkata');

  return (
    <AppShell
      actor={actor}
      title="Fleet dispatch"
      subtitle="Manage vehicles & drivers, assign trucks to nominated allocations, and manage trip passes."
    >
      <div className="space-y-6">
        <FleetMasterPanel
          initialVehicles={masterVehiclesRes.rows}
          initialDrivers={masterDriversRes.rows}
          carriers={carriersRes.rows}
          isDispatcher={isDispatcher}
        />
        <FleetClient
        today={today}
        nominations={nomsRes.rows.map((n) => ({
          id: n.id,
          allocationId: n.allocation_id,
          label: `${n.buyer_name} · ${n.site_name} (${n.valid_from} to ${n.valid_to})`,
        }))}
        vehicles={vehiclesRes.rows.map((v) => ({
          id: v.id,
          plate: v.plate,
          capacityKg: Number(v.capacity_kg),
        }))}
        drivers={driversRes.rows.map((d) => ({
          id: d.id,
          name: d.full_name,
          code: d.driver_code,
        }))}
        initialTrips={tripsRes.rows.map((t) => ({
          id: t.id,
          plate: t.plate,
          driverName: t.driver_name,
          driverCode: t.driver_code,
          siteName: t.site_name,
          plannedKg: Number(t.planned_kg),
          serviceDay: t.service_day,
          state: t.state,
          passId: t.pass_id,
          shortRef: t.short_ref,
          passRevoked: Boolean(t.pass_revoked_at),
          passConsumed: Boolean(t.pass_consumed_at),
        }))}
      />
      </div>
    </AppShell>
  );
}
