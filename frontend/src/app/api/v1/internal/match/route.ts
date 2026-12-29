import crypto from 'node:crypto';
import { requireAnyPermission } from '@/server/auth';
import { withTransaction } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { computeAdjustedDeadline } from '@/domain/fifo';
import { getSiteToday, summarizeAllocation } from '@/domain/quota';
import type { BucketInput } from '@/domain/types';

/**
 * FIFO matching engine (A17, A18, A19):
 * 1. Locks waiting queue entries in strict sequence order.
 * 2. Matches each truck's ranked preferences (1..3) to oldest open booking.
 * 3. Atomically ensures carrier nomination, creates trip row, generates QR pass
 *    (short_ref + SHA-256 token_digest), links assignment.trip_id, and notifies driver.
 * 4. Logs skip reasons for unmatched earlier trucks without changing their FIFO position.
 */
export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['queue.decide', 'roles.manage']);
    const body = await readJsonBody<{ poolId?: string }>(req).catch(() => ({ poolId: undefined }));

    const result = await withTransaction(async (tx) => {
      const entriesRes = await tx.query<{
        id: string;
        pool_id: string;
        vehicle_id: string;
        carrier_id: string;
        driver_id: string;
        driver_user_id: string | null;
        plate_no: string;
        capacity_kg: string;
        seq: string;
      }>(
        `SELECT qe.id, qe.pool_id, qe.vehicle_id, v.carrier_id,
                qe.driver_id, d.user_id AS driver_user_id, v.plate AS plate_no,
                v.capacity_kg::text, qe.seq::text
         FROM queue_entries qe
         JOIN vehicles v ON v.id = qe.vehicle_id
         JOIN drivers d ON d.id = qe.driver_id
         WHERE qe.status = 'waiting'
           ${body.poolId ? `AND qe.pool_id = $1` : ''}
         ORDER BY qe.pool_id, qe.seq ASC
         FOR UPDATE OF qe SKIP LOCKED`,
        body.poolId ? [body.poolId] : [],
      );

      let matchedCount = 0;
      let skippedCount = 0;
      let quotaBlockedCount = 0;
      const quotaWarnings: string[] = [];
      const createdTrips: Array<{ assignmentId: string; tripId: string; shortRef: string }> = [];
      // Track in-batch quota reserved per allocation so two trucks in one run can't over-allocate
      const batchReservedByAlloc = new Map<string, bigint>();

      for (const entry of entriesRes.rows) {
        const prefsRes = await tx.query<{ destination_id: string; rank: number }>(
          `SELECT destination_id, rank FROM queue_preferences WHERE entry_id = $1 ORDER BY rank ASC`,
          [entry.id],
        );

        let matched = false;
        let sawQuotaShortfall = false;
        let sawFrozenAllocation = false;
        for (const pref of prefsRes.rows) {
          const bkRes = await tx.query<{
            id: string;
            reference: string;
            allocation_id: string;
            site_id: string;
            timezone: string;
            frozen: boolean;
            from_day: string;
            to_day: string;
            requested_kg: string;
            assigned_kg: string;
          }>(
            `SELECT tb.id, tb.reference, tb.allocation_id, al.site_id,
                    s.timezone, al.frozen,
                    tb.from_day::text, tb.to_day::text, tb.requested_kg::text,
                    COALESCE(SUM(a.planned_kg) FILTER (WHERE a.state IN ('active', 'arrived', 'admitted')), 0)::text AS assigned_kg
             FROM transport_bookings tb
             JOIN allocations al ON al.id = tb.allocation_id
             JOIN sites s ON s.id = al.site_id
             LEFT JOIN assignments a ON a.booking_id = tb.id
             WHERE tb.status = 'open'
               AND tb.destination_id = $1
               AND (tb.point_pool_id IS NULL OR tb.point_pool_id = $2)
             GROUP BY tb.id, al.site_id, s.timezone, al.frozen
             HAVING tb.requested_kg > COALESCE(SUM(a.planned_kg) FILTER (WHERE a.state IN ('active', 'arrived', 'admitted')), 0)
             ORDER BY tb.opened_at ASC NULLS LAST, tb.id ASC
             LIMIT 1`,
            [pref.destination_id, entry.pool_id],
          );

          const booking = bkRes.rows[0];
          if (!booking) continue;

          if (booking.frozen) {
            sawFrozenAllocation = true;
            quotaWarnings.push(`Booking ${booking.reference}: allocation is frozen.`);
            continue;
          }

          const remainingKg = BigInt(booking.requested_kg) - BigInt(booking.assigned_kg);
          const capKg = BigInt(entry.capacity_kg);
          const plannedKg = remainingKg < capKg ? remainingKg : capKg;
          const now = new Date();
          const deadline = computeAdjustedDeadline(now, []);
          const serviceDay = now.toISOString().slice(0, 10);

          // Pre-dispatch Daily Quota Bucket Guard (matches /api/v1/gate/verify logic)
          const bucketRes = await tx.query<{
            id: string;
            service_day: string;
            expires_on: string;
            released_kg: string;
            held_kg: string;
            lifted_kg: string;
            expired_kg: string;
          }>(
            `SELECT id, service_day::text, expires_on::text, released_kg::text,
                    held_kg::text, lifted_kg::text, expired_kg::text
             FROM buckets
             WHERE allocation_id = $1
             ORDER BY service_day ASC`,
            [booking.allocation_id],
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

          const asOfDay = getSiteToday(now, booking.timezone || 'Asia/Kolkata');
          const summary = summarizeAllocation(buckets, asOfDay);

          // Subtract already-issued trips for this allocation that are not yet admitted/held at gate
          const pendingTripsRes = await tx.query<{ pending_kg: string }>(
            `SELECT COALESCE(SUM(planned_kg), 0)::text AS pending_kg
             FROM trips
             WHERE allocation_id = $1
               AND state IN ('assigned', 'pass_issued')`,
            [booking.allocation_id],
          );
          const pendingTripsKg = BigInt(pendingTripsRes.rows[0]?.pending_kg ?? '0');
          const batchReservedKg = batchReservedByAlloc.get(booking.allocation_id) ?? 0n;
          const availableTodayKg =
            BigInt(summary.freeKg) - pendingTripsKg - batchReservedKg;

          if (availableTodayKg < plannedKg) {
            sawQuotaShortfall = true;
            quotaBlockedCount++;
            const availT = (Number(availableTodayKg > 0n ? availableTodayKg : 0n) / 1000).toFixed(3);
            const needT = (Number(plannedKg) / 1000).toFixed(3);
            quotaWarnings.push(
              `Booking ${booking.reference} skipped for #${entry.seq} (${entry.plate_no}): only ${availT} t available today vs ${needT} t planned load.`,
            );
            continue;
          }

          // 1. Ensure carrier has an active nomination against the booking's allocation
          let nominationId: string | null = null;
          const nomRes = await tx.query<{ id: string }>(
            `SELECT id FROM nominations WHERE allocation_id = $1 AND carrier_id = $2 AND active = true LIMIT 1`,
            [booking.allocation_id, entry.carrier_id],
          );
          if (nomRes.rows[0]) {
            nominationId = nomRes.rows[0].id;
          } else {
            const validFrom = booking.from_day <= serviceDay ? booking.from_day : serviceDay;
            const validTo = booking.to_day >= validFrom ? booking.to_day : validFrom;
            const newNom = await tx.query<{ id: string }>(
              `INSERT INTO nominations (allocation_id, carrier_id, valid_from, valid_to, active, created_by)
               VALUES ($1, $2, $3::date, $4::date, true, $5)
               RETURNING id`,
              [booking.allocation_id, entry.carrier_id, validFrom, validTo, actor.userId],
            );
            nominationId = newNom.rows[0]?.id ?? null;
          }

          if (!nominationId) continue;

          // 2. Create trip row (matches 001_init.sql schema)
          const tripRes = await tx.query<{ id: string }>(
            `INSERT INTO trips (nomination_id, allocation_id, site_id, vehicle_id, driver_id, planned_kg, service_day, state, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7::date, 'pass_issued', $8)
             RETURNING id`,
            [
              nominationId,
              booking.allocation_id,
              booking.site_id,
              entry.vehicle_id,
              entry.driver_id,
              plannedKg.toString(),
              serviceDay,
              actor.userId,
            ],
          );
          const tripId = tripRes.rows[0]?.id;
          if (!tripId) continue;

          // 3. Issue QR pass row (matches 001_init.sql schema: short_ref + SHA-256 token_digest + expires_at)
          const shortRef = `CF-${crypto.randomInt(100000, 999999)}`;
          const rawToken = crypto.randomBytes(24).toString('base64url');
          const tokenDigest = crypto.createHash('sha256').update(rawToken).digest('hex');
          await tx.query(
            `INSERT INTO passes (trip_id, short_ref, token_digest, expires_at)
             VALUES ($1, $2, $3, $4::timestamptz)`,
            [tripId, shortRef, tokenDigest, deadline.toISOString()],
          );

          // 4. Create assignment linked to trip_id
          const assignRes = await tx.query<{ id: string }>(
            `INSERT INTO assignments (entry_id, booking_id, trip_id, planned_kg, assigned_at, base_deadline, adjusted_deadline, state)
             VALUES ($1, $2, $3, $4, $5::timestamptz, $6::timestamptz, $6::timestamptz, 'active')
             RETURNING id`,
            [
              entry.id,
              booking.id,
              tripId,
              plannedKg.toString(),
              now.toISOString(),
              deadline.toISOString(),
            ],
          );
          const assignmentId = assignRes.rows[0]?.id;

          await tx.query(
            `UPDATE queue_entries SET status = 'assigned', updated_at = now() WHERE id = $1`,
            [entry.id],
          );
          await tx.query(
            `INSERT INTO match_decisions (entry_id, booking_id, reason_code) VALUES ($1, $2, 'MATCHED')`,
            [entry.id, booking.id],
          );

          // 5. Notify assigned driver in-app if linked to a user account
          if (entry.driver_user_id && assignmentId) {
            await tx.query(
              `INSERT INTO notifications (user_id, event_id, template_key, title, summary, href)
               VALUES ($1, $2, 'trip.assigned', $3, $4, '/driver')
               ON CONFLICT (user_id, event_id, channel) DO NOTHING`,
              [
                entry.driver_user_id,
                `assign-${assignmentId}`,
                `Trip Assigned: ${shortRef}`,
                `Vehicle ${entry.plate_no} matched to booking ${booking.reference}. Report within 30 minutes.`,
              ],
            );
          }

          if (assignmentId) {
            createdTrips.push({ assignmentId, tripId, shortRef });
          }

          // Reserve planned load within this matching batch
          batchReservedByAlloc.set(
            booking.allocation_id,
            (batchReservedByAlloc.get(booking.allocation_id) ?? 0n) + plannedKg,
          );

          matched = true;
          matchedCount++;
          break;
        }

        if (!matched) {
          skippedCount++;
          const reasonCode = sawQuotaShortfall
            ? 'INSUFFICIENT_DAILY_QUOTA'
            : sawFrozenAllocation
              ? 'ALLOCATION_FROZEN'
              : 'NO_OPEN_BOOKING_FOR_PREFERENCES';
          await tx.query(
            `INSERT INTO match_decisions (entry_id, reason_code) VALUES ($1, $2)`,
            [entry.id, reasonCode],
          );
        }
      }

      return {
        matchedCount,
        skippedCount,
        quotaBlockedCount,
        quotaWarnings,
        inspected: entriesRes.rows.length,
        createdTrips,
      };
    });

    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
