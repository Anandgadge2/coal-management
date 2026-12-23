import { DomainError, addDays, computeBucketReleases, summarizeAllocation } from './quota';
import type { BucketInput, PolicyVersion, Role } from './types';

export interface CarrierNominationBalance {
  id: string;
  carrierId: string;
  capKg: number | null;
  heldKg: number;
  liftedKg: number;
  active: boolean;
}

/**
 * Validates that assigning or updating a carrier sublimit cap does not exceed the
 * parent allocation's approved quantity, and never reduces a cap below held + lifted.
 * Enforces CoalFlow v3 §5.1.5 and Acceptance Case A04.
 */
export function validateCarrierCapUpdate(params: {
  approvedKg: number;
  existingNominations: CarrierNominationBalance[];
  targetNominationId?: string;
  newCapKg: number;
  heldKg?: number;
  liftedKg?: number;
}): { ok: true; unassignedAfterKg: number } {
  const { approvedKg, existingNominations, targetNominationId, newCapKg } = params;
  if (!Number.isSafeInteger(newCapKg) || newCapKg <= 0) {
    throw new DomainError('INVALID_QUANTITY', 'capKg must be a positive integer.', 422);
  }

  const ownHeld = params.heldKg ?? 0;
  const ownLifted = params.liftedKg ?? 0;
  const committed = ownHeld + ownLifted;

  if (newCapKg < committed) {
    throw new DomainError(
      'CAP_BELOW_COMMITTED',
      `Cannot reduce carrier cap below committed usage (${committed} kg held + lifted).`,
      409,
      { newCapKg, heldKg: ownHeld, liftedKg: ownLifted, committedKg: committed },
    );
  }

  const otherCapSum = existingNominations
    .filter((n) => n.id !== targetNominationId)
    .reduce((sum, n) => sum + (n.active ? (n.capKg ?? 0) : n.heldKg + n.liftedKg), 0);

  if (otherCapSum + newCapKg > approvedKg) {
    throw new DomainError(
      'CARRIER_CAP_EXCEEDED',
      `Carrier caps (${otherCapSum + newCapKg} kg) exceed allocation grant (${approvedKg} kg).`,
      409,
      {
        approvedKg,
        otherCapSum,
        requestedCapKg: newCapKg,
        remainingKg: Math.max(0, approvedKg - otherCapSum),
      },
    );
  }

  return { ok: true, unassignedAfterKg: approvedKg - (otherCapSum + newCapKg) };
}

/**
 * Generates side-by-side rolling vs fixed 3-day schedule preview for the policy editor.
 * CoalFlow v3 §5.2.
 */
export function previewPolicySchedule(params: {
  approvedKg: number;
  startDay: string;
  endDay: string;
  previewDays?: number;
  windowDays?: number;
}): {
  rolling: Array<{ day: number; serviceDay: string; releasedKg: number; freeKg: number; expiredKg: number; expiresOn: string }>;
  fixed: Array<{ day: number; serviceDay: string; releasedKg: number; freeKg: number; expiredKg: number; expiresOn: string }>;
  summary: { totalKg: number; totalDays: number; windowDays: number };
} {
  const { approvedKg, startDay, endDay, previewDays = 6, windowDays = 3 } = params;
  const rollingBuckets = computeBucketReleases(approvedKg, startDay, endDay, 'rolling_3d_v1');
  const fixedBuckets = computeBucketReleases(approvedKg, startDay, endDay, 'fixed_3d_v1');

  const toInputs = (rows: typeof rollingBuckets): BucketInput[] =>
    rows.map((r, i) => ({
      id: `b-${i}`,
      serviceDay: r.serviceDay,
      expiresOn: r.expiresOn,
      releasedKg: r.releasedKg,
      heldKg: 0,
      liftedKg: 0,
      expiredKg: 0,
    }));

  const rIn = toInputs(rollingBuckets);
  const fIn = toInputs(fixedBuckets);
  const limit = Math.min(previewDays, rollingBuckets.length);

  const rolling = [];
  const fixed = [];
  for (let i = 0; i < limit; i++) {
    const rb = rollingBuckets[i]!;
    const fb = fixedBuckets[i]!;
    const rSum = summarizeAllocation(rIn, rb.serviceDay);
    const fSum = summarizeAllocation(fIn, fb.serviceDay);
    rolling.push({
      day: i + 1,
      serviceDay: rb.serviceDay,
      releasedKg: rb.releasedKg,
      freeKg: rSum.freeKg,
      expiredKg: rSum.expiredKg,
      expiresOn: rb.expiresOn,
    });
    fixed.push({
      day: i + 1,
      serviceDay: fb.serviceDay,
      releasedKg: fb.releasedKg,
      freeKg: fSum.freeKg,
      expiredKg: fSum.expiredKg,
      expiresOn: fb.expiresOn,
    });
  }

  return {
    rolling,
    fixed,
    summary: { totalKg: approvedKg, totalDays: rollingBuckets.length, windowDays },
  };
}

