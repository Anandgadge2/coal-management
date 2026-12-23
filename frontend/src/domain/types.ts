export type BuiltInRole =
  | 'supplier_officer'
  | 'buyer'
  | 'dispatcher'
  | 'driver'
  | 'gate_officer'
  | 'weigh_operator'
  | 'supervisor'
  | 'case_worker'
  | 'administrator';

export type Role = BuiltInRole | (string & {});

export type PolicyVersion = 'rolling_3d_v1' | 'fixed_3d_v1';

export type ListingStatus = 'draft' | 'published' | 'closed';

export type RequestState = 'pending' | 'approved' | 'rejected';

export type TripState =
  | 'assigned'
  | 'pass_issued'
  | 'admitted'
  | 'completed'
  | 'cancelled'
  | 'exception';

export type CaseCategory = 'revenue' | 'stoppage' | 'violence' | 'rto' | 'unclear';

export type CaseQueue = 'revenue_queue' | 'sp_review_queue' | 'manual_triage';

export type CaseStatus = 'received' | 'assigned' | 'in_review' | 'resolved';

export type DeliveryState = 'queued' | 'sent' | 'acknowledged' | 'failed';

export type LedgerKind =
  | 'release'
  | 'hold'
  | 'release_hold'
  | 'lift'
  | 'expire'
  | 'adjustment';

export interface BucketInput {
  id: string;
  serviceDay: string; // YYYY-MM-DD
  expiresOn: string;  // YYYY-MM-DD (exclusive: expired when asOfDay >= expiresOn)
  releasedKg: number;
  heldKg: number;
  liftedKg: number;
  expiredKg: number;
}

export interface AllocationSummary {
  approvedKg: number;
  freeKg: number;
  heldKg: number;
  expiredKg: number;
  futureKg: number;
  liftedKg: number;
  asOfDay: string;
  frozenByMidnightVisit: boolean;
}

export interface HoldAllocation {
  bucketId: string;
  serviceDay: string;
  holdKg: number;
}

export interface WeightSettlementResult {
  status: 'settled' | 'excess_exception';
  reservedKg: number;
  netKg: number;
  liftedKg: number;
  releasedHoldKg: number;
  excessKg: number;
  bucketUpdates: Array<{
    bucketId: string;
    liftKg: number;
    releaseHoldKg: number;
  }>;
}
