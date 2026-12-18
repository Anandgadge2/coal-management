import crypto from 'node:crypto';
import { withTransaction, type DbClient } from './db';
import { DomainError } from '@/domain/quota';

export function fingerprintBody(body: unknown): string {
  const canonical = JSON.stringify(body ?? {});
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export async function runIdempotentCommand<T>(params: {
  actorId: string;
  route: string;
  idempotencyKey: string | null;
  body: unknown;
  execute: (tx: DbClient, commandId: string) => Promise<{ status: number; payload: T }>;
}): Promise<{ status: number; payload: T; replayed: boolean }> {
  const { actorId, route, idempotencyKey, body, execute } = params;
  if (!idempotencyKey || idempotencyKey.trim().length < 4) {
    throw new DomainError(
      'MISSING_IDEMPOTENCY_KEY',
      'Idempotency-Key header (min 4 chars) is required on mutations.',
      422,
    );
  }

  const fingerprint = fingerprintBody(body);

  return withTransaction(async (tx) => {
    const existing = await tx.query<{
      body_fingerprint: string;
      status_code: number;
      response_json: T;
    }>(
      `SELECT body_fingerprint, status_code, response_json
       FROM commands
       WHERE actor_id = $1 AND route = $2 AND idempotency_key = $3
       FOR UPDATE`,
      [actorId, route, idempotencyKey],
    );

    if (existing.rows[0]) {
      const row = existing.rows[0];
      if (row.body_fingerprint !== fingerprint) {
        throw new DomainError(
          'IDEMPOTENCY_CONFLICT',
          'Idempotency-Key reused with a different request payload.',
          409,
        );
      }
      return {
        status: row.status_code,
        payload: row.response_json,
        replayed: true,
      };
    }

    const commandId = crypto.randomUUID();
    const result = await execute(tx, commandId);

    await tx.query(
      `INSERT INTO commands (id, actor_id, route, idempotency_key, body_fingerprint, status_code, response_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [
        commandId,
        actorId,
        route,
        idempotencyKey,
        fingerprint,
        result.status,
        JSON.stringify(result.payload),
      ],
    );

    return {
      status: result.status,
      payload: result.payload,
      replayed: false,
    };
  });
}
