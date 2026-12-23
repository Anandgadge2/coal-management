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
  title?: string;
  body?: string;
  placement: 'top' | 'bottom' | 'left' | 'right';
}

export interface TourDef {
  tourKey: string;
  version: number;
  steps: TourStepDef[];
}

export const ROLE_TOURS: Record<string, TourDef> = {
  supplier_officer: {
    tourKey: 'supplier.home',
    version: 2,
    steps: [
      {
        step: 'nav',
        route: '/supply',
        target: '[data-tour="sidebar.nav"]',
        fallback: '[data-tour="page.header"]',
        titleKey: 'nav.supply',
        bodyKey: 'tour.welcomeBody',
        title: 'Your supply workspace',
        body: 'Switch between Monthly Supply, the FCFS Request Queue, Lifting Calendar, and Reports from the navigation rail.',
        placement: 'right',
      },
      {
        step: 'actions',
        route: '/supply',
        target: '[data-tour="supplier.actions"]',
        fallback: '[data-tour="page.header"]',
        titleKey: 'nav.supply',
        bodyKey: 'tour.welcomeBody',
        title: 'Publish coal & export CSV',
        body: 'Create a new monthly supply draft with rolling or fixed 3-day policy rules, or export current site listings as formula-safe CSV.',
        placement: 'bottom',
      },
      {
        step: 'queue_kpi',
        route: '/supply',
        target: '[data-tour="supplier.kpi.queue"]',
        fallback: '[data-tour="page.header"]',
        titleKey: 'kpi.waitingApproval',
        bodyKey: 'tour.welcomeBody',
        title: 'Pending buyer requests',
        body: 'Shows requests waiting for FCFS review. Click this KPI card anytime to jump straight to pending listings.',
        placement: 'bottom',
      },
      {
        step: 'listings',
        route: '/supply',
        target: '[data-tour="supplier.listings"]',
        fallback: '[data-tour="page.header"]',
        titleKey: 'nav.supply',
        bodyKey: 'tour.welcomeBody',
        title: 'Search, filter & review listings',
        body: 'Filter by status, inspect published vs. approved tonnes, and open the FCFS queue for any site listing.',
        placement: 'top',
      },
      {
        step: 'fcfs_queue',
        route: '/queue',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.queue',
        bodyKey: 'tour.welcomeBody',
        title: 'Strict FCFS approval queue',
        body: 'Review requests strictly in committed receipt order. Approve the oldest pending request or reject with an audited reason.',
        placement: 'bottom',
      },
      {
        step: 'reports',
        route: '/reports',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.reports',
        bodyKey: 'tour.welcomeBody',
        title: 'Reconciled lifting reports',
        body: 'Track posted net weights, held balances, expired buckets, and export reconciled CSV snapshots.',
        placement: 'bottom',
      },
      {
        step: 'language',
        route: '/reports',
        target: '[data-tour="topbar.locale"]',
        fallback: '[data-tour="topbar.help"]',
        titleKey: 'language.label',
        bodyKey: 'app.tagline',
        title: 'Switch language & replay anytime',
        body: 'Switch between English, हिन्दी, and ଓଡ଼ିଆ without losing your place. Click the Help icon anytime to replay this tour.',
        placement: 'bottom',
      },
    ],
  },
  buyer: {
    tourKey: 'buyer.home',
    version: 2,
    steps: [
      {
        step: 'nav',
        route: '/offers',
        target: '[data-tour="sidebar.nav"]',
        fallback: '[data-tour="page.header"]',
        titleKey: 'nav.offers',
        bodyKey: 'tour.welcomeBody',
        title: 'Buyer workspace navigation',
        body: 'Browse published coal offers, view your lifting calendar, track allocations, and download reconciled reports.',
        placement: 'right',
      },
      {
        step: 'offers',
        route: '/offers',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'tour.buyer.free.title',
        bodyKey: 'tour.buyer.free.body',
        title: 'Submit numbered FCFS requests',
        body: 'Choose an open site offer, enter your required tonnes, and receive a server-stamped FCFS queue receipt.',
        placement: 'bottom',
      },
      {
        step: 'schedule',
        route: '/schedule',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.schedule',
        bodyKey: 'tour.welcomeBody',
        title: 'Daily lifting calendar',
        body: 'See daily bucket releases, rolling/fixed expiry cutoffs, and plan carrier nominations before coal lapses tonight.',
        placement: 'bottom',
      },
      {
        step: 'reports',
        route: '/reports',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.reports',
        bodyKey: 'tour.welcomeBody',
        title: 'Track lifted vs. approved tonnes',
        body: 'Verify every weighbridge slip and reconciled allocation balance across your organisation.',
        placement: 'bottom',
      },
      {
        step: 'language',
        route: '/reports',
        target: '[data-tour="topbar.locale"]',
        fallback: '[data-tour="topbar.help"]',
        titleKey: 'language.label',
        bodyKey: 'app.tagline',
        title: 'English, हिन्दी & ଓଡ଼ିଆ',
        body: 'Change language anytime or click Help to replay this guided walkthrough.',
        placement: 'bottom',
      },
    ],
  },
  dispatcher: {
    tourKey: 'dispatcher.home',
    version: 2,
    steps: [
      {
        step: 'fleet',
        route: '/fleet',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.fleet',
        bodyKey: 'tour.welcomeBody',
        title: 'Manage fleet & nominations',
        body: 'Assign compliant trucks and drivers to active buyer nominations and schedule lifting trips.',
        placement: 'bottom',
      },
      {
        step: 'nav',
        route: '/fleet',
        target: '[data-tour="sidebar.nav"]',
        fallback: '[data-tour="page.header"]',
        titleKey: 'nav.fleet',
        bodyKey: 'tour.welcomeBody',
        title: 'Quick workspace navigation',
        body: 'Issue or revoke QR trip passes and monitor active trips from the sidebar.',
        placement: 'right',
      },
      {
        step: 'language',
        route: '/fleet',
        target: '[data-tour="topbar.locale"]',
        fallback: '[data-tour="topbar.help"]',
        titleKey: 'language.label',
        bodyKey: 'app.tagline',
        title: 'Language & tour replay',
        body: 'Switch languages live or click Help to replay this tour anytime.',
        placement: 'bottom',
      },
    ],
  },
  driver: {
    tourKey: 'driver.home',
    version: 2,
    steps: [
      {
        step: 'pass',
        route: '/driver',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.driver',
        bodyKey: 'tour.welcomeBody',
        title: 'Your digital trip pass',
        body: 'Present this opaque QR code at the mine entry gate along with your vehicle plate verification.',
        placement: 'bottom',
      },
      {
        step: 'incident',
        route: '/incidents/new',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.incidents',
        bodyKey: 'tour.welcomeBody',
        title: 'Private grievance reporting',
        body: 'Report route stoppages, revenue issues, or safety threats privately. Reports are routed to authorised officers, never your employer.',
        placement: 'bottom',
      },
      {
        step: 'cases',
        route: '/cases',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.cases',
        bodyKey: 'tour.welcomeBody',
        title: 'Track your submitted cases',
        body: 'Follow status updates and official acknowledgements for every incident ticket you raise.',
        placement: 'bottom',
      },
    ],
  },
  gate_officer: {
    tourKey: 'gate.home',
    version: 2,
    steps: [
      {
        step: 'gate',
        route: '/gate',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.gate',
        bodyKey: 'tour.welcomeBody',
        title: 'Verify & admit trucks online',
        body: 'Scan a trip or vehicle QR pass, verify the physical plate and driver, then confirm admission to create a quota hold.',
        placement: 'bottom',
      },
      {
        step: 'help',
        route: '/gate',
        target: '[data-tour="topbar.help"]',
        fallback: '[data-tour="topbar.locale"]',
        titleKey: 'action.guidedTour',
        bodyKey: 'tour.welcomeBody',
        title: 'Replay guide anytime',
        body: 'Use the Help button to revisit gate admission steps or switch language for your shift.',
        placement: 'bottom',
      },
    ],
  },
  weigh_operator: {
    tourKey: 'weigh.home',
    version: 2,
    steps: [
      {
        step: 'weights',
        route: '/weights',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.weights',
        bodyKey: 'tour.welcomeBody',
        title: 'Record manual weigh slips',
        body: 'Enter tare, gross, and site-unique slip numbers. Excess weights are held as exceptions pending supervisor review.',
        placement: 'bottom',
      },
      {
        step: 'help',
        route: '/weights',
        target: '[data-tour="topbar.help"]',
        fallback: '[data-tour="topbar.locale"]',
        titleKey: 'action.guidedTour',
        bodyKey: 'tour.welcomeBody',
        title: 'Replay guide anytime',
        body: 'Click Help anytime to review weighbridge settlement rules.',
        placement: 'bottom',
      },
    ],
  },
  supervisor: {
    tourKey: 'supervisor.home',
    version: 2,
    steps: [
      {
        step: 'queue',
        route: '/queue',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.queue',
        bodyKey: 'tour.welcomeBody',
        title: 'Oversee FCFS queue fairness',
        body: 'Monitor request sequence integrity, holds, and pending supplier decisions.',
        placement: 'bottom',
      },
      {
        step: 'weights',
        route: '/weights',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.weights',
        bodyKey: 'tour.welcomeBody',
        title: 'Review weighbridge exceptions',
        body: 'Resolve excess-weight or midnight-crossing holds before authorizing vehicle exit.',
        placement: 'bottom',
      },
      {
        step: 'reports',
        route: '/reports',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.reports',
        bodyKey: 'tour.welcomeBody',
        title: 'Reconciliation & exports',
        body: 'Verify daily lifted totals and export audited lifting reports.',
        placement: 'bottom',
      },
    ],
  },
  case_worker: {
    tourKey: 'cases.home',
    version: 2,
    steps: [
      {
        step: 'inbox',
        route: '/cases',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.cases',
        bodyKey: 'tour.welcomeBody',
        title: 'Scoped grievance inbox',
        body: 'View only cases routed to your department and jurisdiction. Acknowledge, investigate, and resolve with separate public/internal notes.',
        placement: 'bottom',
      },
      {
        step: 'language',
        route: '/cases',
        target: '[data-tour="topbar.locale"]',
        fallback: '[data-tour="topbar.help"]',
        titleKey: 'language.label',
        bodyKey: 'app.tagline',
        title: 'Language & tour replay',
        body: 'Switch between English, हिन्दी, and ଓଡ଼ିଆ or click Help to replay this walkthrough.',
        placement: 'bottom',
      },
    ],
  },
  administrator: {
    tourKey: 'admin.home',
    version: 2,
    steps: [
      {
        step: 'settings',
        route: '/settings',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.settings',
        bodyKey: 'tour.welcomeBody',
        title: 'Organisations, limits & flags',
        body: 'Manage memberships, feature flags (GPS/Finance default off), and configurable operational volume limits.',
        placement: 'bottom',
      },
      {
        step: 'roles',
        route: '/roles',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.roles',
        bodyKey: 'tour.welcomeBody',
        title: 'Dynamic roles & RBAC',
        body: 'Create custom roles and toggle module permissions across the platform live.',
        placement: 'bottom',
      },
      {
        step: 'reports',
        route: '/reports',
        target: '[data-tour="page.header"]',
        fallback: 'main h1',
        titleKey: 'nav.reports',
        bodyKey: 'tour.welcomeBody',
        title: 'Platform reconciliation & exports',
        body: 'Audit coal balances, lifting totals, and CSV exports across all active sites.',
        placement: 'bottom',
      },
    ],
  },
  default: {
    tourKey: 'workspace.home',
    version: 2,
    steps: [
      {
        step: 'nav',
        route: '/',
        target: '[data-tour="sidebar.nav"]',
        fallback: '[data-tour="page.header"]',
        titleKey: 'nav.home',
        bodyKey: 'tour.welcomeBody',
        title: 'Workspace navigation',
        body: 'Use the sidebar to move between your authorised CoalFlow modules.',
        placement: 'right',
      },
      {
        step: 'language',
        route: '/',
        target: '[data-tour="topbar.locale"]',
        fallback: '[data-tour="topbar.help"]',
        titleKey: 'language.label',
        bodyKey: 'app.tagline',
        title: 'Switch language anytime',
        body: 'Choose English, हिन्दी, or ଓଡ଼ିଆ and click Help anytime to replay this guide.',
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
