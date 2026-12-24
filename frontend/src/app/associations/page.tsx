import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

export default async function AssociationsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const res = await query<{
    id: string;
    code: string;
    name: string;
    association_name: string;
    reporting_point_count: number;
    member_count: number;
    active: boolean;
  }>(
    `SELECT qp.id, qp.code, qp.name, o.name AS association_name, qp.active,
            COUNT(DISTINCT rp.id)::int AS reporting_point_count,
            COUNT(DISTINCT am.id)::int AS member_count
     FROM queue_pools qp
     JOIN organisations o ON o.id = qp.association_org_id
     LEFT JOIN reporting_points rp ON rp.pool_id = qp.id AND rp.active = true
     LEFT JOIN association_members am ON am.association_org_id = qp.association_org_id AND am.state = 'active'
     GROUP BY qp.id, o.id
     ORDER BY qp.name ASC`,
  );

  return (
    <AppShell actor={actor} title="Association Directory" subtitle="Verified transport Associations, queue pools, and reporting coverage.">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Pool Code</th>
              <th className="px-4 py-3">Pool Name</th>
              <th className="px-4 py-3">Association</th>
              <th className="px-4 py-3">Points</th>
              <th className="px-4 py-3">Members</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {res.rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No Associations or queue pools configured yet.</td></tr>
            ) : res.rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold">{r.code}</td>
                <td className="px-4 py-3">{r.name}</td>
                <td className="px-4 py-3">{r.association_name}</td>
                <td className="px-4 py-3 tabular-nums">{r.reporting_point_count}</td>
                <td className="px-4 py-3 tabular-nums">{r.member_count}</td>
                <td className="px-4 py-3">{r.active ? 'Active' : 'Inactive'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
