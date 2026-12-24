import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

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
     ORDER BY rp.name ASC`,
  );

  return (
    <AppShell actor={actor} title="Reporting Points" subtitle="Association queue pools and vehicle check-in points.">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Point Name</th>
              <th className="px-4 py-3">Pool</th>
              <th className="px-4 py-3">District</th>
              <th className="px-4 py-3">Hours</th>
              <th className="px-4 py-3">Waiting Trucks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {res.rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No reporting points configured yet.</td></tr>
            ) : res.rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold">{r.code}</td>
                <td className="px-4 py-3">{r.name}</td>
                <td className="px-4 py-3">{r.pool_name}</td>
                <td className="px-4 py-3">{r.district_code}</td>
                <td className="px-4 py-3 text-xs">{r.hours}</td>
                <td className="px-4 py-3 font-bold tabular-nums">{r.waiting_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
