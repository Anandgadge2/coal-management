-- Performance indexes for high-frequency WHERE, JOIN, and ORDER BY paths
-- Safe, idempotent, zero schema or data changes.

-- Supply listings: filter by site/status, sort by newest first
CREATE INDEX IF NOT EXISTS idx_listings_site_status_created
  ON listings (site_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_listings_status_created
  ON listings (status, created_at DESC);

-- Requests: pending count aggregation & strict FCFS queue ordering
CREATE INDEX IF NOT EXISTS idx_requests_listing_state_seq
  ON requests (listing_id, state, seq ASC);

CREATE INDEX IF NOT EXISTS idx_requests_buyer_created
  ON requests (buyer_id, created_at DESC);

-- Allocations: buyer/supplier joins and newest-first listing
CREATE INDEX IF NOT EXISTS idx_allocations_request_created
  ON allocations (request_id, created_at DESC);

-- Quota buckets: fast aggregation per allocation
CREATE INDEX IF NOT EXISTS idx_buckets_allocation_id
  ON buckets (allocation_id);

-- Audit trail: org-scoped recent feed and action filtering
CREATE INDEX IF NOT EXISTS idx_audit_org_created
  ON audit (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_created_desc
  ON audit (created_at DESC);

-- Memberships: fast active lookup per user
CREATE INDEX IF NOT EXISTS idx_memberships_user_active
  ON memberships (user_id, active, created_at ASC);

-- Role permissions: fast array_agg lookup per role
CREATE INDEX IF NOT EXISTS idx_role_permissions_role_key
  ON role_permissions (role_key, permission_key);
