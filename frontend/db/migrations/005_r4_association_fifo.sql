-- CoalFlow Release 4 Migration: Association, Transport Bookings, FIFO Queue & Timers
-- Additive migration; preserves all tables from 001_init.sql through 004_dedupe_memberships.sql.

-- 1. Monthly supply schedules & incremental e-auction awards
CREATE TABLE IF NOT EXISTS monthly_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE RESTRICT,
  grade_code TEXT NOT NULL,
  month TEXT NOT NULL CHECK (month ~ '^\d{4}-\d{2}$'),
  scheduled_kg BIGINT NOT NULL CHECK (scheduled_kg > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'frozen')),
  approved_by UUID REFERENCES users(id) ON DELETE RESTRICT,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_monthly_schedules_active
  ON monthly_schedules (site_id, grade_code, month)
  WHERE status <> 'draft';

CREATE TABLE IF NOT EXISTS auction_awards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id UUID NOT NULL REFERENCES monthly_schedules(id) ON DELETE RESTRICT,
  award_ref TEXT NOT NULL UNIQUE,
  kg BIGINT NOT NULL CHECK (kg > 0),
  proof_ref TEXT,
  incremental BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Carrier profiles & Association memberships
CREATE TABLE IF NOT EXISTS carrier_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL UNIQUE REFERENCES organisations(id) ON DELETE RESTRICT,
  ownership_kind TEXT NOT NULL DEFAULT 'fleet' CHECK (ownership_kind IN ('fleet', 'individual_owner')),
  verified_at TIMESTAMPTZ,
  supplier_verifier_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS association_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  association_org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  carrier_org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  owner_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  verified_by UUID REFERENCES users(id) ON DELETE RESTRICT,
  valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_to DATE,
  state TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('pending', 'active', 'suspended')),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (association_org_id, carrier_org_id)
);

-- 3. Queue pools, reporting points & routes
CREATE TABLE IF NOT EXISTS queue_pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  association_org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  next_sequence BIGINT NOT NULL DEFAULT 1 CHECK (next_sequence >= 1),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reporting_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID NOT NULL REFERENCES queue_pools(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  district_code TEXT NOT NULL,
  address TEXT NOT NULL,
  hours TEXT NOT NULL DEFAULT '06:00-22:00 IST',
  verifier_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pool_id, code)
);

CREATE TABLE IF NOT EXISTS reporting_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  point_id UUID NOT NULL REFERENCES reporting_points(id) ON DELETE RESTRICT,
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE RESTRICT,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_to DATE,
  UNIQUE (point_id, site_id, destination_id)
);

-- 4. Transport bookings & immutable quantity movement ledger
CREATE TABLE IF NOT EXISTS transport_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  allocation_id UUID NOT NULL REFERENCES allocations(id) ON DELETE RESTRICT,
  association_org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  point_pool_id UUID REFERENCES queue_pools(id) ON DELETE RESTRICT,
  requested_kg BIGINT NOT NULL CHECK (requested_kg > 0),
  preferred_payload_kg BIGINT CHECK (preferred_payload_kg IS NULL OR preferred_payload_kg > 0),
  from_day DATE NOT NULL,
  to_day DATE NOT NULL,
  contact_ref TEXT NOT NULL,
  instructions TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'open', 'returned', 'declined', 'completed', 'cancelled')),
  review_reason TEXT,
  opened_at TIMESTAMPTZ,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (to_day >= from_day)
);

CREATE TABLE IF NOT EXISTS booking_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES transport_bookings(id) ON DELETE RESTRICT,
  assignment_id UUID,
  from_state TEXT NOT NULL,
  to_state TEXT NOT NULL,
  kg BIGINT NOT NULL CHECK (kg > 0),
  command_id TEXT NOT NULL,
  line_no INTEGER NOT NULL DEFAULT 1,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (command_id, line_no)
);

-- 5. FIFO queue entries & ranked preferences (1..3 distinct destinations)
CREATE TABLE IF NOT EXISTS queue_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID NOT NULL REFERENCES queue_pools(id) ON DELETE RESTRICT,
  point_id UUID NOT NULL REFERENCES reporting_points(id) ON DELETE RESTRICT,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
  seq BIGINT NOT NULL CHECK (seq >= 1),
  reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'assigned', 'withdrawn', 'cancelled')),
  previous_entry_id UUID REFERENCES queue_entries(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pool_id, seq)
);

