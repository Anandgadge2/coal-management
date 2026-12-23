import { Landing } from './Landing';
import { getSessionActor } from '@/server/auth';
import { query } from '@/server/db';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const actor = await getSessionActor();

  const statsRes = await query<{
    published_tonnes: string;
    pending_requests: number;
    active_trips: number;
    active_roles: number;
    active_sites: number;
  }>(
    `SELECT
       COALESCE((SELECT SUM(total_kg) / 1000 FROM listings WHERE status = 'published'), 0)::text AS published_tonnes,
       COALESCE((SELECT COUNT(*) FROM requests WHERE state = 'pending'), 0)::int AS pending_requests,
       COALESCE((SELECT COUNT(*) FROM trips WHERE state IN ('assigned', 'pass_issued', 'admitted')), 0)::int AS active_trips,
       COALESCE((SELECT COUNT(*) FROM roles), 9)::int AS active_roles,
       COALESCE((SELECT COUNT(*) FROM sites), 1)::int AS active_sites`,
  ).catch(() => ({
    rows: [
      {
        published_tonnes: '100000',
        pending_requests: 1,
        active_trips: 1,
        active_roles: 9,
        active_sites: 1,
      },
    ],
  }));

  const stats = statsRes.rows[0]!;

  return (
    <Landing
      destination={actor ? actor.membership.homePath : '/login'}
      actorName={actor?.displayName ?? null}
      actorRole={actor?.membership.roleName ?? null}
      stats={{
        publishedTonnes: Number(stats.published_tonnes),
        pendingRequests: stats.pending_requests,
        activeTrips: stats.active_trips,
        activeRoles: stats.active_roles,
        activeSites: stats.active_sites,
      }}
    />
  );
}
