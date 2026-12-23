-- Dynamic Roles & Permissions (RBAC) Module
-- Allows creating custom roles and dynamically toggling permissions per role.

CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  home_path TEXT NOT NULL DEFAULT '/profile',
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_key TEXT NOT NULL REFERENCES roles(key) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (role_key, permission_key)
);

-- Allow dynamic custom role keys on memberships by dropping the static CHECK constraint if present.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'memberships'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%role%'
  ) LOOP
    EXECUTE format('ALTER TABLE memberships DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

-- Add optional FK to roles(key) if not already present.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_memberships_role_key'
  ) THEN
    -- Ensure all existing roles exist before adding constraint in case migration runs on populated DB
    INSERT INTO roles (key, name, description, home_path, is_system) VALUES
      ('supplier_officer', 'Supplier Officer', 'Manages monthly coal supply listings and approves buyer requests.', '/supply', true),
      ('buyer', 'Buyer', 'Submits coal lifting requests, monitors allocations and nominates carriers.', '/offers', true),
      ('dispatcher', 'Dispatcher', 'Assigns vehicles and drivers to nominated allocations and manages trip passes.', '/fleet', true),
      ('driver', 'Driver', 'Views assigned trip pass QR and submits private transport incident reports.', '/driver', true),
      ('gate_officer', 'Gate Officer', 'Verifies trip passes online and admits trucks into the mine siding.', '/gate', true),
      ('weigh_operator', 'Weigh Operator', 'Records weighbridge slips and settles net coal weights against holds.', '/weights', true),
      ('supervisor', 'Site Supervisor', 'Oversees queue fairness, gate operations, weighbridge exceptions and reports.', '/queue', true),
      ('case_worker', 'Case Worker', 'Triages and resolves driver incident tickets inside scoped queues.', '/cases', true),
      ('administrator', 'Administrator', 'Full platform administration including dynamic roles, permissions and memberships.', '/settings', true)
    ON CONFLICT (key) DO NOTHING;

    ALTER TABLE memberships
      ADD CONSTRAINT fk_memberships_role_key
      FOREIGN KEY (role) REFERENCES roles(key)
      ON UPDATE CASCADE ON DELETE RESTRICT;
  END IF;
END $$;
