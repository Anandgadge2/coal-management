import crypto from 'node:crypto';
import type { DbClient } from '../src/server/db';
import { computeBucketReleases, getSiteToday, addDays } from '../src/domain/quota';
import { DEFAULT_ROLES, PERMISSION_CATALOG } from '../src/domain/rbac';

export const SEED_IDS = {
  // Organisations
  orgSupplier: '10000000-0000-4000-8000-000000000001',
  orgBuyerVedanta: '10000000-0000-4000-8000-000000000002',
  orgBuyerHindalco: '10000000-0000-4000-8000-000000000003',
  orgTransporter: '10000000-0000-4000-8000-000000000004',
  orgAuthority: '10000000-0000-4000-8000-000000000005',

  // Site
  siteTalcher: '20000000-0000-4000-8000-000000000001',

  // Users
  userSupplier: '30000000-0000-4000-8000-000000000001',
  userBuyerVedanta: '30000000-0000-4000-8000-000000000002',
  userBuyerHindalco: '30000000-0000-4000-8000-000000000003',
  userDispatcher: '30000000-0000-4000-8000-000000000004',
  userDriver: '30000000-0000-4000-8000-000000000005',
  userGate: '30000000-0000-4000-8000-000000000006',
  userWeigh: '30000000-0000-4000-8000-000000000007',
  userSupervisor: '30000000-0000-4000-8000-000000000008',
  userCaseWorker: '30000000-0000-4000-8000-000000000009',
  userAdmin: '30000000-0000-4000-8000-000000000010',

  // Vehicles & Drivers
  vehicle1: '40000000-0000-4000-8000-000000000001',
  vehicle2: '40000000-0000-4000-8000-000000000002',
  driver1: '50000000-0000-4000-8000-000000000001',
  driver2: '50000000-0000-4000-8000-000000000002',

  // Listings, Requests, Allocations
  listingActive: '60000000-0000-4000-8000-000000000001',
  requestVedantaApproved: '70000000-0000-4000-8000-000000000001',
  requestHindalcoPending: '70000000-0000-4000-8000-000000000002',
  allocationVedanta: '80000000-0000-4000-8000-000000000001',
  nomination1: '90000000-0000-4000-8000-000000000001',
  tripPassIssued: 'a0000000-0000-4000-8000-000000000001',
  passActive: 'b0000000-0000-4000-8000-000000000001',
  caseSample: 'c0000000-0000-4000-8000-000000000001',
};

export const DEMO_ACCOUNTS = [
  {
    id: SEED_IDS.userSupplier,
    name: 'Aarav Mishra',
    email: 'supplier@coalflow.demo',
    role: 'supplier_officer',
    orgName: 'Mahanadi Coalfields Ltd (MCL)',
    label: 'Supplier Officer',
  },
  {
    id: SEED_IDS.userBuyerVedanta,
    name: 'Priya Nair',
    email: 'vedanta@coalflow.demo',
    role: 'buyer',
    orgName: 'Vedanta Aluminium Ltd',
    label: 'Buyer (Vedanta)',
  },
  {
    id: SEED_IDS.userBuyerHindalco,
    name: 'Rohan Kulkarni',
    email: 'hindalco@coalflow.demo',
    role: 'buyer',
    orgName: 'Hindalco Industries Ltd',
    label: 'Buyer (Hindalco)',
  },
  {
    id: SEED_IDS.userDispatcher,
    name: 'Vikramjit Das',
    email: 'dispatch@coalflow.demo',
    role: 'dispatcher',
    orgName: 'Kalinga Fleet Logistics',
    label: 'Dispatcher',
  },
  {
    id: SEED_IDS.userDriver,
    name: 'Suresh Swain',
    email: 'driver@coalflow.demo',
    role: 'driver',
    orgName: 'Kalinga Fleet Logistics',
    label: 'Driver',
  },
  {
    id: SEED_IDS.userGate,
    name: 'Manoj Behera',
    email: 'gate@coalflow.demo',
    role: 'gate_officer',
    orgName: 'Mahanadi Coalfields Ltd (MCL)',
    label: 'Gate Officer',
  },
  {
    id: SEED_IDS.userWeigh,
    name: 'Deepak Mohanty',
    email: 'weigh@coalflow.demo',
    role: 'weigh_operator',
    orgName: 'Mahanadi Coalfields Ltd (MCL)',
    label: 'Weigh Operator',
  },
  {
    id: SEED_IDS.userSupervisor,
    name: 'Sunita Patnaik',
    email: 'supervisor@coalflow.demo',
    role: 'supervisor',
    orgName: 'Mahanadi Coalfields Ltd (MCL)',
    label: 'Site Supervisor',
  },
  {
    id: SEED_IDS.userCaseWorker,
    name: 'Ananya Sen',
    email: 'cases@coalflow.demo',
    role: 'case_worker',
    orgName: 'District Liaison & Case Desk',
    label: 'Case Worker',
  },
  {
    id: SEED_IDS.userAdmin,
    name: 'Kiran Deshmukh',
    email: 'admin@coalflow.demo',
    role: 'administrator',
    orgName: 'Mahanadi Coalfields Ltd (MCL)',
    label: 'Administrator',
  },
] as const;

