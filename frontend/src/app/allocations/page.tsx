import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';
import { getOrSetCache } from '@/server/cache';
import { AllocationsClient, type AllocationRow } from './AllocationsClient';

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

  const cacheKey = `allocations:${actor.membership.role}:${actor.membership.orgId}`;
  const rows = await getOrSetCache(cacheKey, 20_000, async () => {
    const res = await query<AllocationRow>(
      `SELECT al.id, s.name AS site_name, b.name AS buyer_name,
              al.approved_kg::text, al.start_day::text, al.end_day::text, al.policy_version,
              COALESCE(SUM(qb.held_kg), 0)::text AS held_kg,
              COALESCE(SUM(qb.lifted_kg), 0)::text AS lifted_kg,
              COALESCE(SUM(qb.expired_kg), 0)::text AS expired_kg
       FROM allocations al
       JOIN requests r ON r.id = al.request_id
       JOIN listings l ON l.id = r.listing_id
       JOIN sites s ON s.id = l.site_id
       JOIN organisations b ON b.id = r.buyer_id
       LEFT JOIN buckets qb ON qb.allocation_id = al.id
       ${where}
       GROUP BY al.id, s.name, b.name
       ORDER BY al.created_at DESC
       LIMIT 100`,
      params,
    );
    return res.rows;
  });

  return (
    <AppShell
      actor={actor}
      title="Allocations"
      subtitle="Approved coal entitlements, daily quota balances, and multi-carrier splits."
    >
      <AllocationsClient rows={rows} />
    </AppShell>
  );
}
