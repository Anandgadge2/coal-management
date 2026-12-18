import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError, settleWeightAgainstHolds } from '@/domain/quota';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireSessionActor(['weigh_operator', 'supervisor']);
    const { id: visitId } = await context.params;
    const body = (await req.json()) as {
      slipRef?: string;
      netKg?: number;
    };

    const slipRef = body.slipRef?.trim();
    const netKg = Number(body.netKg);
    if (!slipRef || slipRef.length < 2) {
      throw new DomainError('INVALID_SLIP', 'slipRef is required.', 422);
    }
    if (!Number.isSafeInteger(netKg) || netKg <= 0) {
      throw new DomainError('INVALID_WEIGHT', 'netKg must be a positive integer.', 422);
    }

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: `POST /api/v1/visits/${visitId}/weight`,
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx, commandId) => {
        const visitRes = await tx.query<{
          id: string;
          trip_id: string;
          site_id: string;
          posted_at: string | null;
          allocation_id: string;
        }>(
          `SELECT v.id, v.trip_id, v.site_id, v.posted_at, t.allocation_id
           FROM visits v
           JOIN trips t ON t.id = v.trip_id
           WHERE v.id = $1 FOR UPDATE`,
          [visitId],
        );
        const visit = visitRes.rows[0];
        if (!visit) {
          throw new DomainError('NOT_FOUND', 'Visit not found.', 404);
        }
        if (actor.membership.siteId && actor.membership.siteId !== visit.site_id) {
          throw new DomainError('NOT_FOUND', 'Visit outside site scope.', 404);
        }
        if (visit.posted_at) {
          throw new DomainError('ALREADY_POSTED', 'Weight already posted for this visit.', 409);
        }

        const dupSlip = await tx.query<{ id: string }>(
          `SELECT id FROM visits WHERE site_id = $1 AND slip_ref = $2 LIMIT 1`,
          [visit.site_id, slipRef],
        );
        if (dupSlip.rows[0]) {
          throw new DomainError('DUPLICATE_SLIP', `Slip ${slipRef} has already been used at this site.`, 409);
        }

        // Lock allocation & visit_holds
        await tx.query(`SELECT id FROM allocations WHERE id = $1 FOR UPDATE`, [visit.allocation_id]);

        const holdsRes = await tx.query<{ id: string; bucket_id: string; held_kg: string }>(
          `SELECT id, bucket_id, held_kg::text FROM visit_holds WHERE visit_id = $1 ORDER BY id ASC FOR UPDATE`,
          [visitId],
        );
        const holds = holdsRes.rows.map((h) => ({
          id: h.id,
          bucketId: h.bucket_id,
          heldKg: Number(h.held_kg),
        }));

        const settlement = settleWeightAgainstHolds(
          holds.map((h) => ({ bucketId: h.bucketId, heldKg: h.heldKg })),
          netKg,
        );

        if (settlement.status === 'excess_exception') {
          await tx.query(
            `UPDATE visits SET exception_reason = $2 WHERE id = $1`,
            [
              visitId,
              `Excess net weight ${netKg} kg exceeds reserved ${settlement.reservedKg} kg (slip ${slipRef}).`,
            ],
          );
          await tx.query(
            `UPDATE trips SET state = 'exception' WHERE id = $1`,
            [visit.trip_id],
          );
          await tx.query(
            `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
             VALUES ($1, $2, 'visit.excess_exception', 'visit', $3, $4::jsonb)`,
            [
              actor.userId,
              actor.membership.orgId,
              visitId,
              JSON.stringify({ slipRef, netKg, reservedKg: settlement.reservedKg }),
            ],
          );
          throw new DomainError(
            'EXCESS_WEIGHT_EXCEPTION',
            `Net weight (${(netKg / 1000).toFixed(3)} t) exceeds reserved (${(settlement.reservedKg / 1000).toFixed(3)} t). Flagged for supervisor review; no automatic deduction.`,
            409,
            {
              reservedKg: settlement.reservedKg,
              netKg,
              excessKg: settlement.excessKg,
            },
          );
        }

        // Lock affected buckets in ascending order
        const bucketIds = settlement.bucketUpdates.map((u) => u.bucketId);
        await tx.query(
          `SELECT id FROM buckets WHERE id = ANY($1::uuid[]) ORDER BY service_day ASC FOR UPDATE`,
          [bucketIds],
        );

        for (const u of settlement.bucketUpdates) {
          await tx.query(
            `UPDATE buckets
             SET held_kg = held_kg - $2 - $3,
                 lifted_kg = lifted_kg + $2
             WHERE id = $1`,
            [u.bucketId, u.liftKg, u.releaseHoldKg],
          );
          await tx.query(
            `UPDATE visit_holds
             SET settled_kg = $3, released_kg = $4
             WHERE visit_id = $1 AND bucket_id = $2`,
            [visitId, u.bucketId, u.liftKg, u.releaseHoldKg],
          );
          if (u.liftKg > 0) {
            await tx.query(
              `INSERT INTO ledger (bucket_id, visit_id, kind, kg, command_id, note)
               VALUES ($1, $2, 'lift', $3, $4, $5)`,
              [u.bucketId, visitId, u.liftKg, commandId, `Weighbridge slip ${slipRef}`],
            );
          }
          if (u.releaseHoldKg > 0) {
            await tx.query(
              `INSERT INTO ledger (bucket_id, visit_id, kind, kg, command_id, note)
               VALUES ($1, $2, 'release_hold', $3, $4, $5)`,
              [u.bucketId, visitId, u.releaseHoldKg, commandId, `Unused hold returned (${slipRef})`],
            );
          }
        }

        await tx.query(
          `UPDATE visits
           SET slip_ref = $2, net_kg = $3, posted_at = now(), weigh_operator_id = $4
           WHERE id = $1`,
          [visitId, slipRef, netKg, actor.userId],
        );
        await tx.query(`UPDATE trips SET state = 'completed' WHERE id = $1`, [visit.trip_id]);

        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'visit.post_weight', 'visit', $3, $4::jsonb)`,
          [
            actor.userId,
            actor.membership.orgId,
            visitId,
            JSON.stringify({
              slipRef,
              liftedKg: settlement.liftedKg,
              releasedHoldKg: settlement.releasedHoldKg,
            }),
          ],
        );

        return {
          status: 200,
          payload: {
            visitId,
            slipRef,
            liftedKg: settlement.liftedKg,
            releasedHoldKg: settlement.releasedHoldKg,
          },
        };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
