import { DomainError } from './quota';

export const DEFAULT_REPORTING_MINUTES = 30;

export interface TimeInterval {
  startsAt: string | Date;
  endsAt: string | Date;
}

export interface BookingQuantityBreakdown {
  requestedKg: number;
  unassignedKg: number;
  assignedBeforeEntryKg: number;
  reservedAtGateKg: number;
  postedAwaitingExitKg: number;
  inTransitOrAwaitingKg: number;
  acceptedKg: number;
  disputedKg: number;
  cancelledRemainderKg: number;
}

/**
 * Estimates number of trips from integer kg quantities.
 * For 1,000 t at 25 t per load -> 40 trips.
 * For 1,010 t at 25 t per load -> 41 trips with 10 t in the final load.
 */
export function estimateTrips(
  totalKg: number,
  payloadKg: number,
): { tripCount: number; finalLoadKg: number } {
  if (!Number.isInteger(totalKg) || totalKg <= 0) {
    throw new DomainError('INVALID_QUANTITY', 'Total quantity must be positive integer kg.', 422);
  }
  if (!Number.isInteger(payloadKg) || payloadKg <= 0) {
    throw new DomainError('INVALID_PAYLOAD', 'Payload capacity must be positive integer kg.', 422);
  }
  const tripCount = Math.ceil(totalKg / payloadKg);
  const remainder = totalKg % payloadKg;
  const finalLoadKg = remainder === 0 ? payloadKg : remainder;
  return { tripCount, finalLoadKg };
}

/**
 * Validates that a FIFO check-in supplies exactly three distinct destinations.
 */
export function validateRankedPreferences(destinationIds: string[]): string[] {
  if (!Array.isArray(destinationIds) || destinationIds.length !== 3) {
    throw new DomainError(
      'PREFERENCES_REQUIRED',
      'Exactly three distinct destination preferences are required for FIFO check-in.',
      422,
    );
  }
  const cleaned = destinationIds.map((id) => id.trim()).filter(Boolean);
  if (cleaned.length !== 3 || new Set(cleaned).size !== 3) {
    throw new DomainError(
      'PREFERENCES_MUST_BE_DISTINCT',
      'All three ranked destinations must be unique and non-empty.',
      422,
    );
  }
  return cleaned;
}

/**
 * Merges overlapping approved delay intervals and returns total excluded milliseconds.
 * A22: 10:05–10:15 and 10:10–10:20 => 15 minutes (900_000 ms), NOT 20 minutes.
 */
export function mergeDelayIntervalsMs(intervals: TimeInterval[]): number {
  const ranges = intervals
    .map((i) => ({
      start: new Date(i.startsAt).getTime(),
      end: new Date(i.endsAt).getTime(),
    }))
    .filter((r) => Number.isFinite(r.start) && Number.isFinite(r.end) && r.end > r.start)
    .sort((a, b) => a.start - b.start);

  if (ranges.length === 0) return 0;

  const first = ranges[0];
  if (!first) return 0;

  let totalMs = 0;
  let currentStart = first.start;
  let currentEnd = first.end;

  for (let i = 1; i < ranges.length; i++) {
    const next = ranges[i];
    if (!next) continue;
    if (next.start <= currentEnd) {
      if (next.end > currentEnd) currentEnd = next.end;
    } else {
      totalMs += currentEnd - currentStart;
      currentStart = next.start;
      currentEnd = next.end;
    }
  }
  totalMs += currentEnd - currentStart;
  return totalMs;
}

/**
 * Deadline = server assignment time + 30 minutes + union of approved excluded delay intervals.
 */
export function computeAdjustedDeadline(
  assignedAt: string | Date,
  approvedDelays: TimeInterval[],
  reportingMinutes = DEFAULT_REPORTING_MINUTES,
): Date {
  const baseMs = new Date(assignedAt).getTime() + reportingMinutes * 60_000;
  const excludedMs = mergeDelayIntervalsMs(approvedDelays);
  return new Date(baseMs + excludedMs);
}

/**
 * Arrival exactly at the adjusted deadline is ON TIME (A20).
 */
export function evaluateArrivalTimeliness(
  observedAt: string | Date,
  adjustedDeadline: string | Date,
): 'on_time' | 'late' {
  return new Date(observedAt).getTime() <= new Date(adjustedDeadline).getTime()
    ? 'on_time'
    : 'late';
}

/**
 * Reconciles exclusive transport booking quantity states.
 */
export function reconcileBookingQuantities(b: BookingQuantityBreakdown): {
  balanced: boolean;
  sumKg: number;
  deltaKg: number;
} {
  const sumKg =
    b.unassignedKg +
    b.assignedBeforeEntryKg +
    b.reservedAtGateKg +
    b.postedAwaitingExitKg +
    b.inTransitOrAwaitingKg +
    b.acceptedKg +
    b.disputedKg +
    b.cancelledRemainderKg;
  const deltaKg = b.requestedKg - sumKg;
  return { balanced: deltaKg === 0, sumKg, deltaKg };
}
