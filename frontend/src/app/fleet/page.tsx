import { redirect } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { getSiteToday } from '@/domain/quota';
import { AppShell } from '@/components/AppShell';
import { FleetClient } from './FleetClient';

export const dynamic = 'force-dynamic';

export default async function FleetPage() {
  const actor = await requireSessionActor(['dispatcher']).catch(() => null);
  if (!actor) redirect('/login');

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

  const today = getSiteToday(new Date(), 'Asia/Kolkata');

  return (
    <AppShell
      actor={actor}
      title="Fleet dispatch"
      subtitle="Assign trucks and drivers to nominated allocations, issue trip passes, or revoke unused passes."
    >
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
    </AppShell>
  );
}
