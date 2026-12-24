import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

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

  return (
    <AppShell actor={actor} title="Carrier Memberships" subtitle="Transporters and verified independent owners registered under each Association.">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Association</th>
              <th className="px-4 py-3">Carrier / Owner</th>
              <th className="px-4 py-3">Valid From</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {res.rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No Association memberships recorded yet.</td></tr>
            ) : res.rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-medium">{r.association_name}</td>
                <td className="px-4 py-3 font-semibold">{r.carrier_name}</td>
                <td className="px-4 py-3 text-xs">{String(r.valid_from).slice(0, 10)}</td>
                <td className="px-4 py-3 capitalize">{r.state}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.reason || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
