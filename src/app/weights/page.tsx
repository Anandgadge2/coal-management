import { redirect } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { WeightsClient } from './WeightsClient';

export const dynamic = 'force-dynamic';

export default async function WeightsPage() {
  const actor = await requireSessionActor(['weigh_operator', 'supervisor']).catch(() => null);
  if (!actor) redirect('/login');

  const visitsRes = await query<{
    id: string;
    gate_id: string;
    admitted_at: string;
    admitted_site_day: string;
    reserved_kg: string;
    slip_ref: string | null;
    net_kg: string | null;
    posted_at: string | null;
    exception_reason: string | null;
    plate: string;
    buyer_name: string;
  }>(
    `SELECT v.id, v.gate_id, v.admitted_at, v.admitted_site_day::text,
            v.reserved_kg::text, v.slip_ref, v.net_kg::text, v.posted_at, v.exception_reason,
            veh.plate, bo.name AS buyer_name
     FROM visits v
     JOIN trips t ON t.id = v.trip_id
     JOIN vehicles veh ON veh.id = t.vehicle_id
     JOIN allocations a ON a.id = t.allocation_id
     JOIN organisations bo ON bo.id = a.buyer_id
     ORDER BY v.admitted_at DESC
     LIMIT 30`,
  );

  return (
    <AppShell
      actor={actor}
      title="Weighbridge settlement"
      subtitle="Record unique slip reference and net coal weight. Unused hold returns to free balance; excess opens a supervisor exception."
    >
      <WeightsClient
        initialVisits={visitsRes.rows.map((v) => ({
          id: v.id,
          gateId: v.gate_id,
          admittedAt: v.admitted_at,
          admittedSiteDay: v.admitted_site_day,
          reservedKg: Number(v.reserved_kg),
          slipRef: v.slip_ref,
          netKg: v.net_kg ? Number(v.net_kg) : null,
          postedAt: v.posted_at,
          exceptionReason: v.exception_reason,
          plate: v.plate,
          buyerName: v.buyer_name,
        }))}
      />
    </AppShell>
  );
}
