import { requireAnyPermission } from '@/server/auth';
import { withTransaction } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';

/**
 * Idempotent timeout cancellation job (A21).
 * Cancels overdue active assignments without an accepted gate arrival,
 * releases the scheduling commitment, and appends the vehicle to the FIFO queue tail exactly once.
 */
export async function POST() {
  try {
    await requireAnyPermission(['queue.decide', 'roles.manage']);

    const result = await withTransaction(async (tx) => {
      const overdueRes = await tx.query<{
        id: string;
        entry_id: string;
        booking_id: string;
        trip_id: string | null;
        planned_kg: string;
        pool_id: string;
        point_id: string;
        vehicle_id: string;
        driver_id: string;
      }>(
        `SELECT a.id, a.entry_id, a.booking_id, a.trip_id, a.planned_kg::text,
                qe.pool_id, qe.point_id, qe.vehicle_id, qe.driver_id
         FROM assignments a
         JOIN queue_entries qe ON qe.id = a.entry_id
         WHERE a.state = 'active'
           AND a.adjusted_deadline < now()
           AND NOT EXISTS (
             SELECT 1 FROM gate_arrivals ga WHERE ga.assignment_id = a.id AND ga.outcome = 'accepted'
           )
           AND NOT EXISTS (
             SELECT 1 FROM delay_reviews dr WHERE dr.assignment_id = a.id AND dr.state = 'pending'
           )
         FOR UPDATE OF a`,
      );

      let cancelledCount = 0;
      for (const row of overdueRes.rows) {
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

        await tx.query(`UPDATE assignments SET state = 'cancelled', version = version + 1, updated_at = now() WHERE id = $1`, [
          row.id,
        ]);
        await tx.query(`UPDATE queue_entries SET status = 'cancelled', updated_at = now() WHERE id = $1`, [
          row.entry_id,
        ]);

        // Cancel linked trip & revoke its QR pass so stale trips don't block quota checks
        if (row.trip_id) {
          await tx.query(
            `UPDATE trips SET state = 'cancelled' WHERE id = $1 AND state IN ('assigned', 'pass_issued')`,
            [row.trip_id],
          );
          await tx.query(
            `UPDATE passes SET revoked_at = now(), revoke_reason = 'TIMEOUT_NO_SHOW'
             WHERE trip_id = $1 AND revoked_at IS NULL AND consumed_at IS NULL`,
            [row.trip_id],
          );
        }

        const repRes = await tx.query<{ id: string }>(
          `INSERT INTO queue_entries (pool_id, point_id, vehicle_id, driver_id, seq, status, previous_entry_id)
           VALUES ($1, $2, $3, $4, $5, 'waiting', $6)
           RETURNING id`,
          [row.pool_id, row.point_id, row.vehicle_id, row.driver_id, nextSeq.toString(), row.entry_id],
        );

        const repRow = repRes.rows[0];
        if (!repRow) continue;

        // Preserve the truck's 3 ranked destination preferences on the requeued entry
        await tx.query(
          `INSERT INTO queue_preferences (entry_id, destination_id, rank)
           SELECT $1, destination_id, rank
           FROM queue_preferences
           WHERE entry_id = $2
           ON CONFLICT DO NOTHING`,
          [repRow.id, row.entry_id],
        );

        await tx.query(
          `INSERT INTO assignment_cancellations (assignment_id, reason, released_kg, replacement_entry_id)
           VALUES ($1, 'TIMEOUT_NO_SHOW', $2, $3)
           ON CONFLICT (assignment_id) DO NOTHING`,
          [row.id, row.planned_kg, repRow.id],
        );
        cancelledCount++;
      }

      return { cancelledCount };
    });

    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
