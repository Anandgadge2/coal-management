import { NextRequest } from 'next/server';
import { requirePermission } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requirePermission('offers.view');
    const { id: listingId } = await context.params;
    const body = (await req.json()) as { requestedKg?: number };
    const requestedKg = Number(body.requestedKg);

    if (!Number.isSafeInteger(requestedKg) || requestedKg <= 0) {
      throw new DomainError('INVALID_QUANTITY', 'requestedKg must be a positive integer.', 422);
    }

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: `POST /api/v1/listings/${listingId}/requests`,
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const listingRes = await tx.query<{
          id: string;
          status: string;
          open_at: string;
          close_at: string;
          next_seq: number;
        }>(
          `SELECT id, status, open_at, close_at, next_seq FROM listings WHERE id = $1 FOR UPDATE`,
          [listingId],
        );
        const listing = listingRes.rows[0];
        if (!listing) {
          throw new DomainError('NOT_FOUND', 'Listing not found.', 404);
        }
        if (listing.status !== 'published') {
          throw new DomainError('LISTING_NOT_OPEN', 'Listing is not open for requests.', 409);
        }
        const now = Date.now();
        if (now < new Date(listing.open_at).getTime() || now > new Date(listing.close_at).getTime()) {
          throw new DomainError('WINDOW_CLOSED', 'Listing request window is closed.', 409);
        }

        const seq = listing.next_seq;
        await tx.query(
          `UPDATE listings SET next_seq = next_seq + 1 WHERE id = $1`,
          [listingId],
        );

        const reqRes = await tx.query<{ id: string; received_at: string }>(
          `INSERT INTO requests (listing_id, buyer_id, submitted_by, seq, requested_kg, state)
           VALUES ($1, $2, $3, $4, $5, 'pending')
           RETURNING id, received_at`,
          [listingId, actor.membership.orgId, actor.userId, seq, requestedKg],
        );
        const row = reqRes.rows[0]!;

        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'request.submit', 'request', $3, $4::jsonb)`,
          [
            actor.userId,
            actor.membership.orgId,
            row.id,
            JSON.stringify({ listingId, seq, requestedKg }),
          ],
        );

        return {
          status: 201,
          payload: {
            id: row.id,
            listingId,
            seq,
            requestedKg,
            state: 'pending',
            receivedAt: row.received_at,
          },
        };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
