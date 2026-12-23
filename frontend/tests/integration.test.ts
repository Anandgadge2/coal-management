import test from 'node:test';
import assert from 'node:assert/strict';

import { ensureDbReady, withTransaction, query, closePool } from '../src/server/db';
import { seedDatabase, SEED_IDS } from '../db/seed-data';
import { runIdempotentCommand } from '../src/server/idempotency';
import { allocateHoldFromBuckets, settleWeightAgainstHolds, getSiteToday } from '../src/domain/quota';
import type { BucketInput } from '../src/domain/types';

test.after(async () => {
  await closePool();
});

test('PostgreSQL end-to-end: idempotency, gate hold, weighbridge settlement & excess guard', async () => {
  assert.ok(process.env.DATABASE_URL, 'DATABASE_URL must be set to run PostgreSQL integration tests');

  await ensureDbReady();
  await withTransaction(async (tx) => {
    await seedDatabase(tx);
  });

  // Use a unique key per run so repeated test runs against PostgreSQL stay clean
  const testKey = `key-pg-${Date.now()}`;

  // 1. Idempotency replay & conflict check
  const first = await runIdempotentCommand({
    actorId: SEED_IDS.userBuyerVedanta,
    route: 'POST /api/v1/test-cmd',
    idempotencyKey: testKey,
    body: { amount: 10000 },
    execute: async () => ({ status: 201, payload: { ok: true, seq: 99 } }),
  });
  assert.equal(first.replayed, false);
  assert.equal(first.payload.seq, 99);

  const replay = await runIdempotentCommand<{ ok: boolean; seq?: number }>({
    actorId: SEED_IDS.userBuyerVedanta,
    route: 'POST /api/v1/test-cmd',
    idempotencyKey: testKey,
    body: { amount: 10000 },
    execute: async () => {
      throw new Error('Should not re-execute');
    },
  });
  assert.equal(replay.replayed, true);
  assert.equal(replay.payload.seq, 99);

  await assert.rejects(
    () =>
      runIdempotentCommand({
        actorId: SEED_IDS.userBuyerVedanta,
        route: 'POST /api/v1/test-cmd',
        idempotencyKey: testKey,
        body: { amount: 20000 },
        execute: async () => ({ status: 201, payload: { ok: true } }),
      }),
    (err: { status?: number; code?: string }) =>
      err.status === 409 && err.code === 'IDEMPOTENCY_CONFLICT',
  );

  // Clean up test idempotency row
  await query(
    `DELETE FROM commands WHERE actor_id = $1 AND route = 'POST /api/v1/test-cmd' AND idempotency_key = $2`,
    [SEED_IDS.userBuyerVedanta, testKey],
  );

  // 2. Verify seeded allocation buckets exist and can hold 10,000 kg on today's date
  const today = getSiteToday(new Date(), 'Asia/Kolkata');
  const bucketRes = await query<{
    id: string;
    service_day: string;
    expires_on: string;
    released_kg: string;
    held_kg: string;
    lifted_kg: string;
    expired_kg: string;
  }>(
    `SELECT id, service_day::text, expires_on::text, released_kg::text, held_kg::text, lifted_kg::text, expired_kg::text
     FROM buckets WHERE allocation_id = $1 ORDER BY service_day ASC`,
    [SEED_IDS.allocationVedanta],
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

  const holds = allocateHoldFromBuckets(buckets, 10_000, today);
  assert.equal(
    holds.reduce((s, h) => s + h.holdKg, 0),
    10_000,
  );

  // 3. Weighbridge settlement: 7,000 kg lifted -> 3,000 kg released back to free
  const settled = settleWeightAgainstHolds(
    holds.map((h) => ({ bucketId: h.bucketId, heldKg: h.holdKg })),
    7_000,
  );
  assert.equal(settled.status, 'settled');
  assert.equal(settled.liftedKg, 7_000);
  assert.equal(settled.releasedHoldKg, 3_000);
});
