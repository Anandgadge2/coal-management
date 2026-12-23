-- CoalFlow v3 Migration 004: Prevent duplicate memberships when site_id IS NULL
-- PostgreSQL treats NULL != NULL inside standard UNIQUE constraints.

DELETE FROM memberships m
WHERE m.id NOT IN (
  SELECT DISTINCT ON (
    user_id,
    org_id,
    role,
    COALESCE(site_id, '00000000-0000-0000-0000-000000000000'::uuid)
  ) id
  FROM memberships
  ORDER BY
    user_id,
    org_id,
    role,
    COALESCE(site_id, '00000000-0000-0000-0000-000000000000'::uuid),
    created_at ASC,
    id ASC
)
AND m.id NOT IN (SELECT membership_id FROM onboarding_progress);

CREATE UNIQUE INDEX IF NOT EXISTS idx_memberships_unique_null_site
  ON memberships (user_id, org_id, role)
  WHERE site_id IS NULL;
