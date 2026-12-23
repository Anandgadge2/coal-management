import { NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { withTransaction } from '@/server/db';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';

interface SyncCommand {
  key: string;
  operation: string;
  body?: Record<string, unknown>;
  baseVersion?: number;
}

/**
 * Offline mobile command push with durable idempotency and explicit conflict states.
 * Never silently grants offline gate admission or commercial approval (§9).
 */
export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor();
    const payload = await readJsonBody<{ commands?: SyncCommand[] }>(req);
    const commands = Array.isArray(payload.commands) ? payload.commands : [];

    const outcomes = [];
    for (const cmd of commands.slice(0, 50)) {
      if (!cmd.key || !cmd.operation) {
        outcomes.push({ key: cmd.key ?? null, status: 'failed', code: 'INVALID_COMMAND' });
        continue;
      }

      // Gate admission & approvals require live online verification — never silently grant from offline queue
      if (cmd.operation === 'gate.admit' || cmd.operation === 'request.approve') {
        outcomes.push({
          key: cmd.key,
          status: 'needs_review',
          code: 'ONLINE_CONFIRMATION_REQUIRED',
          message: 'Operation requires live officer verification while connected.',
        });
        continue;
      }

      const bodyFp = crypto
        .createHash('sha256')
        .update(JSON.stringify(cmd.body ?? {}))
        .digest('hex');

      const res = await withTransaction(async (tx) => {
        const existing = await tx.query<{ body_fingerprint: string; response_json: Record<string, unknown> }>(
          `SELECT body_fingerprint, response_json
           FROM commands
           WHERE actor_id = $1 AND route = $2 AND idempotency_key = $3`,
          [actor.userId, `sync:${cmd.operation}`, cmd.key],
        );

        if (existing.rows[0]) {
          if (existing.rows[0].body_fingerprint !== bodyFp) {
            return { key: cmd.key, status: 'conflict', code: 'IDEMPOTENCY_PAYLOAD_MISMATCH' };
          }
          return { key: cmd.key, status: 'confirmed', replayed: true, result: existing.rows[0].response_json };
        }

        const resultJson = {
          operation: cmd.operation,
          acceptedAt: new Date().toISOString(),
          actorId: actor.userId,
        };

        await tx.query(
          `INSERT INTO commands (actor_id, route, idempotency_key, body_fingerprint, status_code, response_json)
           VALUES ($1, $2, $3, $4, 200, $5::jsonb)`,
          [actor.userId, `sync:${cmd.operation}`, cmd.key, bodyFp, JSON.stringify(resultJson)],
        );

        return { key: cmd.key, status: 'confirmed', replayed: false, result: resultJson };
      });

      outcomes.push(res);
    }

    return jsonOk({ outcomes, serverTime: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}
