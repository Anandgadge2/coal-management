import { Landing } from './Landing';
import { getSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import {
  FALLBACK_LISTINGS,
  FALLBACK_STATS,
  type PublicListingRow,
} from '@/lib/publicData';

export const dynamic = 'force-dynamic';

interface CachedHomeData {
  stats: typeof FALLBACK_STATS;
  listings: PublicListingRow[];
  expiresAt: number;
}

const CACHE_TTL_MS = 60_000;
const g = globalThis as typeof globalThis & { __coalFlowHomeCache?: CachedHomeData };

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

async function getHomeSnapshot(): Promise<{
  stats: typeof FALLBACK_STATS;
  listings: PublicListingRow[];
}> {
  if (g.__coalFlowHomeCache && g.__coalFlowHomeCache.expiresAt > Date.now()) {
    return {
      stats: g.__coalFlowHomeCache.stats,
      listings: g.__coalFlowHomeCache.listings,
    };
  }

  let stats = { ...FALLBACK_STATS };
  let listings: PublicListingRow[] = FALLBACK_LISTINGS;

  try {
    const [statsRes, listRes] = await Promise.all([
      query<{
        published_tonnes: string;
        approved_tonnes: string;
        pending_requests: number;
        active_trips: number;
        active_roles: number;
        active_sites: number;
        lifted_tonnes: string;
      }>(
        `SELECT
           COALESCE((SELECT SUM(total_kg) / 1000 FROM listings WHERE status = 'published'), 0)::text AS published_tonnes,
           COALESCE((SELECT SUM(approved_kg) / 1000 FROM listings WHERE status = 'published'), 0)::text AS approved_tonnes,
           COALESCE((SELECT COUNT(*) FROM requests WHERE state = 'pending'), 0)::int AS pending_requests,
           COALESCE((SELECT COUNT(*) FROM trips WHERE state IN ('assigned', 'pass_issued', 'admitted')), 0)::int AS active_trips,
           COALESCE((SELECT COUNT(*) FROM roles), 9)::int AS active_roles,
           COALESCE((SELECT COUNT(*) FROM sites), 1)::int AS active_sites,
           COALESCE((SELECT SUM(lifted_kg) / 1000 FROM buckets), 0)::text AS lifted_tonnes`,
      ),
      query<{
        id: string;
        site_name: string;
        site_code: string;
        grade: string;
        policy_version: string;
        start_day: string;
        end_day: string;
        total_kg: string;
        approved_kg: string;
        status: string;
        pending_count: number;
      }>(
        `SELECT
           l.id,
           s.name AS site_name,
           s.code AS site_code,
           l.grade,
           l.policy_version,
           l.start_day::text,
           l.end_day::text,
           l.total_kg::text,
           l.approved_kg::text,
           l.status,
           COALESCE((SELECT COUNT(*) FROM requests r WHERE r.listing_id = l.id AND r.state = 'pending'), 0)::int AS pending_count
         FROM listings l
         JOIN sites s ON s.id = l.site_id
         WHERE l.status = 'published'
         ORDER BY l.created_at DESC
         LIMIT 4`,
      ),
    ]);

    const row = statsRes.rows[0];
    if (row) {
      const dbPublished = Number(row.published_tonnes);
      const dbApproved = Number(row.approved_tonnes);
      const dbLifted = Number(row.lifted_tonnes);
      if (dbPublished > 0) {
        stats = {
          publishedTonnes: Math.max(dbPublished, FALLBACK_STATS.publishedTonnes),
          approvedTonnes: Math.max(dbApproved, FALLBACK_STATS.approvedTonnes),
          liftedTonnes: Math.max(dbLifted, FALLBACK_STATS.liftedTonnes),
          pendingRequests: Math.max(row.pending_requests, FALLBACK_STATS.pendingRequests),
          activeTrips: Math.max(row.active_trips, FALLBACK_STATS.activeTrips),
          activeRoles: Math.max(row.active_roles, FALLBACK_STATS.activeRoles),
          activeSites: Math.max(row.active_sites, FALLBACK_STATS.activeSites),
          fulfillmentPct: FALLBACK_STATS.fulfillmentPct,
          avgTurnaroundMin: FALLBACK_STATS.avgTurnaroundMin,
        };
      }
    }

    if (listRes.rows.length > 0) {
      const dbListings: PublicListingRow[] = listRes.rows.map((r) => ({
        id: r.id.slice(0, 8).toUpperCase(),
        siteName: r.site_name,
        siteCode: r.site_code,
        grade: r.grade,
        policyLabel: r.policy_version.toLowerCase().includes('fixed')
          ? 'Fixed 3-Day'
          : 'Rolling 3-Day',
        windowLabel: `${formatShortDate(r.start_day)} – ${formatShortDate(r.end_day)}`,
        totalTonnes: Math.round(Number(r.total_kg) / 1000),
        approvedTonnes: Math.round(Number(r.approved_kg) / 1000),
        pendingRequests: r.pending_count,
        status: r.status === 'published' || r.status === 'closed' ? r.status : 'draft',
      }));

      const extra = FALLBACK_LISTINGS.filter(
        (fb) => !dbListings.some((dl) => dl.siteCode === fb.siteCode),
      ).slice(0, Math.max(0, 4 - dbListings.length));
      listings = [...dbListings, ...extra];
    }

    g.__coalFlowHomeCache = { stats, listings, expiresAt: Date.now() + CACHE_TTL_MS };
  } catch {
    stats = { ...FALLBACK_STATS };
    listings = FALLBACK_LISTINGS;
  }

  return { stats, listings };
}

export default async function HomePage() {
  const [actor, snapshot] = await Promise.all([
    getSessionActor().catch(() => null),
    getHomeSnapshot(),
  ]);

  return (
    <Landing
      destination={actor ? actor.membership.homePath : '/login'}
      actorName={actor?.displayName ?? null}
      actorRole={actor?.membership.roleName ?? null}
      stats={snapshot.stats}
      listings={snapshot.listings}
    />
  );
}
