import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import {
  allocateHoldFromBuckets,
  DomainError,
  getSiteToday,
} from '@/domain/quota';
import { normalizePlate } from '@/domain/format';
import type { BucketInput } from '@/domain/types';

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(['gate_officer', 'supervisor']);
    const body = (await req.json()) as {
      tripId?: string;
      tokenOrRef?: string;
      gateId?: string;
      plate?: string;
      driverMatched?: boolean;
    };

    if (!body.tripId || !body.gateId || !body.plate) {
      throw new DomainError('MISSING_FIELDS', 'tripId, gateId, and plate are required.', 422);
    }
    if (body.driverMatched !== true) {
      throw new DomainError(
        'DRIVER_VERIFICATION_REQUIRED',
        'Physical driver identity must be confirmed before admission.',
        422,
      );
    }

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: 'POST /api/v1/gate/admit',
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx, commandId) => {
        // Lock trip -> allocation -> buckets in consistent order
        const tripRes = await tx.query<{
          id: string;
          allocation_id: string;
          site_id: string;
          planned_kg: string;
          state: string;
          normalised_plate: string;
          timezone: string;
        }>(
          `SELECT t.id, t.allocation_id, t.site_id, t.planned_kg::text, t.state, v.normalised_plate, s.timezone
           FROM trips t
           JOIN vehicles v ON v.id = t.vehicle_id
           JOIN sites s ON s.id = t.site_id
           WHERE t.id = $1 FOR UPDATE`,
          [body.tripId],
        );
        const trip = tripRes.rows[0];
        if (!trip) {
          throw new DomainError('NOT_FOUND', 'Trip not found.', 404);
        }
        if (actor.membership.siteId && actor.membership.siteId !== trip.site_id) {
          throw new DomainError('WRONG_SITE', 'Trip belongs to a different site.', 403);
        }
        if (trip.state !== 'pass_issued') {
          throw new DomainError('INVALID_TRIP_STATE', `Trip is in state ${trip.state}.`, 409);
        }
        if (normalizePlate(body.plate!) !== trip.normalised_plate) {
          throw new DomainError(
            'PLATE_MISMATCH',
            `Entered plate does not match assigned vehicle (${trip.normalised_plate}).`,
            409,
          );
        }

        // Verify pass
        const passRes = await tx.query<{
          id: string;
          short_ref: string;
          token_digest: string;
          expires_at: string;
          revoked_at: string | null;
          consumed_at: string | null;
        }>(
          `SELECT id, short_ref, token_digest, expires_at, revoked_at, consumed_at
           FROM passes
           WHERE trip_id = $1 AND revoked_at IS NULL AND consumed_at IS NULL
           FOR UPDATE`,
          [trip.id],
        );
        const pass = passRes.rows[0];
        if (!pass) {
          throw new DomainError('NO_ACTIVE_PASS', 'No active pass found for this trip.', 409);
        }
        if (body.tokenOrRef) {
          const digest = crypto.createHash('sha256').update(body.tokenOrRef.trim()).digest('hex');
          if (
            digest !== pass.token_digest &&
            body.tokenOrRef.trim().toUpperCase() !== pass.short_ref.toUpperCase()
          ) {
            throw new DomainError('PASS_MISMATCH', 'Pass reference does not match active pass.', 409);
          }
        }
        if (new Date(pass.expires_at).getTime() < Date.now()) {
          throw new DomainError('PASS_EXPIRED', 'Trip pass has expired.', 409);
        }

        // Lock allocation
        const allocRes = await tx.query<{ id: string; frozen: boolean }>(
          `SELECT id, frozen FROM allocations WHERE id = $1 FOR UPDATE`,
          [trip.allocation_id],
        );
        const alloc = allocRes.rows[0]!;
        const asOfDay = getSiteToday(new Date(), trip.timezone || 'Asia/Kolkata');

        const openMidnightRes = await tx.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM visits v
           JOIN trips t ON t.id = v.trip_id
           WHERE t.allocation_id = $1 AND v.posted_at IS NULL AND v.admitted_site_day < $2::date`,
          [alloc.id, asOfDay],
        );
        if (alloc.frozen || (openMidnightRes.rows[0]?.cnt ?? 0) > 0) {
          throw new DomainError(
            'ALLOCATION_FROZEN',
            'Allocation frozen due to unresolved midnight visit. Escalate to supervisor.',
            409,
          );
        }

        // Lock buckets in ascending service_day order
        const bucketRes = await tx.query<{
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
           ORDER BY service_day ASC
           FOR UPDATE`,
          [alloc.id],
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

        const plannedKg = Number(trip.planned_kg);
        const holds = allocateHoldFromBuckets(buckets, plannedKg, asOfDay);

        // Consume pass & update trip
        await tx.query(`UPDATE passes SET consumed_at = now() WHERE id = $1`, [pass.id]);
        await tx.query(`UPDATE trips SET state = 'admitted' WHERE id = $1`, [trip.id]);

        const visitRes = await tx.query<{ id: string }>(
          `INSERT INTO visits (trip_id, site_id, gate_id, officer_id, admitted_site_day, reserved_kg)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id`,
          [trip.id, trip.site_id, body.gateId!.trim(), actor.userId, asOfDay, plannedKg],
        );
        const visitId = visitRes.rows[0]!.id;

        for (const h of holds) {
          await tx.query(
            `UPDATE buckets SET held_kg = held_kg + $2 WHERE id = $1`,
            [h.bucketId, h.holdKg],
          );
          await tx.query(
            `INSERT INTO visit_holds (visit_id, bucket_id, held_kg) VALUES ($1, $2, $3)`,
            [visitId, h.bucketId, h.holdKg],
          );
          await tx.query(
            `INSERT INTO ledger (bucket_id, visit_id, kind, kg, command_id, note)
             VALUES ($1, $2, 'hold', $3, $4, 'Gate admission hold')`,
            [h.bucketId, visitId, h.holdKg, commandId],
          );
        }

        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'gate.admit', 'visit', $3, $4::jsonb)`,
          [
            actor.userId,
            actor.membership.orgId,
            visitId,
            JSON.stringify({ tripId: trip.id, gateId: body.gateId, heldKg: plannedKg }),
          ],
        );

        return {
          status: 201,
          payload: {
            visitId,
            tripId: trip.id,
            heldKg: plannedKg,
            admittedSiteDay: asOfDay,
          },
        };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
