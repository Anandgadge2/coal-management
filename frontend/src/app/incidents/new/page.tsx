import { redirect } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { IncidentFormClient } from './IncidentFormClient';

export const dynamic = 'force-dynamic';

export default async function NewIncidentPage({
  searchParams,
}: {
  searchParams: Promise<{ tripId?: string }>;
}) {
  const actor = await requireSessionActor(['driver']).catch(() => null);
  if (!actor) redirect('/login');

  const sp = await searchParams;
  const isAdmin = actor.membership.role === 'administrator';
  const tripsRes = await query<{
    id: string;
    plate: string;
    site_name: string;
    service_day: string;
  }>(
    `SELECT t.id, v.plate, s.name AS site_name, t.service_day::text
     FROM trips t
     JOIN drivers d ON d.id = t.driver_id
     JOIN vehicles v ON v.id = t.vehicle_id
     JOIN sites s ON s.id = t.site_id
     ${isAdmin ? '' : 'WHERE d.user_id = $1'}
     ORDER BY t.created_at DESC`,
    isAdmin ? [] : [actor.userId],
  );

  return (
    <AppShell
      actor={actor}
      title="Report transport incident"
      subtitle="Complaints are routed privately to assigned case workers. Your employer and supplier cannot view this report."
    >
      <IncidentFormClient
        defaultTripId={sp.tripId || tripsRes.rows[0]?.id || ''}
        trips={tripsRes.rows.map((t) => ({
          id: t.id,
          label: `${t.plate} · ${t.site_name} (${t.service_day})`,
        }))}
      />
    </AppShell>
  );
}
