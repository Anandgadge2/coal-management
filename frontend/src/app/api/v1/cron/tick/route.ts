import { NextResponse } from 'next/server';
import { getSessionActor } from '@/server/auth';
import { withTransaction } from '@/server/db';
import { computeAdjustedDeadline } from '@/domain/fifo';

/**
 * Combined idempotent worker tick for FIFO matching & 30-min timeout cancellations.
 * Protected by CRON_SECRET bearer header (for Vercel Cron / external scheduler)
 * OR an authenticated supervisor/administrator session.
 */
export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get('authorization');
  const authorizedByCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!authorizedByCron) {
    const actor = await getSessionActor();
    if (!actor || !['administrator', 'supervisor'].includes(actor.membership.role)) {
      return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Cron secret or supervisor role required.' }, { status: 401 });
    }
  }

  try {
    const summary = await withTransaction(async (tx) => {
      // 1. Expire overdue un-arrived assignments (idempotent tail requeue)
      const overdue = await tx.query<{
        id: string;
        entry_id: string;
        planned_kg: string;
        pool_id: string;
        point_id: string;
        vehicle_id: string;
        driver_id: string;
      }>(
        `SELECT a.id, a.entry_id, a.planned_kg::text,
                qe.pool_id, qe.point_id, qe.vehicle_id, qe.driver_id
         FROM assignments a
         JOIN queue_entries qe ON qe.id = a.entry_id
         WHERE a.state = 'active'
           AND a.adjusted_deadline < now()
           AND NOT EXISTS (SELECT 1 FROM gate_arrivals ga WHERE ga.assignment_id = a.id AND ga.outcome = 'accepted')
           AND NOT EXISTS (SELECT 1 FROM delay_reviews dr WHERE dr.assignment_id = a.id AND dr.state = 'pending')
         FOR UPDATE OF a`,
      );

      let expiredCount = 0;
      for (const row of overdue.rows) {
        const poolRes = await tx.query<{ next_sequence: string }>(
          `SELECT next_sequence::text FROM queue_pools WHERE id = $1 FOR UPDATE`,
          [row.pool_id],
        );
        const poolRow = poolRes.rows[0];
        if (!poolRow) continue;
        const nextSeq = BigInt(poolRow.next_sequence);
        await tx.query(`UPDATE queue_pools SET next_sequence = $2, updated_at = now() WHERE id = $1`, [
          row.pool_id,
          (nextSeq + 1n).toString(),
        ]);
        await tx.query(`UPDATE assignments SET state = 'cancelled', version = version + 1, updated_at = now() WHERE id = $1`, [row.id]);
        await tx.query(`UPDATE queue_entries SET status = 'cancelled', updated_at = now() WHERE id = $1`, [row.entry_id]);
        const rep = await tx.query<{ id: string }>(
          `INSERT INTO queue_entries (pool_id, point_id, vehicle_id, driver_id, seq, status, previous_entry_id)
           VALUES ($1, $2, $3, $4, $5, 'waiting', $6)
           RETURNING id`,
          [row.pool_id, row.point_id, row.vehicle_id, row.driver_id, nextSeq.toString(), row.entry_id],
        );
        if (rep.rows[0]) {
          await tx.query(
            `INSERT INTO assignment_cancellations (assignment_id, reason, released_kg, replacement_entry_id)
             VALUES ($1, 'TIMEOUT_NO_SHOW', $2, $3)
             ON CONFLICT (assignment_id) DO NOTHING`,
            [row.id, row.planned_kg, rep.rows[0].id],
          );
        }
        expiredCount++;
      }

      // 2. Match waiting FIFO entries to open bookings
      const waiting = await tx.query<{
        id: string;
        pool_id: string;
        vehicle_id: string;
        driver_id: string;
        capacity_kg: string;
      }>(
        `SELECT qe.id, qe.pool_id, qe.vehicle_id, qe.driver_id, v.capacity_kg::text
         FROM queue_entries qe
         JOIN vehicles v ON v.id = qe.vehicle_id
         WHERE qe.status = 'waiting'
         ORDER BY qe.pool_id, qe.seq ASC
         FOR UPDATE OF qe SKIP LOCKED`,
      );

      let matchedCount = 0;
      for (const entry of waiting.rows) {
        const prefs = await tx.query<{ destination_id: string }>(
          `SELECT destination_id FROM queue_preferences WHERE entry_id = $1 ORDER BY rank ASC`,
          [entry.id],
        );
        for (const pref of prefs.rows) {
          const bk = await tx.query<{ id: string; requested_kg: string; assigned_kg: string }>(
            `SELECT tb.id, tb.requested_kg::text,
                    COALESCE(SUM(a.planned_kg) FILTER (WHERE a.state IN ('active', 'arrived', 'admitted')), 0)::text AS assigned_kg
             FROM transport_bookings tb
             LEFT JOIN assignments a ON a.booking_id = tb.id
             WHERE tb.status = 'open' AND tb.destination_id = $1
             GROUP BY tb.id
             HAVING tb.requested_kg > COALESCE(SUM(a.planned_kg) FILTER (WHERE a.state IN ('active', 'arrived', 'admitted')), 0)
             ORDER BY tb.opened_at ASC NULLS LAST, tb.id ASC
             LIMIT 1`,
            [pref.destination_id],
          );
          const booking = bk.rows[0];
          if (!booking) continue;
          const remaining = BigInt(booking.requested_kg) - BigInt(booking.assigned_kg);
          const cap = BigInt(entry.capacity_kg);
          const planned = remaining < cap ? remaining : cap;
          const now = new Date();
          const deadline = computeAdjustedDeadline(now, []);
          await tx.query(
            `INSERT INTO assignments (entry_id, booking_id, planned_kg, assigned_at, base_deadline, adjusted_deadline, state)
             VALUES ($1, $2, $3, $4::timestamptz, $5::timestamptz, $5::timestamptz, 'active')`,
            [entry.id, booking.id, planned.toString(), now.toISOString(), deadline.toISOString()],
          );
          await tx.query(`UPDATE queue_entries SET status = 'assigned', updated_at = now() WHERE id = $1`, [entry.id]);
          matchedCount++;
          break;
        }
      }

      return { expiredCount, matchedCount, timestamp: new Date().toISOString() };
    });

    return NextResponse.json(summary);
  } catch (err) {
    console.error('[Cron tick failed]', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Cron tick failed.' }, { status: 500 });
  }
}