export async function seedRbac(client: DbClient): Promise<void> {
  for (const perm of PERMISSION_CATALOG) {
    await client.query(
      `INSERT INTO permissions (key, module, label, description)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (key) DO UPDATE SET
         module = EXCLUDED.module,
         label = EXCLUDED.label,
         description = EXCLUDED.description`,
      [perm.key, perm.module, perm.label, perm.description],
    );
  }

  for (const role of DEFAULT_ROLES) {
    await client.query(
      `INSERT INTO roles (key, name, description, home_path, is_system)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (key) DO NOTHING`,
      [role.key, role.name, role.description, role.homePath, role.isSystem],
    );

    const existingPerms = await client.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM role_permissions WHERE role_key = $1`,
      [role.key],
    );
    if ((existingPerms.rows[0]?.cnt ?? 0) === 0) {
      for (const permKey of role.permissions) {
        await client.query(
          `INSERT INTO role_permissions (role_key, permission_key)
           VALUES ($1, $2)
           ON CONFLICT (role_key, permission_key) DO NOTHING`,
          [role.key, permKey],
        );
      }
    }
  }
}

export async function seedDatabase(client: DbClient): Promise<void> {
  await seedRbac(client);
  const today = getSiteToday(new Date(), 'Asia/Kolkata');
  const startDay = addDays(today, -3);
  const endDay = addDays(today, 26); // 30-day window so day 4 is today!
  const openAt = new Date(Date.now() - 5 * 86400_000).toISOString();
  const closeAt = new Date(Date.now() + 25 * 86400_000).toISOString();

  // 1. Organisations
  await client.query(
    `INSERT INTO organisations (id, name, kind) VALUES
      ($1, 'Mahanadi Coalfields Ltd (MCL)', 'supplier'),
      ($2, 'Vedanta Aluminium Ltd', 'buyer'),
      ($3, 'Hindalco Industries Ltd', 'buyer'),
      ($4, 'Kalinga Fleet Logistics', 'transporter'),
      ($5, 'District Liaison & Case Desk', 'authority')
    ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.orgSupplier,
      SEED_IDS.orgBuyerVedanta,
      SEED_IDS.orgBuyerHindalco,
      SEED_IDS.orgTransporter,
      SEED_IDS.orgAuthority,
    ],
  );

  // 2. Site
  await client.query(
    `INSERT INTO sites (id, supplier_id, name, code, timezone) VALUES
      ($1, $2, 'Talcher Lingaraj Siding', 'MCL-TAL-01', 'Asia/Kolkata')
    ON CONFLICT (id) DO NOTHING`,
    [SEED_IDS.siteTalcher, SEED_IDS.orgSupplier],
  );

  // 3. Users
  for (const acc of DEMO_ACCOUNTS) {
    await client.query(
      `INSERT INTO users (id, subject, display_name, email) VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO NOTHING`,
      [acc.id, acc.email, acc.name, acc.email],
    );
  }

  // 4. Memberships
  const memberships: Array<[string, string, string, string | null]> = [
    [SEED_IDS.userSupplier, SEED_IDS.orgSupplier, 'supplier_officer', SEED_IDS.siteTalcher],
    [SEED_IDS.userBuyerVedanta, SEED_IDS.orgBuyerVedanta, 'buyer', null],
    [SEED_IDS.userBuyerHindalco, SEED_IDS.orgBuyerHindalco, 'buyer', null],
    [SEED_IDS.userDispatcher, SEED_IDS.orgTransporter, 'dispatcher', null],
    [SEED_IDS.userDriver, SEED_IDS.orgTransporter, 'driver', null],
    [SEED_IDS.userGate, SEED_IDS.orgSupplier, 'gate_officer', SEED_IDS.siteTalcher],
    [SEED_IDS.userWeigh, SEED_IDS.orgSupplier, 'weigh_operator', SEED_IDS.siteTalcher],
    [SEED_IDS.userSupervisor, SEED_IDS.orgSupplier, 'supervisor', SEED_IDS.siteTalcher],
    [SEED_IDS.userCaseWorker, SEED_IDS.orgAuthority, 'case_worker', null],
    [SEED_IDS.userAdmin, SEED_IDS.orgSupplier, 'administrator', SEED_IDS.siteTalcher],
  ];

  for (const [userId, orgId, role, siteId] of memberships) {
    if (siteId === null) {
      await client.query(
        `INSERT INTO memberships (user_id, org_id, role, site_id, active)
         VALUES ($1, $2, $3, NULL, true)
         ON CONFLICT (user_id, org_id, role) WHERE site_id IS NULL DO NOTHING`,
        [userId, orgId, role],
      );
    } else {
      await client.query(
        `INSERT INTO memberships (user_id, org_id, role, site_id, active)
         VALUES ($1, $2, $3, $4, true)
         ON CONFLICT (user_id, org_id, role, site_id) DO NOTHING`,
        [userId, orgId, role, siteId],
      );
    }
  }

  // 5. Vehicles & Drivers
  await client.query(
    `INSERT INTO vehicles (id, carrier_id, plate, normalised_plate, capacity_kg) VALUES
      ($1, $3, 'OD-19-AB-4821', 'OD19AB4821', 25000),
      ($2, $3, 'OD-19-CD-7390', 'OD19CD7390', 30000)
     ON CONFLICT (id) DO NOTHING`,
    [SEED_IDS.vehicle1, SEED_IDS.vehicle2, SEED_IDS.orgTransporter],
  );

  await client.query(
    `INSERT INTO drivers (id, carrier_id, user_id, driver_code, full_name, contact_ref) VALUES
      ($1, $3, $4, 'DRV-KFL-104', 'Suresh Swain', '+91-98610-43210'),
      ($2, $3, NULL, 'DRV-KFL-209', 'Ramesh Majhi', '+91-94370-88120')
     ON CONFLICT (id) DO NOTHING`,
    [SEED_IDS.driver1, SEED_IDS.driver2, SEED_IDS.orgTransporter, SEED_IDS.userDriver],
  );

  // 6. Published Listing (100,000 t = 100,000,000 kg; 300 t approved to Vedanta = 300,000 kg)
  await client.query(
    `INSERT INTO listings (
      id, site_id, grade, open_at, close_at, start_day, end_day,
      total_kg, approved_kg, next_seq, status, policy_version, created_by
    ) VALUES (
      $1, $2, 'G-11 Thermal Coal', $3, $4, $5, $6,
      100000000, 300000, 3, 'published', 'rolling_3d_v1', $7
    ) ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.listingActive,
      SEED_IDS.siteTalcher,
      openAt,
      closeAt,
      startDay,
      endDay,
      SEED_IDS.userSupplier,
    ],
  );

  // 7. Requests (Seq 1 approved for Vedanta 300 t, Seq 2 pending for Hindalco 15,000 t)
  await client.query(
    `INSERT INTO requests (
      id, listing_id, buyer_id, submitted_by, seq, requested_kg, state,
      received_at, reviewer_id, reviewed_at, reason
    ) VALUES
      ($1, $2, $3, $4, 1, 300000, 'approved', $5, $6, $5, 'Within monthly allocation quota'),
      ($7, $2, $8, $9, 2, 15000000, 'pending', $10, NULL, NULL, NULL)
    ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.requestVedantaApproved,
      SEED_IDS.listingActive,
      SEED_IDS.orgBuyerVedanta,
      SEED_IDS.userBuyerVedanta,
      openAt,
      SEED_IDS.userSupplier,
      SEED_IDS.requestHindalcoPending,
      SEED_IDS.orgBuyerHindalco,
      SEED_IDS.userBuyerHindalco,
      new Date(Date.now() - 2 * 3600_000).toISOString(),
    ],
  );

  // 8. Allocation for Vedanta (300,000 kg over 30 days = 10,000 kg/day)
  await client.query(
    `INSERT INTO allocations (
      id, request_id, listing_id, site_id, buyer_id, approved_kg, start_day, end_day, policy_version
    ) VALUES ($1, $2, $3, $4, $5, 300000, $6, $7, 'rolling_3d_v1')
    ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.allocationVedanta,
      SEED_IDS.requestVedantaApproved,
      SEED_IDS.listingActive,
      SEED_IDS.siteTalcher,
      SEED_IDS.orgBuyerVedanta,
      startDay,
      endDay,
    ],
  );

  const buckets = computeBucketReleases(300000, startDay, endDay, 'rolling_3d_v1');
  for (const b of buckets) {
    const res = await client.query<{ id: string }>(
      `INSERT INTO buckets (allocation_id, service_day, expires_on, released_kg)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (allocation_id, service_day) DO NOTHING
       RETURNING id`,
      [SEED_IDS.allocationVedanta, b.serviceDay, b.expiresOn, b.releasedKg],
    );
    if (res.rows[0]?.id) {
      await client.query(
        `INSERT INTO ledger (bucket_id, kind, kg, note) VALUES ($1, 'release', $2, 'Initial allocation release')`,
        [res.rows[0].id, b.releasedKg],
      );
    }
  }

  // 9. Nomination + Sample Trip + Active Pass
  await client.query(
    `INSERT INTO nominations (id, allocation_id, carrier_id, valid_from, valid_to, active, created_by)
     VALUES ($1, $2, $3, $4, $5, true, $6)
     ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.nomination1,
      SEED_IDS.allocationVedanta,
      SEED_IDS.orgTransporter,
      startDay,
      endDay,
      SEED_IDS.userBuyerVedanta,
    ],
  );

  await client.query(
    `INSERT INTO trips (
      id, nomination_id, allocation_id, site_id, vehicle_id, driver_id,
      planned_kg, service_day, state, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, 10000, $7, 'pass_issued', $8)
    ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.tripPassIssued,
      SEED_IDS.nomination1,
      SEED_IDS.allocationVedanta,
      SEED_IDS.siteTalcher,
      SEED_IDS.vehicle1,
      SEED_IDS.driver1,
      today,
      SEED_IDS.userDispatcher,
    ],
  );

  const demoToken = 'CF-DEMO-4821-TAL';
  const tokenDigest = crypto.createHash('sha256').update(demoToken).digest('hex');
  await client.query(
    `INSERT INTO passes (id, trip_id, short_ref, token_digest, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.passActive,
      SEED_IDS.tripPassIssued,
      'CF-4821',
      tokenDigest,
      new Date(Date.now() + 24 * 3600_000).toISOString(),
    ],
  );

  // 10. Sample Case (private to reporter & case worker)
  await client.query(
    `INSERT INTO cases (
      id, ticket_code, trip_id, reporter_id, category, jurisdiction,
      landmark, narrative, owner_queue, status, occurred_at
    ) VALUES (
      $1, 'CASE-1001', $2, $3, 'stoppage',
      'Proposed SP Review Queue (Internal Queue)',
      'NH-55 near Angul Bypass',
      'Local group blocked siding approach road demanding informal transit fee.',
      'sp_review_queue', 'assigned', $4
    ) ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.caseSample,
      SEED_IDS.tripPassIssued,
      SEED_IDS.userDriver,
      new Date(Date.now() - 3 * 3600_000).toISOString(),
    ],
  );

  await client.query(
    `INSERT INTO case_events (case_id, actor_id, action, public_update, private_note, delivery_state)
     SELECT $1, $2, 'created', 'Ticket received and routed to Proposed SP Review Queue.', 'Internal triage: external delivery disabled in pilot.', 'queued'
     WHERE NOT EXISTS (SELECT 1 FROM case_events WHERE case_id = $1)`,
    [SEED_IDS.caseSample, SEED_IDS.userDriver],
  );
}
