import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

export default async function AllocationsListPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  const isBuyer = actor.membership.role === 'buyer';
  const isSupplier = actor.membership.role === 'supplier_officer';
  const params: unknown[] = [];
  let where = '';
  if (isBuyer) {
    params.push(actor.membership.orgId);
    where = `WHERE r.buyer_id = $1`;
  } else if (isSupplier) {
    params.push(actor.membership.orgId);
    where = `WHERE s.supplier_id = $1`;
  }

  const res = await query<{
    id: string;
    site_name: string;
    buyer_name: string;
    approved_kg: string;
    held_kg: string;
    lifted_kg: string;
    expired_kg: string;
    start_day: string;
    end_day: string;
    policy_version: string;
  }>(
    `SELECT al.id, s.name AS site_name, b.name AS buyer_name,
            al.approved_kg::text, al.start_day, al.end_day, al.policy_version,
            COALESCE(SUM(qb.held_kg), 0)::text AS held_kg,
            COALESCE(SUM(qb.lifted_kg), 0)::text AS lifted_kg,
            COALESCE(SUM(qb.expired_kg), 0)::text AS expired_kg
     FROM allocations al
     JOIN requests r ON r.id = al.request_id
     JOIN listings l ON l.id = r.listing_id
     JOIN sites s ON s.id = l.site_id
     JOIN organisations b ON b.id = r.buyer_id
     LEFT JOIN quota_buckets qb ON qb.allocation_id = al.id
     ${where}
     GROUP BY al.id, s.name, b.name
     ORDER BY al.created_at DESC
     LIMIT 100`,
    params,
  );

  return (
    <AppShell actor={actor} title="Allocations" subtitle="Approved coal entitlements, daily quota balances, and carrier splits.">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Site / Buyer</th>
              <th className="px-4 py-3">Period</th>
              <th className="px-4 py-3">Approved</th>
              <th className="px-4 py-3">Held</th>
              <th className="px-4 py-3">Lifted</th>
              <th className="px-4 py-3">Expired</th>
              <th className="px-4 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {res.rows.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">No allocations found in your scope.</td></tr>
            ) : res.rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">
                  <div className="font-semibold">{r.site_name}</div>
                  <div className="text-xs text-slate-500">{r.buyer_name}</div>
                </td>
                <td className="px-4 py-3 text-xs">{String(r.start_day).slice(0, 10)} → {String(r.end_day).slice(0, 10)}</td>
                <td className="px-4 py-3 font-semibold tabular-nums">{(Number(r.approved_kg) / 1000).toFixed(3)} t</td>
                <td className="px-4 py-3 tabular-nums">{(Number(r.held_kg) / 1000).toFixed(3)} t</td>
                <td className="px-4 py-3 tabular-nums">{(Number(r.lifted_kg) / 1000).toFixed(3)} t</td>
                <td className="px-4 py-3 tabular-nums">{(Number(r.expired_kg) / 1000).toFixed(3)} t</td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/allocations/${r.id}`} className="font-semibold text-[var(--accent)] hover:underline">Open →</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
