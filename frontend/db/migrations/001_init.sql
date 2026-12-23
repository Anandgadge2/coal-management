-- CoalFlow PostgreSQL Schema (M0-M4)
-- Uses built-in gen_random_uuid() (PostgreSQL 13+)

CREATE TABLE IF NOT EXISTS organisations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('supplier', 'buyer', 'transporter', 'authority')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  role TEXT NOT NULL CHECK (
    role IN (
      'supplier_officer',
      'buyer',
      'dispatcher',
      'driver',
      'gate_officer',
      'weigh_operator',
      'supervisor',
      'case_worker',
      'administrator'
    )
  ),
  site_id UUID REFERENCES sites(id) ON DELETE RESTRICT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, org_id, role, site_id)
);

CREATE TABLE IF NOT EXISTS listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE RESTRICT,
  grade TEXT NOT NULL DEFAULT 'G-11 Thermal Coal',
  open_at TIMESTAMPTZ NOT NULL,
  close_at TIMESTAMPTZ NOT NULL,
  start_day DATE NOT NULL,
  end_day DATE NOT NULL,
  total_kg BIGINT NOT NULL CHECK (total_kg > 0),
  approved_kg BIGINT NOT NULL DEFAULT 0 CHECK (approved_kg >= 0 AND approved_kg <= total_kg),
  next_seq INTEGER NOT NULL DEFAULT 1 CHECK (next_seq >= 1),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed')),
  policy_version TEXT NOT NULL DEFAULT 'rolling_3d_v1' CHECK (policy_version IN ('rolling_3d_v1', 'fixed_3d_v1')),
  version INTEGER NOT NULL DEFAULT 1,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (open_at < close_at),
  CHECK (start_day <= end_day)
);

CREATE TABLE IF NOT EXISTS requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE RESTRICT,
  buyer_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  submitted_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  seq INTEGER NOT NULL CHECK (seq >= 1),
  requested_kg BIGINT NOT NULL CHECK (requested_kg > 0),
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'approved', 'rejected')),
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewer_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  reviewed_at TIMESTAMPTZ,
  reason TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  UNIQUE (listing_id, seq)
);

CREATE INDEX IF NOT EXISTS idx_requests_pending_queue
  ON requests (listing_id, seq)
  WHERE state = 'pending';

CREATE TABLE IF NOT EXISTS allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL UNIQUE REFERENCES requests(id) ON DELETE RESTRICT,
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE RESTRICT,
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE RESTRICT,
  buyer_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  approved_kg BIGINT NOT NULL CHECK (approved_kg > 0),
  start_day DATE NOT NULL,
  end_day DATE NOT NULL,
  policy_version TEXT NOT NULL CHECK (policy_version IN ('rolling_3d_v1', 'fixed_3d_v1')),
  frozen BOOLEAN NOT NULL DEFAULT false,
  freeze_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS buckets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id UUID NOT NULL REFERENCES allocations(id) ON DELETE RESTRICT,
  service_day DATE NOT NULL,
  expires_on DATE NOT NULL,
  released_kg BIGINT NOT NULL CHECK (released_kg >= 0),
  held_kg BIGINT NOT NULL DEFAULT 0 CHECK (held_kg >= 0),
  lifted_kg BIGINT NOT NULL DEFAULT 0 CHECK (lifted_kg >= 0),
  expired_kg BIGINT NOT NULL DEFAULT 0 CHECK (expired_kg >= 0),
  UNIQUE (allocation_id, service_day),
  CHECK (held_kg + lifted_kg + expired_kg <= released_kg)
);

CREATE INDEX IF NOT EXISTS idx_buckets_allocation_expiry
  ON buckets (allocation_id, expires_on, service_day);

CREATE TABLE IF NOT EXISTS nominations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id UUID NOT NULL REFERENCES allocations(id) ON DELETE RESTRICT,
  carrier_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  valid_from DATE NOT NULL,
  valid_to DATE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (valid_from <= valid_to)
);

CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  plate TEXT NOT NULL,
  normalised_plate TEXT NOT NULL UNIQUE,
  capacity_kg BIGINT NOT NULL DEFAULT 25000 CHECK (capacity_kg > 0),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  driver_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  contact_ref TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nomination_id UUID NOT NULL REFERENCES nominations(id) ON DELETE RESTRICT,
  allocation_id UUID NOT NULL REFERENCES allocations(id) ON DELETE RESTRICT,
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE RESTRICT,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
  planned_kg BIGINT NOT NULL CHECK (planned_kg > 0),
  service_day DATE NOT NULL,
  state TEXT NOT NULL DEFAULT 'assigned' CHECK (
    state IN ('assigned', 'pass_issued', 'admitted', 'completed', 'cancelled', 'exception')
  ),
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_trips_active_vehicle
  ON trips (vehicle_id)
  WHERE state IN ('assigned', 'pass_issued', 'admitted');

CREATE TABLE IF NOT EXISTS passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE RESTRICT,
  short_ref TEXT NOT NULL UNIQUE,
  token_digest TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  revoke_reason TEXT,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_passes_one_current_per_trip
  ON passes (trip_id)
  WHERE revoked_at IS NULL AND consumed_at IS NULL;

CREATE TABLE IF NOT EXISTS visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL UNIQUE REFERENCES trips(id) ON DELETE RESTRICT,
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE RESTRICT,
  gate_id TEXT NOT NULL,
  officer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  admitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  admitted_site_day DATE NOT NULL,
  reserved_kg BIGINT NOT NULL CHECK (reserved_kg > 0),
  slip_ref TEXT,
  net_kg BIGINT CHECK (net_kg > 0),
  posted_at TIMESTAMPTZ,
  weigh_operator_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  exception_reason TEXT,
  UNIQUE (site_id, slip_ref)
);

CREATE TABLE IF NOT EXISTS visit_holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES visits(id) ON DELETE RESTRICT,
  bucket_id UUID NOT NULL REFERENCES buckets(id) ON DELETE RESTRICT,
  held_kg BIGINT NOT NULL CHECK (held_kg > 0),
  settled_kg BIGINT NOT NULL DEFAULT 0 CHECK (settled_kg >= 0),
  released_kg BIGINT NOT NULL DEFAULT 0 CHECK (released_kg >= 0)
);

CREATE TABLE IF NOT EXISTS ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id UUID NOT NULL REFERENCES buckets(id) ON DELETE RESTRICT,
  visit_id UUID REFERENCES visits(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK (
    kind IN ('release', 'hold', 'release_hold', 'lift', 'expire', 'adjustment')
  ),
  kg BIGINT NOT NULL,
  command_id UUID,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reverses_id UUID REFERENCES ledger(id) ON DELETE RESTRICT,
  note TEXT
);

CREATE TABLE IF NOT EXISTS cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT NOT NULL UNIQUE,
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE RESTRICT,
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  category TEXT NOT NULL CHECK (category IN ('revenue', 'stoppage', 'violence', 'rto', 'unclear')),
  jurisdiction TEXT NOT NULL,
  landmark TEXT,
  narrative TEXT NOT NULL,
  owner_queue TEXT NOT NULL CHECK (owner_queue IN ('revenue_queue', 'sp_review_queue', 'manual_triage')),
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'assigned', 'in_review', 'resolved')),
  assigned_to UUID REFERENCES users(id) ON DELETE RESTRICT,
  occurred_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cases_queue_status_time
  ON cases (owner_queue, status, created_at DESC);

CREATE TABLE IF NOT EXISTS case_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action TEXT NOT NULL,
  public_update TEXT,
  private_note TEXT,
  delivery_state TEXT NOT NULL DEFAULT 'queued' CHECK (
    delivery_state IN ('queued', 'sent', 'acknowledged', 'failed')
  ),
  receipt TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS commands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL,
  route TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  body_fingerprint TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  response_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (actor_id, route, idempotency_key)
);

CREATE TABLE IF NOT EXISTS audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL,
  org_id UUID,
  action TEXT NOT NULL,
  record_type TEXT NOT NULL,
  record_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  delivery_state TEXT NOT NULL DEFAULT 'queued' CHECK (
    delivery_state IN ('queued', 'sent', 'acknowledged', 'failed')
  ),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
