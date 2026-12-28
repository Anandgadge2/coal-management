import { NextRequest } from 'next/server';
import { requirePermission } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requirePermission('supply.manage');
    const { id } = await context.params;
    const body = (await req.json()) as { version?: number };

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: `POST /api/v1/listings/${id}/publish`,
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const res = await tx.query<{
          id: string;
          site_id: string;
          status: string;
          version: number;
        }>(
          `SELECT id, site_id, status, version FROM listings WHERE id = $1 FOR UPDATE`,
          [id],
        );
        const listing = res.rows[0];
        if (!listing) {
          throw new DomainError('NOT_FOUND', 'Listing not found.', 404);
        }
        if (actor.membership.siteId && actor.membership.siteId !== listing.site_id) {
          throw new DomainError('NOT_FOUND', 'Listing outside site scope.', 404);
        }
        if (listing.status !== 'draft') {
          throw new DomainError('INVALID_STATE', `Listing is already ${listing.status}.`, 409);
        }
        if (typeof body.version === 'number' && body.version !== listing.version) {
          throw new DomainError('STALE_VERSION', 'Listing was modified concurrently.', 409);
        }

        await tx.query(
          `UPDATE listings SET status = 'published', version = version + 1 WHERE id = $1`,
          [id],
        );
        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'listing.publish', 'listing', $3, $4::jsonb)`,
          [actor.userId, actor.membership.orgId, id, JSON.stringify({ version: listing.version + 1 })],
        );

        return {
          status: 200,
          payload: { id, status: 'published', version: listing.version + 1 },
        };
      },
    });

    invalidateCachePrefix('supply:');
    invalidateCachePrefix('listings:');
    invalidateCachePrefix('workspace:');
    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
