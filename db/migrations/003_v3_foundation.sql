-- CoalFlow v3 Additive Foundation Migration (M0-M4)
-- Preserves all existing tables and data from 001_init.sql and 002_rbac.sql.
-- Adds v3 tables and columns for:
--   - Shared onboarding tour persistence (onboarding_progress)
--   - User surface preferences (preferences: locale, reduced_motion, saved_filters)
--   - Organisation optional feature flags & configurable volume limits (org_settings)
--   - Immutable versioned quota policies (policy_versions)
--   - Carrier sublimit caps on nominations (cap_kg, held_kg, lifted_kg)
--   - Dual QR mode support on passes (mode: trip | vehicle)
--   - Exit gate verification & manual tare/gross weights on visits
--   - Destination delivery confirmation & dispute workflow (destinations, deliveries, delivery_events)
--   - Offline mobile sync change log & scan audit events (scan_events, change_log)

-- 1. User surface preferences (locale, reduced motion, saved filters)
CREATE TABLE IF NOT EXISTS preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  surface TEXT NOT NULL DEFAULT 'web' CHECK (surface IN ('web', 'mobile')),
  locale TEXT NOT NULL DEFAULT 'en-IN' CHECK (locale IN ('en-IN', 'hi-IN', 'or-IN')),
  reduced_motion BOOLEAN NOT NULL DEFAULT false,
  density TEXT NOT NULL DEFAULT 'comfortable' CHECK (density IN ('comfortable', 'compact')),
  saved_filters_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, surface)
);

-- 2. Onboarding tour progress keyed by membership, surface, tour key and version
CREATE TABLE IF NOT EXISTS onboarding_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id UUID NOT NULL REFERENCES memberships(id) ON DELETE RESTRICT,
  surface TEXT NOT NULL DEFAULT 'web' CHECK (surface IN ('web', 'mobile')),
  tour_key TEXT NOT NULL,
  tour_version INTEGER NOT NULL DEFAULT 1 CHECK (tour_version >= 1),
  step_key TEXT,
  state TEXT NOT NULL DEFAULT 'unseen' CHECK (state IN ('unseen', 'active', 'completed', 'skipped')),
  completed_at TIMESTAMPTZ,
  skipped_at TIMESTAMPTZ,
  last_event_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (membership_id, surface, tour_key, tour_version)
);

CREATE INDEX IF NOT EXISTS idx_onboarding_membership
  ON onboarding_progress (membership_id, surface, state);

-- 3. Organisation optional feature flags and configurable volume limits
CREATE TABLE IF NOT EXISTS org_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL UNIQUE REFERENCES organisations(id) ON DELETE RESTRICT,
  gps_enabled BOOLEAN NOT NULL DEFAULT false,
  finance_enabled BOOLEAN NOT NULL DEFAULT false,
  max_vehicles INTEGER CHECK (max_vehicles IS NULL OR max_vehicles > 0),
  max_drivers INTEGER CHECK (max_drivers IS NULL OR max_drivers > 0),
  max_trips_daily INTEGER CHECK (max_trips_daily IS NULL OR max_trips_daily > 0),
  quota_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  effective_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Immutable versioned quota policies per site
CREATE TABLE IF NOT EXISTS policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE RESTRICT,
  revision INTEGER NOT NULL CHECK (revision >= 1),
  mode TEXT NOT NULL CHECK (mode IN ('rolling', 'fixed')),
  window_days INTEGER NOT NULL DEFAULT 3 CHECK (window_days >= 1 AND window_days <= 30),
  qr_mode TEXT NOT NULL DEFAULT 'both' CHECK (qr_mode IN ('trip', 'vehicle', 'both')),
  calendar_kind TEXT NOT NULL DEFAULT 'all_days' CHECK (calendar_kind IN ('all_days', 'working_days')),
  effective_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_by UUID REFERENCES users(id) ON DELETE RESTRICT,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (site_id, revision)
);

-- 5. Usage counters for configurable volume caps
CREATE TABLE IF NOT EXISTS usage_counters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  metric TEXT NOT NULL CHECK (metric IN ('active_vehicles', 'active_drivers', 'daily_trips')),
  period_key TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, metric, period_key)
);

-- 6. Carrier sublimit cap columns on nominations (nullable for legacy rows, enforced when present)
ALTER TABLE nominations ADD COLUMN IF NOT EXISTS cap_kg BIGINT CHECK (cap_kg IS NULL OR cap_kg > 0);
ALTER TABLE nominations ADD COLUMN IF NOT EXISTS held_kg BIGINT NOT NULL DEFAULT 0 CHECK (held_kg >= 0);
ALTER TABLE nominations ADD COLUMN IF NOT EXISTS lifted_kg BIGINT NOT NULL DEFAULT 0 CHECK (lifted_kg >= 0);
ALTER TABLE nominations ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1;

-- 7. Dual QR pass mode on passes ('trip' or 'vehicle')
ALTER TABLE passes ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'trip' CHECK (mode IN ('trip', 'vehicle'));
ALTER TABLE passes ADD COLUMN IF NOT EXISTS nomination_id UUID REFERENCES nominations(id) ON DELETE RESTRICT;
ALTER TABLE passes ADD COLUMN IF NOT EXISTS vehicle_id UUID REFERENCES vehicles(id) ON DELETE RESTRICT;

-- 8. Manual tare/gross weights and exit verification on visits
ALTER TABLE visits ADD COLUMN IF NOT EXISTS tare_kg BIGINT CHECK (tare_kg IS NULL OR tare_kg >= 0);
ALTER TABLE visits ADD COLUMN IF NOT EXISTS gross_kg BIGINT CHECK (gross_kg IS NULL OR gross_kg > 0);
ALTER TABLE visits ADD COLUMN IF NOT EXISTS exit_gate_id TEXT;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS exit_officer_id UUID REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS exit_at TIMESTAMPTZ;

-- 9. Scan events audit log (never stores raw QR token contents)
CREATE TABLE IF NOT EXISTS scan_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_id UUID REFERENCES passes(id) ON DELETE RESTRICT,
  trip_id UUID REFERENCES trips(id) ON DELETE RESTRICT,
  gate_id TEXT NOT NULL,
  officer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  result_code TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_scan_events_gate_time
  ON scan_events (gate_id, occurred_at DESC);

-- 10. Destination delivery confirmation & dispute workflow
CREATE TABLE IF NOT EXISTS destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id UUID NOT NULL REFERENCES organisations(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  district_code TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL UNIQUE REFERENCES trips(id) ON DELETE RESTRICT,
  reported_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  arrived_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expected_kg BIGINT NOT NULL CHECK (expected_kg > 0),
  received_kg BIGINT NOT NULL CHECK (received_kg >= 0),
  receiver_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  accepted_at TIMESTAMPTZ,
  state TEXT NOT NULL DEFAULT 'awaiting_receipt' CHECK (state IN ('awaiting_receipt', 'delivered', 'disputed')),
  discrepancy_reason TEXT,
  proof_ref TEXT,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS delivery_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES deliveries(id) ON DELETE RESTRICT,
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action TEXT NOT NULL,
  note TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. Scoped sync change log for mobile offline reconciliation
CREATE TABLE IF NOT EXISTS change_log (
  seq BIGSERIAL PRIMARY KEY,
  scope_key TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  action TEXT NOT NULL CHECK (action IN ('upsert', 'delete')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_change_log_scope_seq
  ON change_log (scope_key, seq);
