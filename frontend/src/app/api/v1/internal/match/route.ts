import crypto from 'node:crypto';
import { requireAnyPermission } from '@/server/auth';
import { withTransaction } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { computeAdjustedDeadline } from '@/domain/fifo';

/**
 * FIFO matching engine (A17, A18, A19):
 * 1. Locks waiting queue entries in strict sequence order.
 * 2. Matches each truck's ranked preferences (1..3) to oldest open booking.
 * 3. Atomically creates/ensures carrier nomination, trip row, QR pass (hashed token digest),
 *    assignment linked to trip_id, and an in-app notification for the driver.
 * 4. Logs skip reasons for unmatched earlier trucks without changing their FIFO position.
 */
export async function POST(req: Request) {
  try {
    await requireAnyPermission(['queue.decide', 'roles.manage']);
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
      const createdTrips: Array<{ assignmentId: string; tripId: string; tripCode: string }> = [];

      for (const entry of entriesRes.rows) {
        const prefsRes = await tx.query<{ destination_id: string; rank: number }>(
          `SELECT destination_id, rank FROM queue_preferences WHERE entry_id = $1 ORDER BY rank ASC`,
          [entry.id],
        );

        let matched = false;
        for (const pref of prefsRes.rows) {
          const bkRes = await tx.query<{
            id: string;
            reference: string;
            allocation_id: string;
            requested_kg: string;
            assigned_kg: string;
          }>(
            `SELECT tb.id, tb.reference, tb.allocation_id, tb.requested_kg::text,
                    COALESCE(SUM(a.planned_kg) FILTER (WHERE a.state IN ('active', 'arrived', 'admitted')), 0)::text AS assigned_kg
             FROM transport_bookings tb
             LEFT JOIN assignments a ON a.booking_id = tb.id
             WHERE tb.status = 'open'
               AND tb.destination_id = $1
               AND (tb.point_pool_id IS NULL OR tb.point_pool_id = $2)
             GROUP BY tb.id
             HAVING tb.requested_kg > COALESCE(SUM(a.planned_kg) FILTER (WHERE a.state IN ('active', 'arrived', 'admitted')), 0)
             ORDER BY tb.opened_at ASC NULLS LAST, tb.id ASC
             LIMIT 1`,
            [pref.destination_id, entry.pool_id],
          );

          const booking = bkRes.rows[0];
          if (!booking) continue;

          const remainingKg = BigInt(booking.requested_kg) - BigInt(booking.assigned_kg);
          const capKg = BigInt(entry.capacity_kg);
          const plannedKg = remainingKg < capKg ? remainingKg : capKg;
          const now = new Date();
          const deadline = computeAdjustedDeadline(now, []);

          // Ensure carrier has an active nomination against the booking's allocation
          let nominationId: string | null = null;
          const nomRes = await tx.query<{ id: string }>(
            `SELECT id FROM nominations WHERE allocation_id = $1 AND carrier_id = $2 LIMIT 1`,
            [booking.allocation_id, entry.carrier_id],
          );
          if (nomRes.rows[0]) {
            nominationId = nomRes.rows[0].id;
          } else {
            const newNom = await tx.query<{ id: string }>(
              `INSERT INTO nominations (allocation_id, carrier_id)
               VALUES ($1, $2)
               RETURNING id`,
              [booking.allocation_id, entry.carrier_id],
            );
            nominationId = newNom.rows[0]?.id ?? null;
          }

          // Create trip + QR pass atomically when nomination exists
          let tripId: string | null = null;
          let tripCode = `TRP-${Date.now().toString(36).toUpperCase()}-${entry.seq}`;
          if (nominationId) {
            const serviceDay = now.toISOString().slice(0, 10);
            const tripRes = await tx.query<{ id: string; code: string }>(
              `INSERT INTO trips (code, nomination_id, vehicle_id, driver_id, planned_kg, state, service_day)
               VALUES ($1, $2, $3, $4, $5, 'pass_issued', $6::date)
               RETURNING id, code`,
              [tripCode, nominationId, entry.vehicle_id, entry.driver_id, plannedKg.toString(), serviceDay],
            );
            const createdTrip = tripRes.rows[0];
            if (createdTrip) {
              tripId = createdTrip.id;
              tripCode = createdTrip.code;

              const rawToken = crypto.randomBytes(24).toString('base64url');
              const tokenDigest = crypto.createHash('sha256').update(rawToken).digest('hex');
              await tx.query(
                `INSERT INTO passes (trip_id, mode, nomination_id, vehicle_id, token_digest, valid_from, valid_until)
                 VALUES ($1, 'trip', $2, $3, $4, $5::timestamptz, $6::timestamptz)`,
                [tripId, nominationId, entry.vehicle_id, tokenDigest, now.toISOString(), deadline.toISOString()],
              );
            }
          }

          const assignRes = await tx.query<{ id: string }>(
            `INSERT INTO assignments (entry_id, booking_id, trip_id, planned_kg, assigned_at, base_deadline, adjusted_deadline, state)
             VALUES ($1, $2, $3, $4, $5::timestamptz, $6::timestamptz, $6::timestamptz, 'active')
             RETURNING id`,
            [entry.id, booking.id, tripId, plannedKg.toString(), now.toISOString(), deadline.toISOString()],
          );
          const assignmentId = assignRes.rows[0]?.id;

          await tx.query(`UPDATE queue_entries SET status = 'assigned', updated_at = now() WHERE id = $1`, [entry.id]);
          await tx.query(
            `INSERT INTO match_decisions (entry_id, booking_id, reason_code) VALUES ($1, $2, 'MATCHED')`,
            [entry.id, booking.id],
          );

          // Notify assigned driver in-app if linked to a user account
          if (entry.driver_user_id && assignmentId) {
            await tx.query(
              `INSERT INTO notifications (user_id, event_id, template_key, title, summary, href)
               VALUES ($1, $2, 'trip.assigned', $3, $4, '/driver')
               ON CONFLICT (user_id, event_id, channel) DO NOTHING`,
              [
                entry.driver_user_id,
                `assign-${assignmentId}`,
                `Trip Assigned: ${tripCode}`,
                `Vehicle ${entry.plate_no} matched to booking ${booking.reference}. Report within 30 minutes.`,
              ],
            );
          }

          if (assignmentId && tripId) {
            createdTrips.push({ assignmentId, tripId, tripCode });
          }

          matched = true;
          matchedCount++;
          break;
        }

        if (!matched) {
          skippedCount++;
          await tx.query(
            `INSERT INTO match_decisions (entry_id, reason_code) VALUES ($1, 'NO_OPEN_BOOKING_FOR_PREFERENCES')`,
            [entry.id],
          );
        }
      }

      return { matchedCount, skippedCount, inspected: entriesRes.rows.length, createdTrips };
    });

    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
