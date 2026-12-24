import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

export default async function CaseTriagePage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const res = await query<{ id: string; category: string; queue: string; status: string; created_at: string }>(
    `SELECT id, category, queue, status, created_at
     FROM cases
     WHERE queue = 'manual_triage' AND status <> 'resolved'
     ORDER BY created_at ASC
     LIMIT 100`,
  );

  return (
    <AppShell actor={actor} title="Grievance Manual Triage" subtitle="Unmapped or unclear complaints awaiting department routing.">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Case</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Submitted</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {res.rows.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">No unmapped cases awaiting triage.</td></tr>
            ) : res.rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-mono text-xs">{r.id.slice(0, 8)}</td>
                <td className="px-4 py-3 uppercase">{r.category}</td>
                <td className="px-4 py-3 capitalize">{r.status}</td>
                <td className="px-4 py-3 text-xs">{new Date(r.created_at).toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
