import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireSessionActor(['supplier_officer', 'supervisor', 'administrator']);
    const { id: listingId } = await context.params;
    const { searchParams } = new URL(req.url);
    const cursorSeq = Number(searchParams.get('cursor') ?? 0);

    const listingCheck = await query<{ id: string; site_id: string; total_kg: string; approved_kg: string }>(
      `SELECT id, site_id, total_kg::text, approved_kg::text FROM listings WHERE id = $1`,
      [listingId],
    );
    const listing = listingCheck.rows[0];
    if (!listing) {
      throw new DomainError('NOT_FOUND', 'Listing not found.', 404);
    }
    if (actor.membership.siteId && actor.membership.siteId !== listing.site_id) {
      throw new DomainError('NOT_FOUND', 'Listing outside site scope.', 404);
    }

    const res = await query<{
      id: string;
      seq: number;
      buyer_id: string;
      buyer_name: string;
      requested_kg: string;
      state: string;
      received_at: string;
      reviewed_at: string | null;
      reason: string | null;
      version: number;
      allocation_id: string | null;
    }>(
      `SELECT
         r.id, r.seq, r.buyer_id, o.name AS buyer_name, r.requested_kg::text,
         r.state, r.received_at, r.reviewed_at, r.reason, r.version,
         a.id AS allocation_id
       FROM requests r
       JOIN organisations o ON o.id = r.buyer_id
       LEFT JOIN allocations a ON a.request_id = r.id
       WHERE r.listing_id = $1 AND r.seq > $2
       ORDER BY r.seq ASC
       LIMIT 50`,
      [listingId, cursorSeq],
    );

    const items = res.rows.map((r) => ({
      id: r.id,
      seq: r.seq,
      buyerId: r.buyer_id,
      buyerName: r.buyer_name,
      requestedKg: Number(r.requested_kg),
      state: r.state,
      receivedAt: r.received_at,
      reviewedAt: r.reviewed_at,
      reason: r.reason,
      version: r.version,
      allocationId: r.allocation_id,
    }));

    const nextCursor = items.length === 50 ? String(items[items.length - 1]?.seq ?? '') : null;
    return jsonOk({
      listingId,
      totalKg: Number(listing.total_kg),
      approvedKg: Number(listing.approved_kg),
      availableKg: Number(listing.total_kg) - Number(listing.approved_kg),
      items,
      nextCursor,
    });
  } catch (err) {
    return jsonError(err);
  }
}
