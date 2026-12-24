import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateTrips,
  validateRankedPreferences,
  mergeDelayIntervalsMs,
  computeAdjustedDeadline,
  evaluateArrivalTimeliness,
  reconcileBookingQuantities,
} from '../src/domain/fifo';

describe('Release 4 FIFO, Association & Timer domain rules', () => {
  it('estimates full and partial final trips using exact integer kg (A25)', () => {
    assert.deepEqual(estimateTrips(1_000_000, 25_000), { tripCount: 40, finalLoadKg: 25_000 });
    assert.deepEqual(estimateTrips(1_010_000, 25_000), { tripCount: 41, finalLoadKg: 10_000 });
    assert.deepEqual(estimateTrips(975_000, 25_000), { tripCount: 39, finalLoadKg: 25_000 });
  });

  it('requires three distinct destination preferences for FIFO check-in (A17)', () => {
    assert.deepEqual(validateRankedPreferences(['dest-a', 'dest-b', 'dest-c']), [
      'dest-a',
      'dest-b',
      'dest-c',
    ]);
    assert.throws(() => validateRankedPreferences(['dest-a', 'dest-a', 'dest-c']));
    assert.throws(() => validateRankedPreferences(['dest-a', 'dest-b']));
  });

  it('merges overlapping approved delays to avoid double counting (A22)', () => {
    const ms = mergeDelayIntervalsMs([
      { startsAt: '2026-12-24T10:05:00Z', endsAt: '2026-12-24T10:15:00Z' },
      { startsAt: '2026-12-24T10:10:00Z', endsAt: '2026-12-24T10:20:00Z' },
    ]);
    assert.equal(ms, 15 * 60_000);

    const deadline = computeAdjustedDeadline('2026-12-24T10:00:00Z', [
      { startsAt: '2026-12-24T10:05:00Z', endsAt: '2026-12-24T10:15:00Z' },
      { startsAt: '2026-12-24T10:10:00Z', endsAt: '2026-12-24T10:20:00Z' },
    ]);
    assert.equal(deadline.toISOString(), '2026-12-24T10:45:00.000Z');
  });

  it('accepts arrival exactly at the adjusted deadline as on time (A20)', () => {
    assert.equal(
      evaluateArrivalTimeliness('2026-12-24T10:30:00Z', '2026-12-24T10:30:00Z'),
      'on_time',
    );
    assert.equal(
      evaluateArrivalTimeliness('2026-12-24T10:30:01Z', '2026-12-24T10:30:00Z'),
      'late',
    );
  });

  it('reconciles exclusive booking quantity states cleanly', () => {
    const res = reconcileBookingQuantities({
      requestedKg: 1_000_000,
      unassignedKg: 900_000,
      assignedBeforeEntryKg: 25_000,
      reservedAtGateKg: 25_000,
      postedAwaitingExitKg: 0,
      inTransitOrAwaitingKg: 25_000,
      acceptedKg: 25_000,
      disputedKg: 0,
      cancelledRemainderKg: 0,
    });
    assert.equal(res.balanced, true);
    assert.equal(res.sumKg, 1_000_000);
    assert.equal(res.deltaKg, 0);
  });
});
