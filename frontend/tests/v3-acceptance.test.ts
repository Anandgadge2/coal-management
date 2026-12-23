import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBucketReleases, summarizeAllocation } from '../src/domain/quota';
import {
  validateCarrierCapUpdate,
  previewPolicySchedule,
  computeExpiringTonightKg,
  getTourForRole,
} from '../src/domain/v3';
import { t, formatErrorMessage, LOCALES } from '../src/i18n';
import { query, withTransaction, closePool } from '../src/server/db';
import { seedDatabase, SEED_IDS } from '../db/seed-data';

test.after(async () => {
  await closePool();
});

test('A03: integer rounding splits 1,000 kg across 3 days as 333, 333, 334', () => {
  const buckets = computeBucketReleases(1000, '2027-06-01', '2027-06-03', 'rolling_3d_v1');
  assert.deepEqual(
    buckets.map((b) => b.releasedKg),
    [333, 333, 334],
  );
  assert.equal(
    buckets.reduce((s, b) => s + b.releasedKg, 0),
    1000,
  );
});

test('A03: policy preview compares rolling vs fixed 3-day schedules on day 4', () => {
  const preview = previewPolicySchedule({
    approvedKg: 300_000,
    startDay: '2027-06-01',
    endDay: '2027-06-30',
    previewDays: 5,
  });
  // Day 4 (index 3)
  assert.equal(preview.rolling[3]?.freeKg, 30_000);
  assert.equal(preview.rolling[3]?.expiredKg, 10_000);
  assert.equal(preview.fixed[3]?.freeKg, 10_000);
  assert.equal(preview.fixed[3]?.expiredKg, 30_000);
});

test('A04: multi-carrier split enforces parent grant and blocks reducing below committed', () => {
  const approvedKg = 10_000_000; // 10,000 t
  const existing = [
    { id: 'n1', carrierId: 'c1', capKg: 4_000_000, heldKg: 1_000_000, liftedKg: 2_000_000, active: true },
    { id: 'n2', carrierId: 'c2', capKg: 3_500_000, heldKg: 0, liftedKg: 0, active: true },
  ];

  // Adding exactly remaining 2,500 t succeeds with 0 unassigned
  const ok = validateCarrierCapUpdate({
    approvedKg,
    existingNominations: existing,
    newCapKg: 2_500_000,
  });
  assert.equal(ok.unassignedAfterKg, 0);

  // Adding 2,501 t fails with CARRIER_CAP_EXCEEDED
  assert.throws(
    () =>
      validateCarrierCapUpdate({
        approvedKg,
        existingNominations: existing,
        newCapKg: 2_501_000,
      }),
    (err: unknown) => (err as { code?: string }).code === 'CARRIER_CAP_EXCEEDED',
  );

  // Reducing n1 below held (1,000 t) + lifted (2,000 t) = 3,000 t fails
  assert.throws(
    () =>
      validateCarrierCapUpdate({
        approvedKg,
        existingNominations: existing,
        targetNominationId: 'n1',
        newCapKg: 2_999_000,
        heldKg: 1_000_000,
        liftedKg: 2_000_000,
      }),
    (err: unknown) => (err as { code?: string }).code === 'CAP_BELOW_COMMITTED',
  );
});

test('A12: expiring tonight excludes future and held quantities', () => {
  const buckets = [
    { id: '1', serviceDay: '2027-06-02', expiresOn: '2027-06-05', releasedKg: 10000, heldKg: 2000, liftedKg: 0, expiredKg: 0 },
    { id: '2', serviceDay: '2027-06-03', expiresOn: '2027-06-06', releasedKg: 10000, heldKg: 0, liftedKg: 0, expiredKg: 0 },
    { id: '3', serviceDay: '2027-06-05', expiresOn: '2027-06-08', releasedKg: 10000, heldKg: 0, liftedKg: 0, expiredKg: 0 },
  ];
  const expiring = computeExpiringTonightKg(buckets, '2027-06-04');
  assert.equal(expiring, 8000);

  const summary = summarizeAllocation(buckets, '2027-06-04');
  assert.equal(summary.freeKg, 18000);
  assert.equal(summary.heldKg, 2000);
  assert.equal(summary.futureKg, 10000);
});

test('i18n: English, Hindi and Odia translations exist for core tour and error keys', () => {
  assert.equal(LOCALES.length, 3);
  for (const loc of LOCALES) {
    assert.ok(t('tour.start', loc.code).length > 0);
    assert.ok(t('tour.skip', loc.code).length > 0);
    assert.ok(t('sync.pending', loc.code).length > 0);
    assert.ok(
      formatErrorMessage('QUOTA_EXCEEDED', loc.code, { requestedKg: '8000', availableKg: '2000' }).includes('8000'),
    );
  }
  assert.ok(getTourForRole('buyer').steps.length >= 2);
});

test('A10 & A11: v3 migration tables exist, optional flags default off, tour persists per membership', async () => {
  assert.ok(process.env.DATABASE_URL, 'DATABASE_URL must be set to run PostgreSQL acceptance tests');

  await withTransaction(async (tx) => {
    await seedDatabase(tx);
  });

  // Verify org_settings defaults to gps_enabled=false, finance_enabled=false
  const orgSet = await query<{ gps_enabled: boolean; finance_enabled: boolean }>(
    `SELECT gps_enabled, finance_enabled FROM org_settings WHERE org_id = $1`,
    [SEED_IDS.orgBuyerVedanta],
  );
  assert.equal(orgSet.rows[0]?.gps_enabled ?? false, false);
  assert.equal(orgSet.rows[0]?.finance_enabled ?? false, false);

  // Verify onboarding_progress persistence keyed by membership + surface + tour_key + version
  const mem = await query<{ id: string }>(
    `SELECT id FROM memberships WHERE user_id = $1 LIMIT 1`,
    [SEED_IDS.userBuyerVedanta],
  );
  const membershipId = mem.rows[0]!.id;

  const testTourKey = `buyer.test.${Date.now()}`;
  await query(
    `INSERT INTO onboarding_progress (membership_id, surface, tour_key, tour_version, step_key, state, skipped_at)
     VALUES ($1, 'web', $2, 1, 'available', 'skipped', now())`,
    [membershipId, testTourKey],
  );

  const check = await query<{ state: string; step_key: string }>(
    `SELECT state, step_key FROM onboarding_progress WHERE membership_id = $1 AND tour_key = $2`,
    [membershipId, testTourKey],
  );
  assert.equal(check.rows[0]?.state, 'skipped');
  assert.equal(check.rows[0]?.step_key, 'available');

  // Clean up test tour row
  await query(
    `DELETE FROM onboarding_progress WHERE membership_id = $1 AND tour_key = $2`,
    [membershipId, testTourKey],
  );

  // Verify deliveries table exists
  const dCheck = await query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM deliveries`);
  assert.ok(Number(dCheck.rows[0]?.cnt ?? '0') >= 0);
});