/**
 * Computes free kg expiring at the next local midnight (last eligible day === asOfDay).
 */
export function computeExpiringTonightKg(buckets: BucketInput[], asOfDay: string): number {
  const nextMidnight = addDays(asOfDay, 1);
  let expiring = 0;
  for (const b of buckets) {
    if (b.serviceDay <= asOfDay && b.expiresOn === nextMidnight) {
      const residual = b.releasedKg - b.heldKg - b.liftedKg - b.expiredKg;
      if (residual > 0) expiring += residual;
    }
  }
  return expiring;
}

export interface TourStepDef {
  step: string;
  route: string;
  target: string;
  fallback: string;
  titleKey: string;
  bodyKey: string;
  placement: 'top' | 'bottom' | 'left' | 'right';
}

export interface TourDef {
  tourKey: string;
  version: number;
  steps: TourStepDef[];
}

export const ROLE_TOURS: Record<string, TourDef> = {
  buyer: {
    tourKey: 'buyer.home',
    version: 1,
    steps: [
      {
        step: 'nav',
        route: '/offers',
        target: '[data-tour="sidebar.nav"]',
        fallback: 'main h1',
        titleKey: 'nav.offers',
        bodyKey: 'tour.welcomeBody',
        placement: 'right',
      },
      {
        step: 'available',
        route: '/offers',
        target: '[data-tour="buyer.quota.free"]',
        fallback: 'main h1',
        titleKey: 'tour.buyer.free.title',
        bodyKey: 'tour.buyer.free.body',
        placement: 'bottom',
      },
      {
        step: 'language',
        route: '/offers',
        target: '[data-tour="topbar.locale"]',
        fallback: 'main h1',
        titleKey: 'language.label',
        bodyKey: 'app.tagline',
        placement: 'bottom',
      },
    ],
  },
  supplier_officer: {
    tourKey: 'supplier.home',
    version: 1,
    steps: [
      {
        step: 'supply',
        route: '/supply',
        target: '[data-tour="sidebar.nav"]',
        fallback: 'main h1',
        titleKey: 'nav.supply',
        bodyKey: 'tour.welcomeBody',
        placement: 'right',
      },
      {
        step: 'queue',
        route: '/supply',
        target: '[data-tour="supplier.kpi.queue"]',
        fallback: 'main h1',
        titleKey: 'kpi.waitingApproval',
        bodyKey: 'tour.welcomeBody',
        placement: 'bottom',
      },
      {
        step: 'language',
        route: '/supply',
        target: '[data-tour="topbar.locale"]',
        fallback: 'main h1',
        titleKey: 'language.label',
        bodyKey: 'app.tagline',
        placement: 'bottom',
      },
    ],
  },
  default: {
    tourKey: 'workspace.home',
    version: 1,
    steps: [
      {
        step: 'nav',
        route: '/',
        target: '[data-tour="sidebar.nav"]',
        fallback: 'main h1',
        titleKey: 'nav.home',
        bodyKey: 'tour.welcomeBody',
        placement: 'right',
      },
      {
        step: 'language',
        route: '/',
        target: '[data-tour="topbar.locale"]',
        fallback: 'main h1',
        titleKey: 'language.label',
        bodyKey: 'app.tagline',
        placement: 'bottom',
      },
    ],
  },
};

export function getTourForRole(role: Role): TourDef {
  return ROLE_TOURS[role] ?? ROLE_TOURS.default!;
}

/**
 * Client-safe allowlist mapping KPI routeKey to portal paths (§7.2).
 */
export const KPI_ROUTE_ALLOWLIST: Record<string, string> = {
  supplyList: '/supply',
  queueList: '/queue',
  allocationList: '/offers',
  visitList: '/weights',
  reportLifting: '/reports',
  caseList: '/cases',
};

export function mapPolicyToMode(policyVersion: PolicyVersion): 'rolling' | 'fixed' {
  return policyVersion === 'fixed_3d_v1' ? 'fixed' : 'rolling';
}
