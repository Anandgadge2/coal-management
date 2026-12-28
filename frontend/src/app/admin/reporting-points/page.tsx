import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';
import { ReportingPointsClient } from './ReportingPointsClient';

export const dynamic = 'force-dynamic';

export default async function ReportingPointsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const res = await query<{
    id: string;
    code: string;
    name: string;
    pool_name: string;
    district_code: string;
    address: string;
    hours: string;
    waiting_count: number;
  }>(
    `SELECT rp.id, rp.code, rp.name, qp.name AS pool_name, rp.district_code, rp.address, rp.hours,
            COUNT(qe.id) FILTER (WHERE qe.status = 'waiting')::int AS waiting_count
     FROM reporting_points rp
     JOIN queue_pools qp ON qp.id = rp.pool_id
     LEFT JOIN queue_entries qe ON qe.point_id = rp.id
     GROUP BY rp.id, qp.name
     ORDER BY waiting_count DESC, rp.name ASC`,
  );

  return (
    <AppShell
      actor={actor}
      title="Reporting Points"
      subtitle="Association queue pools and vehicle check-in points."
    >
      <ReportingPointsClient
        rows={res.rows.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          poolName: r.pool_name,
          districtCode: r.district_code,
          address: r.address,
          hours: r.hours,
          waitingCount: r.waiting_count,
        }))}
      />
    </AppShell>
  );
}
