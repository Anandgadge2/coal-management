import { redirect } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { OffersClient } from './OffersClient';

export const dynamic = 'force-dynamic';

export default async function OffersPage() {
  const actor = await requireSessionActor(['buyer']).catch(() => null);
  if (!actor) redirect('/login');

  const listingsRes = await query<{
    id: string;
    site_name: string;
    grade: string;
    close_at: string;
    start_day: string;
    end_day: string;
    total_kg: string;
    approved_kg: string;
    policy_version: string;
  }>(
    `SELECT l.id, s.name AS site_name, l.grade, l.close_at,
            l.start_day::text, l.end_day::text, l.total_kg::text, l.approved_kg::text, l.policy_version
     FROM listings l
     JOIN sites s ON s.id = l.site_id
     WHERE l.status = 'published'
     ORDER BY l.created_at DESC`,
  );

  const isAdmin = actor.membership.role === 'administrator';
  const myReqRes = await query<{
    id: string;
    listing_id: string;
    site_name: string;
    seq: number;
    requested_kg: string;
    state: string;
    received_at: string;
    reason: string | null;
    allocation_id: string | null;
  }>(
    `SELECT r.id, r.listing_id, s.name AS site_name, r.seq, r.requested_kg::text,
            r.state, r.received_at, r.reason, a.id AS allocation_id
     FROM requests r
     JOIN listings l ON l.id = r.listing_id
     JOIN sites s ON s.id = l.site_id
     LEFT JOIN allocations a ON a.request_id = r.id
     ${isAdmin ? '' : 'WHERE r.buyer_id = $1'}
     ORDER BY r.received_at DESC`,
    isAdmin ? [] : [actor.membership.orgId],
  );

  return (
    <AppShell
      actor={actor}
      title="Coal offers & requests"
      subtitle="Submit a request to receive a numbered queue receipt. Pending tonnes are not guaranteed stock until approved."
    >
      <OffersClient
        listings={listingsRes.rows.map((l) => ({
          id: l.id,
          siteName: l.site_name,
          grade: l.grade,
          closeAt: l.close_at,
          startDay: l.start_day,
          endDay: l.end_day,
          availableKg: Number(l.total_kg) - Number(l.approved_kg),
          policyVersion: l.policy_version,
        }))}
        initialRequests={myReqRes.rows.map((r) => ({
          id: r.id,
          listingId: r.listing_id,
          siteName: r.site_name,
          seq: r.seq,
          requestedKg: Number(r.requested_kg),
          state: r.state as 'pending' | 'approved' | 'rejected',
          receivedAt: r.received_at,
          reason: r.reason,
          allocationId: r.allocation_id,
        }))}
      />
    </AppShell>
  );
}
