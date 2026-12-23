import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  allocateHoldFromBuckets,
  computeBucketReleases,
  settleWeightAgainstHolds,
  summarizeAllocation,
} from '../src/domain/quota';
import { escapeCsvCell, parseTonnesToKg } from '../src/domain/format';
import { routeComplaintCategory } from '../src/domain/cases';
import type { BucketInput } from '../src/domain/types';

test('rolling vs fixed 3-day policy on day 4 (300 t over 30 days)', () => {
  const start = '2026-12-01';
  const end = '2026-12-30';
  const day4 = addDays(start, 3);

  const rollingBuckets: BucketInput[] = computeBucketReleases(
    300_000,
    start,
    end,
    'rolling_3d_v1',
  ).map((b, i) => ({
    id: `r-${i}`,
    serviceDay: b.serviceDay,
    expiresOn: b.expiresOn,
    releasedKg: b.releasedKg,
    heldKg: 0,
    liftedKg: 0,
    expiredKg: 0,
  }));

  const fixedBuckets: BucketInput[] = computeBucketReleases(
    300_000,
    start,
    end,
    'fixed_3d_v1',
  ).map((b, i) => ({
    id: `f-${i}`,
    serviceDay: b.serviceDay,
    expiresOn: b.expiresOn,
    releasedKg: b.releasedKg,
    heldKg: 0,
    liftedKg: 0,
    expiredKg: 0,
  }));

  const rSum = summarizeAllocation(rollingBuckets, day4);
  const fSum = summarizeAllocation(fixedBuckets, day4);

  assert.equal(rSum.freeKg, 30_000);
  assert.equal(rSum.expiredKg, 10_000);
  assert.equal(fSum.freeKg, 10_000);
  assert.equal(fSum.expiredKg, 30_000);
});

test('ledger identity holds across holds, partial lifts, and expiry', () => {
  const start = '2026-12-01';
  const end = '2026-12-10';
  const buckets: BucketInput[] = computeBucketReleases(100_003, start, end, 'rolling_3d_v1').map(
    (b, i) => ({
      id: `b-${i}`,
      serviceDay: b.serviceDay,
      expiresOn: b.expiresOn,
      releasedKg: b.releasedKg,
      heldKg: 0,
      liftedKg: 0,
      expiredKg: 0,
    }),
  );

  // Sum of releases must strictly equal approvedKg
  const totalReleased = buckets.reduce((s, b) => s + b.releasedKg, 0);
  assert.equal(totalReleased, 100_003);

  // On day 3, hold 15,000 kg oldest-first
  const day3 = addDays(start, 2);
  const holds = allocateHoldFromBuckets(buckets, 15_000, day3);
  for (const h of holds) {
    const b = buckets.find((x) => x.id === h.bucketId)!;
    b.heldKg += h.holdKg;
  }

  // Settle 12,500 kg -> 2,500 kg returns to free
  const settlement = settleWeightAgainstHolds(
    holds.map((h) => ({ bucketId: h.bucketId, heldKg: h.holdKg })),
    12_500,
  );
  assert.equal(settlement.status, 'settled');
  assert.equal(settlement.liftedKg, 12_500);
  assert.equal(settlement.releasedHoldKg, 2_500);

  for (const u of settlement.bucketUpdates) {
    const b = buckets.find((x) => x.id === u.bucketId)!;
    b.heldKg -= u.liftKg + u.releaseHoldKg;
    b.liftedKg += u.liftKg;
  }

  const day5 = addDays(start, 4);
  const summary = summarizeAllocation(buckets, day5);
  assert.equal(
    summary.approvedKg,
    summary.futureKg + summary.freeKg + summary.heldKg + summary.liftedKg + summary.expiredKg,
  );
});

test('excess weight returns excess_exception without modifying holds', () => {
  const res = settleWeightAgainstHolds([{ bucketId: 'b1', heldKg: 8000 }], 9000);
  assert.equal(res.status, 'excess_exception');
  assert.equal(res.excessKg, 1000);
  assert.equal(res.liftedKg, 0);
});

test('tonnes parser and CSV formula escaping', () => {
  assert.deepEqual(parseTonnesToKg('12.345'), { ok: true, kg: 12345 });
  assert.equal(parseTonnesToKg('12.3456').ok, false);
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('+100'), "'+100");
  assert.equal(escapeCsvCell('Vedanta, Ltd'), '"Vedanta, Ltd"');
});

test('complaint routing covers all categories', () => {
  assert.equal(routeComplaintCategory('revenue').ownerQueue, 'revenue_queue');
  assert.equal(routeComplaintCategory('stoppage').ownerQueue, 'sp_review_queue');
  assert.equal(routeComplaintCategory('violence').ownerQueue, 'sp_review_queue');
  assert.equal(routeComplaintCategory('rto').ownerQueue, 'manual_triage');
  assert.equal(routeComplaintCategory('unclear').ownerQueue, 'manual_triage');
});
