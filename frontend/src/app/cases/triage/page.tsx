import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldAlert, Clock3, CheckCircle2, Layers, Eye } from 'lucide-react';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { query } from '@/server/db';

export const dynamic = 'force-dynamic';

export default async function CaseTriagePage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  const [res, summaryRes] = await Promise.all([
    query<{
      id: string;
      category: string;
      queue: string;
      status: string;
      created_at: string;
    }>(
      `SELECT id, category, owner_queue AS queue, status, created_at
       FROM cases
       WHERE owner_queue = 'manual_triage' AND status <> 'resolved'
       ORDER BY created_at ASC
       LIMIT 100`,
    ),
    query<{
      open_total: number;
      resolved_total: number;
      categories: number;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE status <> 'resolved')::int AS open_total,
         COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_total,
         COUNT(DISTINCT category)::int AS categories
       FROM cases`,
    ),
  ]);

  const summary = summaryRes.rows[0];

  return (
    <AppShell
      actor={actor}
      title="Grievance Manual Triage"
      subtitle="Unmapped or unclear complaints awaiting department routing."
      action={
        <Link
          href="/cases"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          All cases
        </Link>
      }
    >
      <div className="space-y-5">
        <KpiGrid columns={4}>
          <KpiCard
            tone="amber"
            label="Awaiting Triage"
            value={res.rows.length}
            subtext="Unmapped complaints"
            icon={<Clock3 className="h-4 w-4" />}
          />
          <KpiCard
            tone="rose"
            label="Total Open Cases"
            value={summary?.open_total ?? 0}
            subtext="Across all queues"
            icon={<ShieldAlert className="h-4 w-4" />}
            href="/cases"
          />
          <KpiCard
            tone="emerald"
            label="Resolved Cases"
            value={summary?.resolved_total ?? 0}
            subtext="Closed grievances"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <KpiCard
            tone="blue"
            label="Case Categories"
            value={summary?.categories ?? 0}
            subtext="Distinct issue types"
            icon={<Layers className="h-4 w-4" />}
          />
        </KpiGrid>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="w-16 px-4 py-3 text-center">Sr. No.</th>
                  <th className="px-4 py-3">Case Ref</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {res.rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      No unmapped cases awaiting triage.
                    </td>
                  </tr>
                ) : (
                  res.rows.map((r, i) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-slate-500 tabular-nums">
                        {i + 1}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-bold">
                        <Link
                          href={`/cases/${r.id}`}
                          className="text-[#f59723] hover:underline"
                          title="Open case details"
                        >
                          {r.id.slice(0, 8)}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-semibold uppercase text-slate-800">
                        {r.category}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <StatusBadge
                          label={r.status.replaceAll('_', ' ')}
                          tone={r.status === 'open' ? 'caution' : 'neutral'}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {new Date(r.created_at).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/cases/${r.id}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/15 bg-[#141414] px-2.5 text-xs font-semibold text-neutral-200 transition hover:border-[#f59723] hover:text-[#f59723]"
                        >
                          <Eye size={13} />
                          View
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
