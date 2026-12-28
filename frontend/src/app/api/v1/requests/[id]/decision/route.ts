import { NextRequest } from 'next/server';
import { requirePermission } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { computeBucketReleases, DomainError } from '@/domain/quota';
import type { PolicyVersion } from '@/domain/types';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requirePermission('queue.decide');
    const { id: requestId } = await context.params;
    const body = (await req.json()) as {
      action?: 'approve' | 'reject';
      reason?: string;
      version?: number;
    };

    if (body.action !== 'approve' && body.action !== 'reject') {
      throw new DomainError('INVALID_ACTION', 'action must be approve or reject.', 422);
    }
    if (body.action === 'reject' && (!body.reason || body.reason.trim().length < 3)) {
      throw new DomainError('REASON_REQUIRED', 'A rejection reason (min 3 chars) is required.', 422);
    }

    const result = await runIdempotentCommand<{
      id: string;
      state: string;
      allocationId: string | null;
    }>({
      actorId: actor.userId,
      route: `POST /api/v1/requests/${requestId}/decision`,
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx, commandId) => {
        const reqRes = await tx.query<{
          id: string;
          listing_id: string;
          buyer_id: string;
          seq: number;
          requested_kg: string;
          state: string;
          version: number;
        }>(
          `SELECT id, listing_id, buyer_id, seq, requested_kg::text, state, version
           FROM requests WHERE id = $1 FOR UPDATE`,
          [requestId],
        );
        const target = reqRes.rows[0];
        if (!target) {
          throw new DomainError('NOT_FOUND', 'Request not found.', 404);
        }

        // Lock listing first (consistent lock order: listing -> request -> allocation -> buckets)
        const listingRes = await tx.query<{
          id: string;
          site_id: string;
          start_day: string;
          end_day: string;
          total_kg: string;
          approved_kg: string;
          status: string;
          policy_version: PolicyVersion;
        }>(
          `SELECT id, site_id, start_day::text, end_day::text, total_kg::text, approved_kg::text, status, policy_version
           FROM listings WHERE id = $1 FOR UPDATE`,
          [target.listing_id],
        );
        const listing = listingRes.rows[0]!;
        if (actor.membership.siteId && actor.membership.siteId !== listing.site_id) {
          throw new DomainError('NOT_FOUND', 'Request outside site scope.', 404);
        }
        if (target.state !== 'pending') {
          throw new DomainError('ALREADY_DECIDED', `Request is already ${target.state}.`, 409);
        }
        if (typeof body.version === 'number' && body.version !== target.version) {
          throw new DomainError('STALE_VERSION', 'Request version is stale.', 409);
        }

        // Enforce FCFS: must be the lowest pending seq in this listing
        const headRes = await tx.query<{ min_seq: number | null }>(
          `SELECT MIN(seq) AS min_seq FROM requests WHERE listing_id = $1 AND state = 'pending'`,
          [listing.id],
        );
        const minSeq = headRes.rows[0]?.min_seq;
        if (minSeq !== null && minSeq !== undefined && target.seq !== minSeq) {
          throw new DomainError(
            'QUEUE_ORDER_VIOLATION',
            `Must decide lowest pending receipt (#${minSeq}) before #${target.seq}.`,
            409,
            { headSeq: minSeq, targetSeq: target.seq },
          );
        }

        const requestedKg = Number(target.requested_kg);
        const totalKg = Number(listing.total_kg);
        const approvedKg = Number(listing.approved_kg);
        const remainingKg = totalKg - approvedKg;

        if (body.action === 'reject') {
          await tx.query(
            `UPDATE requests
             SET state = 'rejected', reviewer_id = $2, reviewed_at = now(), reason = $3, version = version + 1
             WHERE id = $1`,
            [requestId, actor.userId, body.reason!.trim()],
          );
          await tx.query(
            `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
             VALUES ($1, $2, 'request.reject', 'request', $3, $4::jsonb)`,
            [actor.userId, actor.membership.orgId, requestId, JSON.stringify({ reason: body.reason })],
          );
          return {
            status: 200,
            payload: { id: requestId, state: 'rejected', allocationId: null },
          };
        }

        // Approve: check remaining supply
        if (requestedKg > remainingKg) {
          const shortfallKg = requestedKg - remainingKg;
          throw new DomainError(
            'INSUFFICIENT_SUPPLY',
            `Only ${(remainingKg / 1000).toLocaleString('en-IN')} t remaining; shortfall of ${(shortfallKg / 1000).toLocaleString('en-IN')} t.`,
            409,
            { remainingKg, requestedKg, shortfallKg },
          );
        }

        await tx.query(
          `UPDATE listings SET approved_kg = approved_kg + $2 WHERE id = $1`,
          [listing.id, requestedKg],
        );

        await tx.query(
          `UPDATE requests
           SET state = 'approved', reviewer_id = $2, reviewed_at = now(), reason = $3, version = version + 1
           WHERE id = $1`,
          [requestId, actor.userId, body.reason?.trim() || 'Approved in FCFS queue order'],
        );

        const allocRes = await tx.query<{ id: string }>(
          `INSERT INTO allocations (
             request_id, listing_id, site_id, buyer_id, approved_kg,
             start_day, end_day, policy_version
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id`,
          [
            requestId,
            listing.id,
            listing.site_id,
            target.buyer_id,
            requestedKg,
            listing.start_day,
            listing.end_day,
            listing.policy_version,
          ],
        );
        const allocationId = allocRes.rows[0]!.id;

        const bucketDefs = computeBucketReleases(
          requestedKg,
          listing.start_day,
          listing.end_day,
          listing.policy_version,
        );

        if (bucketDefs.length > 0) {
          const serviceDays = bucketDefs.map((b) => b.serviceDay);
          const expiresOns = bucketDefs.map((b) => b.expiresOn);
          const releasedKgs = bucketDefs.map((b) => b.releasedKg);

          // Single batched INSERT for all buckets + single batched INSERT for all ledger entries
          const bRes = await tx.query<{ id: string; released_kg: string }>(
            `INSERT INTO buckets (allocation_id, service_day, expires_on, released_kg)
             SELECT $1, d, e, k
             FROM unnest($2::date[], $3::date[], $4::bigint[]) AS t(d, e, k)
             RETURNING id, released_kg::text`,
            [allocationId, serviceDays, expiresOns, releasedKgs],
          );

          await tx.query(
            `INSERT INTO ledger (bucket_id, kind, kg, command_id, note)
             SELECT bid, 'release', kg, $3, 'Allocation approved'
             FROM unnest($1::uuid[], $2::bigint[]) AS t(bid, kg)`,
            [
              bRes.rows.map((r) => r.id),
              bRes.rows.map((r) => Number(r.released_kg)),
              commandId,
            ],
          );
        }

        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'request.approve', 'allocation', $3, $4::jsonb)`,
          [
            actor.userId,
            actor.membership.orgId,
            allocationId,
            JSON.stringify({ requestId, approvedKg: requestedKg, policyVersion: listing.policy_version }),
          ],
        );

        return {
          status: 200,
          payload: { id: requestId, state: 'approved', allocationId },
        };
      },
    });

    invalidateCachePrefix('supply:');
    invalidateCachePrefix('listings:');
    invalidateCachePrefix('allocations:');
    invalidateCachePrefix('workspace:');
    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