-- One live queue entry per vehicle and per driver
CREATE UNIQUE INDEX IF NOT EXISTS idx_queue_live_vehicle
  ON queue_entries (vehicle_id)
  WHERE status IN ('waiting', 'assigned');

CREATE UNIQUE INDEX IF NOT EXISTS idx_queue_live_driver
  ON queue_entries (driver_id)
  WHERE status IN ('waiting', 'assigned');

CREATE TABLE IF NOT EXISTS queue_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES queue_entries(id) ON DELETE RESTRICT,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  rank INTEGER NOT NULL CHECK (rank IN (1, 2, 3)),
  UNIQUE (entry_id, rank),
  UNIQUE (entry_id, destination_id)
);

CREATE TABLE IF NOT EXISTS match_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES queue_entries(id) ON DELETE RESTRICT,
  booking_id UUID REFERENCES transport_bookings(id) ON DELETE RESTRICT,
  reason_code TEXT NOT NULL,
  rule_version TEXT NOT NULL DEFAULT 'fifo_v1',
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_kind TEXT NOT NULL DEFAULT 'worker'
);

-- 6. Assignments, gate arrivals, delay reviews & timeout cancellations
CREATE TABLE IF NOT EXISTS assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL UNIQUE REFERENCES queue_entries(id) ON DELETE RESTRICT,
  booking_id UUID NOT NULL REFERENCES transport_bookings(id) ON DELETE RESTRICT,
  trip_id UUID UNIQUE REFERENCES trips(id) ON DELETE RESTRICT,
  planned_kg BIGINT NOT NULL CHECK (planned_kg > 0),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  base_deadline TIMESTAMPTZ NOT NULL,
  adjusted_deadline TIMESTAMPTZ NOT NULL,
  state TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'arrived', 'admitted', 'cancelled')),
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gate_arrivals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE RESTRICT,
  gate_id TEXT NOT NULL,
  officer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  observed_plate TEXT NOT NULL,
  observed_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  outcome TEXT NOT NULL CHECK (outcome IN ('accepted', 'late', 'plate_mismatch')),
  evidence_ref TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_gate_arrival_accepted
  ON gate_arrivals (assignment_id)
  WHERE outcome = 'accepted';

CREATE TABLE IF NOT EXISTS delay_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('traffic', 'system_outage', 'gate_block')),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  evidence_ref TEXT,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'approved', 'rejected')),
  submitted_by UUID REFERENCES users(id) ON DELETE RESTRICT,
  reviewer_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS assignment_cancellations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL UNIQUE REFERENCES assignments(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL,
  released_kg BIGINT NOT NULL CHECK (released_kg >= 0),
  replacement_entry_id UUID REFERENCES queue_entries(id) ON DELETE RESTRICT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Draft weights, invitations, notifications & privacy requests
CREATE TABLE IF NOT EXISTS trip_weight_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL UNIQUE REFERENCES visits(id) ON DELETE RESTRICT,
  tare_kg BIGINT NOT NULL CHECK (tare_kg >= 0),
  captured_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  draft_slip_no TEXT
);

CREATE TABLE IF NOT EXISTS invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  recipient_ref TEXT NOT NULL,
  role_key TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'accepted', 'expired', 'revoked')),
  invited_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id TEXT NOT NULL,
  template_key TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en-IN',
  channel TEXT NOT NULL DEFAULT 'in_app',
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  href TEXT,
  state TEXT NOT NULL DEFAULT 'unread' CHECK (state IN ('unread', 'read')),
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, event_id, channel)
);

CREATE TABLE IF NOT EXISTS privacy_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL DEFAULT 'export' CHECK (kind IN ('export', 'erasure_review')),
  scope TEXT NOT NULL DEFAULT 'personal',
  notice_version TEXT NOT NULL DEFAULT 'r4-v1',
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'ready', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Link listings to monthly schedules (optional additive column)
ALTER TABLE listings ADD COLUMN IF NOT EXISTS schedule_id UUID REFERENCES monthly_schedules(id) ON DELETE RESTRICT;
ALTER TABLE passes ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;
