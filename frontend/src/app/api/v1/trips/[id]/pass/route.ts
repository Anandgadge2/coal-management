import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireSessionActor(['dispatcher']);
    const { id: tripId } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { expiry?: string };

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: `POST /api/v1/trips/${tripId}/pass`,
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const tripRes = await tx.query<{
          id: string;
          state: string;
          carrier_id: string;
        }>(
          `SELECT t.id, t.state, n.carrier_id
           FROM trips t
           JOIN nominations n ON n.id = t.nomination_id
           WHERE t.id = $1 FOR UPDATE`,
          [tripId],
        );
        const trip = tripRes.rows[0];
        if (!trip || trip.carrier_id !== actor.membership.orgId) {
          throw new DomainError('NOT_FOUND', 'Trip not found in your fleet.', 404);
        }
        if (trip.state !== 'assigned' && trip.state !== 'pass_issued') {
          throw new DomainError('INVALID_TRIP_STATE', `Cannot issue pass for trip in state ${trip.state}.`, 409);
        }

        // Revoke any existing active pass so replacement invalidates the old pass atomically
        await tx.query(
          `UPDATE passes
           SET revoked_at = now(), revoke_reason = 'Superseded by new pass'
           WHERE trip_id = $1 AND revoked_at IS NULL AND consumed_at IS NULL`,
          [tripId],
        );

        const rawToken = `CF-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
        const shortRef = `CF-${crypto.randomBytes(2).toString('hex').toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
        const tokenDigest = crypto.createHash('sha256').update(rawToken).digest('hex');
        const expiresAt = body.expiry
          ? new Date(body.expiry).toISOString()
          : new Date(Date.now() + 24 * 3600_000).toISOString();

        const passRes = await tx.query<{ id: string }>(
          `INSERT INTO passes (trip_id, short_ref, token_digest, expires_at)
           VALUES ($1, $2, $3, $4)
           RETURNING id`,
          [tripId, shortRef, tokenDigest, expiresAt],
        );

        await tx.query(`UPDATE trips SET state = 'pass_issued' WHERE id = $1`, [tripId]);
        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'pass.issue', 'pass', $3, $4::jsonb)`,
          [actor.userId, actor.membership.orgId, passRes.rows[0]!.id, JSON.stringify({ tripId, shortRef })],
        );

        return {
          status: 201,
          payload: {
            passId: passRes.rows[0]!.id,
            tripId,
            shortRef,
            qrPayload: rawToken,
            expiresAt,
          },
        };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
