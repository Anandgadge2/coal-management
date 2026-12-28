import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Users, CheckCircle2, Building2, AlertCircle } from 'lucide-react';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { query } from '@/server/db';

export const dynamic = 'force-dynamic';

export default async function AssociationMembersPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const res = await query<{
    id: string;
    association_name: string;
    carrier_name: string;
    state: string;
    valid_from: string;
    reason: string | null;
  }>(
    `SELECT am.id, ao.name AS association_name, co.name AS carrier_name,
            am.state, am.valid_from, am.reason
     FROM association_members am
     JOIN organisations ao ON ao.id = am.association_org_id
     JOIN organisations co ON co.id = am.carrier_org_id
     ORDER BY ao.name, co.name ASC`,
  );

  const activeCount = res.rows.filter((r) => r.state === 'active').length;
  const inactiveCount = res.rows.length - activeCount;
  const associationCount = new Set(res.rows.map((r) => r.association_name)).size;

  return (
    <AppShell
      actor={actor}
      title="Carrier Memberships"
      subtitle="Transporters and verified independent owners registered under each Association."
      action={
        <Link
          href="/associations"
          className="inline-flex h-10 items-center gap-2 border border-white/15 bg-[#121212] px-4 text-xs font-bold uppercase tracking-wider text-neutral-200 transition hover:border-[#f59723] hover:text-[#f59723]"
        >
          <Building2 size={14} />
          Association Directory
        </Link>
      }
    >
      <div className="space-y-5">
        <KpiGrid columns={4}>
          <KpiCard
            tone="blue"
            label="Total Memberships"
            value={res.rows.length}
            subtext="Registered carriers & owners"
            icon={<Users className="h-4 w-4" />}
          />
          <KpiCard
            tone="emerald"
            label="Active Members"
            value={activeCount}
            subtext="Eligible for FIFO dispatch"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <KpiCard
            tone="amber"
            label="Inactive / Suspended"
            value={inactiveCount}
            subtext="Pending review or expired"
            icon={<AlertCircle className="h-4 w-4" />}
          />
          <KpiCard
            tone="teal"
            label="Associations"
            value={associationCount}
            subtext="Represented bodies"
            icon={<Building2 className="h-4 w-4" />}
            href="/associations"
          />
        </KpiGrid>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="w-16 px-4 py-3 text-center">Sr. No.</th>
                  <th className="px-4 py-3">Association</th>
                  <th className="px-4 py-3">Carrier / Owner</th>
                  <th className="px-4 py-3">Valid From</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {res.rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      No Association memberships recorded yet.
                    </td>
                  </tr>
                ) : (
                  res.rows.map((r, i) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-slate-500 tabular-nums">
                        {i + 1}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-800">{r.association_name}</td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">{r.carrier_name}</td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                        {String(r.valid_from).slice(0, 10)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <StatusBadge
                          label={r.state.replaceAll('_', ' ')}
                          tone={r.state === 'active' ? 'success' : 'caution'}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">{r.reason || '—'}</td>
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
