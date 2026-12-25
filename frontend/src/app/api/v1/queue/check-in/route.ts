import { requireAnyPermission } from '@/server/auth';
import { withTransaction } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { validateRankedPreferences } from '@/domain/fifo';

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['fleet.manage', 'queue.decide', 'roles.manage']);
    const body = await readJsonBody<{
      poolId?: string;
      pointId?: string;
      vehicleId?: string;
      driverId?: string;
      destinationIds?: string[];
    }>(req);

    if (!body.poolId || !body.pointId || !body.vehicleId || !body.driverId) {
      throw new DomainError(
        'INVALID_INPUT',
        'poolId, pointId, vehicleId, driverId, and 3 distinct destinationIds are required.',
        422,
      );
    }

    const ranked = validateRankedPreferences(body.destinationIds ?? []);

    const created = await withTransaction(async (tx) => {
      // Lock the pool row atomically to assign next FIFO sequence number
      const poolRes = await tx.query<{ id: string; next_sequence: string }>(
        `SELECT id, next_sequence::text FROM queue_pools WHERE id = $1 AND active = true FOR UPDATE`,
        [body.poolId],
      );
      const pool = poolRes.rows[0];
      if (!pool) throw new DomainError('POOL_NOT_FOUND', 'Active queue pool not found.', 404);

      if (actor.membership.role === 'dispatcher') {
        const vehRes = await tx.query<{ carrier_id: string }>(
          `SELECT carrier_id FROM vehicles WHERE id = $1`,
          [body.vehicleId],
        );
        if (!vehRes.rows[0] || vehRes.rows[0].carrier_id !== actor.membership.orgId) {
          throw new DomainError('FORBIDDEN', 'Vehicle does not belong to your carrier organisation.', 403);
        }
      }

      const seq = BigInt(pool.next_sequence);
      await tx.query(
        `UPDATE queue_pools SET next_sequence = $2, updated_at = now() WHERE id = $1`,
        [body.poolId, (seq + 1n).toString()],
      );

      const entryRes = await tx.query<{ id: string; reported_at: string }>(
        `INSERT INTO queue_entries (pool_id, point_id, vehicle_id, driver_id, seq, status)
         VALUES ($1, $2, $3, $4, $5, 'waiting')
         RETURNING id, reported_at`,
        [body.poolId, body.pointId, body.vehicleId, body.driverId, seq.toString()],
      );
      const entry = entryRes.rows[0];
      if (!entry) throw new DomainError('INTERNAL_ERROR', 'Failed to create queue entry.', 500);

      for (let i = 0; i < ranked.length; i++) {
        await tx.query(
          `INSERT INTO queue_preferences (entry_id, destination_id, rank)
           VALUES ($1, $2, $3)`,
          [entry.id, ranked[i], i + 1],
        );
      }

      return {
        id: entry.id,
        seq: seq.toString(),
        reportedAt: entry.reported_at,
        status: 'waiting',
      };
    });

    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
