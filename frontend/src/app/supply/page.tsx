import { redirect } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { getOrSetCache } from '@/server/cache';
import { AppShell } from '@/components/AppShell';
import { SupplyClient } from './SupplyClient';

export const dynamic = 'force-dynamic';

export default async function SupplyPage() {
  const actor = await requireSessionActor([
    'supplier_officer',
    'administrator',
  ]).catch(() => null);
  if (!actor) redirect('/login');

  const siteKey = actor.membership.siteId ?? 'all';
  const { sites, initialListings } = await getOrSetCache(`supply:${siteKey}`, 20_000, async () => {
    const [sitesRes, listingsRes] = await Promise.all([
      query<{ id: string; name: string; code: string }>(
        `SELECT id, name, code FROM sites WHERE ($1::text IS NULL OR id::text=$1) ORDER BY name ASC`,
        [actor.membership.siteId],
      ),
      query<{
        id: string;
        site_id: string;
        site_name: string;
        grade: string;
        open_at: string;
        close_at: string;
        start_day: string;
        end_day: string;
        total_kg: string;
        approved_kg: string;
        status: string;
        policy_version: string;
        version: number;
        pending_count: number;
        request_count: number;
      }>(
        `SELECT
           l.id, l.site_id, s.name AS site_name, l.grade,
           l.open_at, l.close_at, l.start_day::text, l.end_day::text,
           l.total_kg::text, l.approved_kg::text, l.status, l.policy_version, l.version,
           COUNT(r.id) FILTER (WHERE r.state = 'pending')::int AS pending_count,
           COUNT(r.id)::int AS request_count
         FROM listings l
         JOIN sites s ON s.id = l.site_id
         LEFT JOIN requests r ON r.listing_id = l.id
         WHERE ($1::text IS NULL OR l.site_id::text = $1)
         GROUP BY l.id, s.name
         ORDER BY l.created_at DESC`,
        [actor.membership.siteId],
      ),
    ]);

    return {
      sites: sitesRes.rows,
      initialListings: listingsRes.rows.map((r) => ({
        id: r.id,
        siteId: r.site_id,
        siteName: r.site_name,
        grade: r.grade,
        openAt: r.open_at,
        closeAt: r.close_at,
        startDay: r.start_day,
        endDay: r.end_day,
        totalKg: Number(r.total_kg),
        approvedKg: Number(r.approved_kg),
        status: r.status,
        policyVersion: r.policy_version,
        version: r.version,
        pendingCount: r.pending_count,
        requestCount: r.request_count,
      })),
    };
  });

  return (
    <AppShell
      actor={actor}
      title="Monthly supply"
      subtitle="Manage supply listings, lifting windows and buyer requests."
    >
      <SupplyClient sites={sites} initialListings={initialListings} />
    </AppShell>
  );
}
