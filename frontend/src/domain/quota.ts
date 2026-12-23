import type {
  AllocationSummary,
  BucketInput,
  HoldAllocation,
  PolicyVersion,
  WeightSettlementResult,
} from './types';

export class DomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: string,
    message: string,
    status = 422,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function assertIsoDate(day: string, label = 'date'): void {
  if (!DATE_RE.test(day)) {
    throw new DomainError('INVALID_DATE', `Invalid ${label}: expected YYYY-MM-DD.`);
  }
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m! - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new DomainError('INVALID_DATE', `Invalid calendar ${label}: ${day}.`);
  }
}

export function addDays(day: string, offset: number): string {
  assertIsoDate(day);
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + offset));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function enumerateSiteDays(startDay: string, endDay: string): string[] {
  assertIsoDate(startDay, 'startDay');
  assertIsoDate(endDay, 'endDay');
  if (startDay > endDay) {
    throw new DomainError('INVALID_RANGE', 'startDay must be on or before endDay.');
  }
  const days: string[] = [];
  let cur = startDay;
  while (cur <= endDay) {
    days.push(cur);
    cur = addDays(cur, 1);
    if (days.length > 366) {
      throw new DomainError('RANGE_TOO_LARGE', 'Allocation period cannot exceed 366 days.');
    }
  }
  return days;
}

