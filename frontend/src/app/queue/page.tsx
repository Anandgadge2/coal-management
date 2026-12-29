import { redirect } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { getOrSetCache } from '@/server/cache';
import { AppShell } from '@/components/AppShell';
import { formatShortId } from '@/domain/format';
import { QueueClient } from './QueueClient';

export const dynamic = 'force-dynamic';

export default async function QueuePage({
  searchParams,
}: {
  searchParams: Promise<{ listingId?: string }>;
}) {
  const actor = await requireSessionActor([
    'supplier_officer',
    'supervisor',
    'administrator',
  ]).catch(() => null);
  if (!actor) redirect('/login');

  const sp = await searchParams;
  const siteKey = actor.membership.siteId ?? 'all';
  const listingsRes = await getOrSetCache(`queue:listings:${siteKey}`, 20_000, () =>
    query<{
      id: string;
      site_name: string;
      total_kg: string;
      approved_kg: string;
      start_day: string;
      end_day: string;
      policy_version: string;
    }>(
      `SELECT l.id, s.name AS site_name, l.total_kg::text, l.approved_kg::text,
              l.start_day::text, l.end_day::text, l.policy_version
       FROM listings l
       JOIN sites s ON s.id = l.site_id
       WHERE l.status = 'published' AND ($1::uuid IS NULL OR l.site_id=$1)
       ORDER BY l.created_at DESC`,
      [actor.membership.siteId],
    ),
  );

  const requestedId = sp.listingId?.trim().toUpperCase();
  const activeListing =
    (requestedId
      ? listingsRes.rows.find(
          (l) =>
            l.id.toUpperCase() === requestedId ||
            formatShortId(l.id, 'LS') === requestedId ||
            formatShortId(l.id) === requestedId,
        )
      : undefined) ??
    listingsRes.rows[0] ??
    null;

  const requestsRes = activeListing
    ? await getOrSetCache(`queue:reqs:${activeListing.id}`, 10_000, () =>
        query<{
          id: string;
          seq: number;
          buyer_name: string;
          requested_kg: string;
          state: string;
          received_at: string;
          reason: string | null;
          version: number;
          allocation_id: string | null;
        }>(
          `SELECT r.id, r.seq, o.name AS buyer_name, r.requested_kg::text,
                  r.state, r.received_at, r.reason, r.version, a.id AS allocation_id
           FROM requests r
           JOIN organisations o ON o.id = r.buyer_id
           LEFT JOIN allocations a ON a.request_id = r.id
           WHERE r.listing_id = $1
           ORDER BY r.seq ASC`,
          [activeListing.id],
        ),
      )
    : { rows: [] };

  return (
    <AppShell
      actor={actor}
      title="Request queue"
      subtitle="Strict first-come, first-served queue. The lowest pending receipt must be decided before later requests."
    >
      <QueueClient
        key={activeListing?.id}
        choices={listingsRes.rows.map((l) => ({
          id: l.id,
          label: `${l.site_name} · ${l.start_day} – ${l.end_day} · ${formatShortId(l.id, 'LS')}`,
        }))}
        listing={
          activeListing
            ? {
                id: activeListing.id,
                siteName: activeListing.site_name,
                totalKg: Number(activeListing.total_kg),
                approvedKg: Number(activeListing.approved_kg),
                startDay: activeListing.start_day,
                endDay: activeListing.end_day,
                policyVersion: activeListing.policy_version,
              }
            : null
        }
        initialQueue={requestsRes.rows.map((r) => ({
          id: r.id,
          seq: r.seq,
          buyerName: r.buyer_name,
          requestedKg: Number(r.requested_kg),
          state: r.state as 'pending' | 'approved' | 'rejected',
          receivedAt: r.received_at,
          reason: r.reason,
          version: r.version,
          allocationId: r.allocation_id,
        }))}
      />
    </AppShell>
  );
}
