import { redirect } from 'next/navigation';
import { requirePermission } from '@/server/auth';
import { query } from '@/server/db';
import { getOrSetCache } from '@/server/cache';
import { AppShell } from '@/components/AppShell';
import { AnalyticsClient } from './AnalyticsClient';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage() {
  const actor = await requirePermission('reports.view').catch(() => null);
  if (!actor) redirect('/login');

  const rows = await getOrSetCache('analytics:all', 30_000, async () => {
    const res = await query<{
      id: string;
      site_name: string;
      grade: string;
      status: string;
      policy_version: string;
      start_day: string;
      end_day: string;
      total_kg: string;
      approved_kg: string;
      lifted_kg: string;
      held_kg: string;
      expired_kg: string;
      pending_count: number;
    }>(
      `SELECT
         l.id,
         s.name AS site_name,
         l.grade,
         l.status,
         l.policy_version,
         l.start_day::text,
         l.end_day::text,
         l.total_kg::text,
         l.approved_kg::text,
         COALESCE(b.lifted_kg, 0)::text AS lifted_kg,
         COALESCE(b.held_kg, 0)::text AS held_kg,
         COALESCE(b.expired_kg, 0)::text AS expired_kg,
         COALESCE(r.pending_count, 0)::int AS pending_count
       FROM listings l
       JOIN sites s ON s.id = l.site_id
       LEFT JOIN (
         SELECT a.listing_id,
                SUM(bk.lifted_kg) AS lifted_kg,
                SUM(bk.held_kg) AS held_kg,
                SUM(bk.expired_kg) AS expired_kg
         FROM allocations a
         JOIN buckets bk ON bk.allocation_id = a.id
         GROUP BY a.listing_id
       ) b ON b.listing_id = l.id
       LEFT JOIN (
         SELECT listing_id, COUNT(*) AS pending_count
         FROM requests WHERE state = 'pending' GROUP BY listing_id
       ) r ON r.listing_id = l.id
       ORDER BY l.created_at DESC`,
    );

    return res.rows.map((r) => ({
      id: r.id,
      siteName: r.site_name,
      grade: r.grade,
      status: r.status,
      policyVersion: r.policy_version,
      startDay: r.start_day,
      endDay: r.end_day,
      totalKg: Number(r.total_kg),
      approvedKg: Number(r.approved_kg),
      liftedKg: Number(r.lifted_kg),
      heldKg: Number(r.held_kg),
      expiredKg: Number(r.expired_kg),
      pendingCount: Number(r.pending_count),
    }));
  });

  return (
    <AppShell
      actor={actor}
      title="Analytics & insights"
      subtitle="Live allocation velocity, fulfillment breakdown, and sortable site performance."
    >
      <AnalyticsClient rows={rows} />
    </AppShell>
  );
}