export function getSiteToday(now: Date = new Date(), timezone = 'Asia/Kolkata'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

/**
 * Computes daily quota buckets using integer arithmetic:
 * day i (1-based) receives floor(i * Q / D) - floor((i - 1) * Q / D).
 * Rolling 3-day policy: each bucket is usable on serviceDay, +1, +2 (capped at endDay).
 * Fixed 3-day policy: blocks of 3 days [1..3], [4..6], etc. expire together.
 */
export function computeBucketReleases(
  approvedKg: number,
  startDay: string,
  endDay: string,
  policyVersion: PolicyVersion = 'rolling_3d_v1',
): Array<{ serviceDay: string; expiresOn: string; releasedKg: number }> {
  if (!Number.isSafeInteger(approvedKg) || approvedKg <= 0) {
    throw new DomainError('INVALID_QUANTITY', 'approvedKg must be a positive integer.');
  }
  const days = enumerateSiteDays(startDay, endDay);
  const totalDays = days.length;
  const periodEndExclusive = addDays(endDay, 1);

  return days.map((serviceDay, idx) => {
    const i = idx + 1;
    // Use BigInt to prevent overflow for very large kg * day values
    const q = BigInt(approvedKg);
    const d = BigInt(totalDays);
    const releasedKg = Number((BigInt(i) * q) / d - (BigInt(i - 1) * q) / d);

    let rawExpiry: string;
    if (policyVersion === 'fixed_3d_v1') {
      const blockIndex = Math.floor(idx / 3);
      rawExpiry = addDays(startDay, (blockIndex + 1) * 3);
    } else {
      rawExpiry = addDays(serviceDay, 3);
    }
    const expiresOn = rawExpiry < periodEndExclusive ? rawExpiry : periodEndExclusive;

    return {
      serviceDay,
      expiresOn,
      releasedKg,
    };
  });
}

/**
 * Summarizes an allocation's balances as of `asOfDay` (YYYY-MM-DD in site timezone).
 * Enforces: approved = future + free + held + lifted + expired.
 * Unheld residuals on buckets where asOfDay >= expiresOn are counted as expired
 * immediately at local midnight, even if the background reconciliation job hasn't run.
 */
export function summarizeAllocation(
  buckets: BucketInput[],
  asOfDay: string,
  frozenByMidnightVisit = false,
): AllocationSummary {
  assertIsoDate(asOfDay, 'asOfDay');

  let approvedKg = 0;
  let freeKg = 0;
  let heldKg = 0;
  let expiredKg = 0;
  let futureKg = 0;
  let liftedKg = 0;

  for (const b of buckets) {
    approvedKg += b.releasedKg;
    heldKg += b.heldKg;
    liftedKg += b.liftedKg;

    const residual = b.releasedKg - b.heldKg - b.liftedKg - b.expiredKg;
    if (residual < 0) {
      throw new DomainError(
        'LEDGER_INVARIANT_VIOLATION',
        `Bucket ${b.serviceDay} has negative residual (${residual} kg).`,
        500,
      );
    }

    if (asOfDay < b.serviceDay) {
      futureKg += residual;
      expiredKg += b.expiredKg;
    } else if (asOfDay >= b.expiresOn) {
      // Unheld residual expires at local midnight on expiresOn
      expiredKg += b.expiredKg + residual;
    } else {
      freeKg += residual;
      expiredKg += b.expiredKg;
    }
  }

  return {
    approvedKg,
    freeKg,
    heldKg,
    expiredKg,
    futureKg,
    liftedKg,
    asOfDay,
    frozenByMidnightVisit,
  };
}

/**
 * Reserves `requestedKg` from oldest valid free buckets on admission.
 */
export function allocateHoldFromBuckets(
  buckets: BucketInput[],
  requestedKg: number,
  asOfDay: string,
): HoldAllocation[] {
  if (!Number.isSafeInteger(requestedKg) || requestedKg <= 0) {
    throw new DomainError('INVALID_QUANTITY', 'requestedKg must be a positive integer.');
  }
  assertIsoDate(asOfDay, 'asOfDay');

  const validBuckets = buckets
    .filter((b) => b.serviceDay <= asOfDay && asOfDay < b.expiresOn)
    .sort((a, b) => a.serviceDay.localeCompare(b.serviceDay));

  let totalFree = 0;
  const availablePerBucket = validBuckets.map((b) => {
    const free = b.releasedKg - b.heldKg - b.liftedKg - b.expiredKg;
    totalFree += Math.max(0, free);
    return { bucket: b, free: Math.max(0, free) };
  });

  if (totalFree < requestedKg) {
    const tonnes = (totalFree / 1000).toLocaleString('en-IN', {
      maximumFractionDigits: 3,
    });
    throw new DomainError(
      'QUOTA_EXCEEDED',
      `Only ${tonnes} t available. Reduce the planned load.`,
      409,
      {
        freeKg: totalFree,
        requestedKg,
        retryable: false,
      },
    );
  }

  let remaining = requestedKg;
  const allocations: HoldAllocation[] = [];
  for (const { bucket, free } of availablePerBucket) {
    if (remaining <= 0) break;
    if (free <= 0) continue;
    const take = Math.min(remaining, free);
    allocations.push({
      bucketId: bucket.id,
      serviceDay: bucket.serviceDay,
      holdKg: take,
    });
    remaining -= take;
  }

  return allocations;
}

/**
 * Settles actual weighed netKg against open bucket holds.
 * Converts actual kg to lifted, releases unused hold back to free,
 * and rejects excess above reservation as an exception pending supervisor review.
 */
export function settleWeightAgainstHolds(
  holds: Array<{ bucketId: string; heldKg: number }>,
  netKg: number,
): WeightSettlementResult {
  if (!Number.isSafeInteger(netKg) || netKg <= 0) {
    throw new DomainError('INVALID_WEIGHT', 'netKg must be a positive integer.');
  }

  const reservedKg = holds.reduce((sum, h) => sum + h.heldKg, 0);
  if (reservedKg <= 0) {
    throw new DomainError('NO_ACTIVE_HOLD', 'No active hold found for this visit.', 409);
  }

  if (netKg > reservedKg) {
    return {
      status: 'excess_exception',
      reservedKg,
      netKg,
      liftedKg: 0,
      releasedHoldKg: 0,
      excessKg: netKg - reservedKg,
      bucketUpdates: [],
    };
  }

  let remainingToLift = netKg;
  const bucketUpdates: WeightSettlementResult['bucketUpdates'] = [];

  for (const h of holds) {
    if (h.heldKg <= 0) continue;
    const liftKg = Math.min(remainingToLift, h.heldKg);
    const releaseHoldKg = h.heldKg - liftKg;
    remainingToLift -= liftKg;
    bucketUpdates.push({
      bucketId: h.bucketId,
      liftKg,
      releaseHoldKg,
    });
  }

  return {
    status: 'settled',
    reservedKg,
    netKg,
    liftedKg: netKg,
    releasedHoldKg: reservedKg - netKg,
    excessKg: 0,
    bucketUpdates,
  };
}
