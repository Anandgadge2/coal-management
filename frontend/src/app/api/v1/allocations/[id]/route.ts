import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError, getSiteToday, summarizeAllocation } from '@/domain/quota';
import type { BucketInput, PolicyVersion } from '@/domain/types';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireSessionActor();
    const { id } = await context.params;

    const allocRes = await query<{
      id: string;
      request_id: string;
      listing_id: string;
      site_id: string;
      site_name: string;
      timezone: string;
      buyer_id: string;
      buyer_name: string;
      approved_kg: string;
      start_day: string;
      end_day: string;
      policy_version: PolicyVersion;
      frozen: boolean;
      freeze_reason: string | null;
    }>(
      `SELECT
         a.id, a.request_id, a.listing_id, a.site_id, s.name AS site_name, s.timezone,
         a.buyer_id, o.name AS buyer_name, a.approved_kg::text,
         a.start_day::text, a.end_day::text, a.policy_version, a.frozen, a.freeze_reason
       FROM allocations a
       JOIN sites s ON s.id = a.site_id
       JOIN organisations o ON o.id = a.buyer_id
       WHERE a.id = $1`,
      [id],
    );
    const alloc = allocRes.rows[0];
    if (!alloc) {
      throw new DomainError('NOT_FOUND', 'Allocation not found.', 404);
    }

    // Scope check: buyer sees own; supplier/supervisor/admin see own site; dispatcher sees if nominated
    const role = actor.membership.role;
    if (role === 'buyer' && actor.membership.orgId !== alloc.buyer_id) {
      throw new DomainError('NOT_FOUND', 'Allocation not found.', 404);
    }
    if (
      (role === 'supplier_officer' || role === 'supervisor' || role === 'administrator') &&
      actor.membership.siteId &&
      actor.membership.siteId !== alloc.site_id
    ) {
      throw new DomainError('NOT_FOUND', 'Allocation not found.', 404);
    }
    if (role === 'dispatcher') {
      const nomCheck = await query(
        `SELECT 1 FROM nominations WHERE allocation_id = $1 AND carrier_id = $2 AND active = true LIMIT 1`,
        [id, actor.membership.orgId],
      );
      if (!nomCheck.rows[0]) {
        throw new DomainError('NOT_FOUND', 'Allocation not nominated to your fleet.', 404);
      }
    }

    const bucketRes = await query<{
      id: string;
      service_day: string;
      expires_on: string;
      released_kg: string;
      held_kg: string;
      lifted_kg: string;
      expired_kg: string;
    }>(
      `SELECT id, service_day::text, expires_on::text, released_kg::text, held_kg::text, lifted_kg::text, expired_kg::text
       FROM buckets
       WHERE allocation_id = $1
       ORDER BY service_day ASC`,
      [id],
    );

    const buckets: BucketInput[] = bucketRes.rows.map((b) => ({
      id: b.id,
      serviceDay: b.service_day,
      expiresOn: b.expires_on,
      releasedKg: Number(b.released_kg),
      heldKg: Number(b.held_kg),
      liftedKg: Number(b.lifted_kg),
      expiredKg: Number(b.expired_kg),
    }));

    const asOfDay = getSiteToday(new Date(), alloc.timezone || 'Asia/Kolkata');

    // Check open midnight visit (admitted on an earlier site day and not yet posted)
    const openMidnightRes = await query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt
       FROM visits v
       JOIN trips t ON t.id = v.trip_id
       WHERE t.allocation_id = $1 AND v.posted_at IS NULL AND v.admitted_site_day < $2::date`,
      [id, asOfDay],
    );
    const hasOpenMidnight = (openMidnightRes.rows[0]?.cnt ?? 0) > 0 || alloc.frozen;

    const summary = summarizeAllocation(buckets, asOfDay, hasOpenMidnight);

    const nomsRes = await query<{
      id: string;
      carrier_id: string;
      carrier_name: string;
      valid_from: string;
      valid_to: string;
      active: boolean;
    }>(
      `SELECT n.id, n.carrier_id, o.name AS carrier_name, n.valid_from::text, n.valid_to::text, n.active
       FROM nominations n
       JOIN organisations o ON o.id = n.carrier_id
       WHERE n.allocation_id = $1
       ORDER BY n.created_at DESC`,
      [id],
    );

    return jsonOk({
      id: alloc.id,
      siteId: alloc.site_id,
      siteName: alloc.site_name,
      buyerId: alloc.buyer_id,
      buyerName: alloc.buyer_name,
      startDay: alloc.start_day,
      endDay: alloc.end_day,
      policyVersion: alloc.policy_version,
      freezeReason: alloc.freeze_reason,
      ...summary,
      asOf: new Date().toISOString(),
      buckets,
      nominations: nomsRes.rows.map((n) => ({
        id: n.id,
        carrierId: n.carrier_id,
        carrierName: n.carrier_name,
        validFrom: n.valid_from,
        validTo: n.valid_to,
        active: n.active,
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}
