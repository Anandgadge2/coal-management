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
  orgBuyerNtpc: '10000000-0000-4000-8000-000000000006',
  orgBuyerJspl: '10000000-0000-4000-8000-000000000007',
  orgTransporterUtkal: '10000000-0000-4000-8000-000000000008',
  orgAssociation: '10000000-0000-4000-8000-000000000009',

  // Sites
  siteTalcher: '20000000-0000-4000-8000-000000000001',
  siteHingula: '20000000-0000-4000-8000-000000000002',
  siteIbValley: '20000000-0000-4000-8000-000000000003',
  siteLakhanpur: '20000000-0000-4000-8000-000000000004',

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
  vehicle3: '40000000-0000-4000-8000-000000000003',
  vehicle4: '40000000-0000-4000-8000-000000000004',
  vehicle5: '40000000-0000-4000-8000-000000000005',
  vehicle6: '40000000-0000-4000-8000-000000000006',
  vehicle7: '40000000-0000-4000-8000-000000000007',
  vehicle8: '40000000-0000-4000-8000-000000000008',
  vehicle9: '40000000-0000-4000-8000-000000000009',
  vehicle10: '40000000-0000-4000-8000-000000000010',

  driver1: '50000000-0000-4000-8000-000000000001',
  driver2: '50000000-0000-4000-8000-000000000002',
  driver3: '50000000-0000-4000-8000-000000000003',
  driver4: '50000000-0000-4000-8000-000000000004',
  driver5: '50000000-0000-4000-8000-000000000005',
  driver6: '50000000-0000-4000-8000-000000000006',
  driver7: '50000000-0000-4000-8000-000000000007',
  driver8: '50000000-0000-4000-8000-000000000008',
  driver9: '50000000-0000-4000-8000-000000000009',
  driver10: '50000000-0000-4000-8000-000000000010',

  // Listings, Requests, Allocations
  listingActive: '60000000-0000-4000-8000-000000000001',
  listingHingula: '60000000-0000-4000-8000-000000000002',
  listingIbValley: '60000000-0000-4000-8000-000000000003',
  listingLakhanpur: '60000000-0000-4000-8000-000000000004',
  listingTalcherDraft: '60000000-0000-4000-8000-000000000005',
  listingHingulaClosed: '60000000-0000-4000-8000-000000000006',

  requestVedantaApproved: '70000000-0000-4000-8000-000000000001',
  requestHindalcoPending: '70000000-0000-4000-8000-000000000002',
  requestNtpcApproved: '70000000-0000-4000-8000-000000000003',
  requestJsplApproved: '70000000-0000-4000-8000-000000000004',
  requestHindalcoApproved: '70000000-0000-4000-8000-000000000005',
  requestVedantaIbApproved: '70000000-0000-4000-8000-000000000006',
  requestNtpcLakPending: '70000000-0000-4000-8000-000000000007',
  requestJsplRejected: '70000000-0000-4000-8000-000000000008',
  requestVedantaHistApproved: '70000000-0000-4000-8000-000000000009',

  allocationVedanta: '80000000-0000-4000-8000-000000000001',
  allocationNtpcHingula: '80000000-0000-4000-8000-000000000002',
  allocationJsplHingula: '80000000-0000-4000-8000-000000000003',
  allocationHindalcoIb: '80000000-0000-4000-8000-000000000004',
  allocationVedantaIb: '80000000-0000-4000-8000-000000000005',
  allocationVedantaHist: '80000000-0000-4000-8000-000000000006',

  nomination1: '90000000-0000-4000-8000-000000000001',
  nomination2: '90000000-0000-4000-8000-000000000002',
  nomination3: '90000000-0000-4000-8000-000000000003',
  nomination4: '90000000-0000-4000-8000-000000000004',
  nomination5: '90000000-0000-4000-8000-000000000005',
  nomination6: '90000000-0000-4000-8000-000000000006',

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
      ($5, 'District Liaison & Case Desk', 'authority'),
      ($6, 'NTPC Talcher Kaniha TPS', 'buyer'),
      ($7, 'Jindal Steel & Power (Angul)', 'buyer'),
      ($8, 'Utkal Bulk Haulage Pvt Ltd', 'transporter'),
      ($9, 'Odisha Coal Transporters Association', 'transporter')
    ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.orgSupplier,
      SEED_IDS.orgBuyerVedanta,
      SEED_IDS.orgBuyerHindalco,
      SEED_IDS.orgTransporter,
      SEED_IDS.orgAuthority,
      SEED_IDS.orgBuyerNtpc,
      SEED_IDS.orgBuyerJspl,
      SEED_IDS.orgTransporterUtkal,
      SEED_IDS.orgAssociation,
    ],
  );

  // 2. Sites
  await client.query(
    `INSERT INTO sites (id, supplier_id, name, code, timezone) VALUES
      ($1, $5, 'Talcher Lingaraj Siding', 'MCL-TAL-01', 'Asia/Kolkata'),
      ($2, $5, 'Hingula OCP Siding', 'MCL-HIN-02', 'Asia/Kolkata'),
      ($3, $5, 'IB Valley Siding No. 3', 'MCL-IBV-03', 'Asia/Kolkata'),
      ($4, $5, 'Lakhanpur Gate 2', 'MCL-LAK-04', 'Asia/Kolkata')
    ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.siteTalcher,
      SEED_IDS.siteHingula,
      SEED_IDS.siteIbValley,
      SEED_IDS.siteLakhanpur,
      SEED_IDS.orgSupplier,
    ],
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

  // =========================================================================
  // 11. Extended Realistic Operational Seed Data (Idempotent)
  // =========================================================================

  // Secondary site memberships for MCL staff so multi-site filtering works cleanly
  const extraSites = [SEED_IDS.siteHingula, SEED_IDS.siteIbValley, SEED_IDS.siteLakhanpur];
  for (const sId of extraSites) {
    for (const [uId, role] of [
      [SEED_IDS.userSupplier, 'supplier_officer'],
      [SEED_IDS.userGate, 'gate_officer'],
      [SEED_IDS.userWeigh, 'weigh_operator'],
      [SEED_IDS.userSupervisor, 'supervisor'],
      [SEED_IDS.userAdmin, 'administrator'],
    ] as const) {
      await client.query(
        `INSERT INTO memberships (user_id, org_id, role, site_id, active)
         VALUES ($1, $2, $3, $4, true)
         ON CONFLICT (user_id, org_id, role, site_id) DO NOTHING`,
        [uId, SEED_IDS.orgSupplier, role, sId],
      );
    }
  }

  // Extra Vehicles (10 total)
  await client.query(
    `INSERT INTO vehicles (id, carrier_id, plate, normalised_plate, capacity_kg) VALUES
      ($1, $9, 'OD-14-EF-2214', 'OD14EF2214', 25000),
      ($2, $9, 'OD-14-GH-5582', 'OD14GH5582', 28000),
      ($3, $9, 'OD-04-JK-9031', 'OD04JK9031', 30000),
      ($4, $9, 'OD-09-LM-1147', 'OD09LM1147', 22000),
      ($5, $10, 'OD-19-NP-6640', 'OD19NP6640', 32000),
      ($6, $10, 'OD-19-QR-8125', 'OD19QR8125', 30000),
      ($7, $10, 'OD-02-ST-3398', 'OD02ST3398', 25000),
      ($8, $10, 'OD-15-UV-7703', 'OD15UV7703', 35000)
     ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.vehicle3,
      SEED_IDS.vehicle4,
      SEED_IDS.vehicle5,
      SEED_IDS.vehicle6,
      SEED_IDS.vehicle7,
      SEED_IDS.vehicle8,
      SEED_IDS.vehicle9,
      SEED_IDS.vehicle10,
      SEED_IDS.orgTransporter,
      SEED_IDS.orgTransporterUtkal,
    ],
  );

  // Extra Drivers (10 total)
  await client.query(
    `INSERT INTO drivers (id, carrier_id, user_id, driver_code, full_name, contact_ref) VALUES
      ($1, $9, NULL, 'DRV-KFL-312', 'Bijay Rout', '+91-94371-22410'),
      ($2, $9, NULL, 'DRV-KFL-418', 'Prakash Sahoo', '+91-99370-51822'),
      ($3, $9, NULL, 'DRV-KFL-505', 'Debasis Nayak', '+91-98612-77401'),
      ($4, $9, NULL, 'DRV-KFL-619', 'Santosh Panda', '+91-94380-11934'),
      ($5, $10, NULL, 'DRV-UBH-101', 'Niranjan Jena', '+91-93372-44019'),
      ($6, $10, NULL, 'DRV-UBH-204', 'Kailash Barik', '+91-94375-66812'),
      ($7, $10, NULL, 'DRV-UBH-307', 'Mahesh Tripathy', '+91-98615-30291'),
      ($8, $10, NULL, 'DRV-UBH-411', 'Ranjan Pradhan', '+91-99382-71055')
     ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.driver3,
      SEED_IDS.driver4,
      SEED_IDS.driver5,
      SEED_IDS.driver6,
      SEED_IDS.driver7,
      SEED_IDS.driver8,
      SEED_IDS.driver9,
      SEED_IDS.driver10,
      SEED_IDS.orgTransporter,
      SEED_IDS.orgTransporterUtkal,
    ],
  );

  // Monthly Schedules & Incremental E-Auction Awards
  const currentMonth = today.slice(0, 7);
  const schedHingula = 'd1000000-0000-4000-8000-000000000001';
  const schedIbValley = 'd1000000-0000-4000-8000-000000000002';
  const schedLakhanpur = 'd1000000-0000-4000-8000-000000000003';

  for (const s of [
    { id: schedHingula, siteId: SEED_IDS.siteHingula, grade: 'G-10 Thermal Coal', kg: 85_000_000, status: 'approved' },
    { id: schedIbValley, siteId: SEED_IDS.siteIbValley, grade: 'G-12 Thermal Coal', kg: 120_000_000, status: 'approved' },
    { id: schedLakhanpur, siteId: SEED_IDS.siteLakhanpur, grade: 'G-13 Washed Coal', kg: 60_000_000, status: 'draft' },
  ]) {
    await client.query(
      `INSERT INTO monthly_schedules (id, site_id, grade_code, month, scheduled_kg, status, approved_by)
       SELECT $1, $2, $3, $4, $5, $6, $7
       WHERE NOT EXISTS (
         SELECT 1 FROM monthly_schedules WHERE id = $1
         UNION ALL
         SELECT 1 FROM monthly_schedules WHERE site_id = $2 AND grade_code = $3 AND month = $4 AND status <> 'draft' AND $6 <> 'draft'
       )`,
      [
        s.id,
        s.siteId,
        s.grade,
        currentMonth,
        s.kg,
        s.status,
        s.status === 'draft' ? null : SEED_IDS.userSupplier,
      ],
    );
  }

  // Only insert awards whose schedule_id actually exists
  const awards: Array<[string, string, string, number, string]> = [
    ['d2000000-0000-4000-8000-000000000001', schedHingula, 'EA-MCL-2026-0412', 18_000_000, 'LOT-HIN-101'],
    ['d2000000-0000-4000-8000-000000000002', schedHingula, 'EA-MCL-2026-0419', 12_000_000, 'LOT-HIN-102'],
    ['d2000000-0000-4000-8000-000000000003', schedIbValley, 'EA-MCL-2026-0435', 22_500_000, 'LOT-IBV-204'],
    ['d2000000-0000-4000-8000-000000000004', schedIbValley, 'EA-MCL-2026-0441', 15_000_000, 'LOT-IBV-208'],
  ];
  for (const [id, scheduleId, ref, kg, proof] of awards) {
    await client.query(
      `INSERT INTO auction_awards (id, schedule_id, award_ref, kg, proof_ref, incremental)
       SELECT $1, $2, $3, $4, $5, true
       WHERE EXISTS (SELECT 1 FROM monthly_schedules WHERE id = $2)
       ON CONFLICT (id) DO NOTHING`,
      [id, scheduleId, ref, kg, proof],
    );
  }

  // Additional Supply Listings across sites, grades & policies
  const histStart = addDays(today, -38);
  const histEnd = addDays(today, -9);
  const histOpen = new Date(Date.now() - 42 * 86400_000).toISOString();
  const histClose = new Date(Date.now() - 10 * 86400_000).toISOString();
  const nextStart = addDays(today, 27);
  const nextEnd = addDays(today, 56);
  const nextOpen = new Date(Date.now() + 10 * 86400_000).toISOString();
  const nextClose = new Date(Date.now() + 45 * 86400_000).toISOString();

  await client.query(
    `INSERT INTO listings (
      id, site_id, grade, open_at, close_at, start_day, end_day,
      total_kg, approved_kg, next_seq, status, policy_version, created_by
    ) VALUES
      ($1, $6, 'G-10 Thermal Coal', $10, $11, $12, $13, 85000000, 1200000, 4, 'published', 'rolling_3d_v1', $18),
      ($2, $7, 'G-12 Thermal Coal', $10, $11, $12, $13, 120000000, 1500000, 3, 'published', 'fixed_3d_v1', $18),
      ($3, $8, 'G-13 Washed Coal', $10, $11, $12, $13, 60000000, 0, 2, 'published', 'rolling_3d_v1', $18),
      ($4, $9, 'G-11 Thermal Coal', $14, $15, $16, $17, 75000000, 0, 1, 'draft', 'rolling_3d_v1', $18),
      ($5, $6, 'G-12 Thermal Coal', $19, $20, $21, $22, 50000000, 600000, 2, 'closed', 'rolling_3d_v1', $18)
     ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.listingHingula,
      SEED_IDS.listingIbValley,
      SEED_IDS.listingLakhanpur,
      SEED_IDS.listingTalcherDraft,
      SEED_IDS.listingHingulaClosed,
      SEED_IDS.siteHingula,
      SEED_IDS.siteIbValley,
      SEED_IDS.siteLakhanpur,
      SEED_IDS.siteTalcher,
      openAt,
      closeAt,
      startDay,
      endDay,
      nextOpen,
      nextClose,
      nextStart,
      nextEnd,
      SEED_IDS.userSupplier,
      histOpen,
      histClose,
      histStart,
      histEnd,
    ],
  );

  // Additional FCFS Requests (approved, pending, rejected)
  const hrsAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
  await client.query(
    `INSERT INTO requests (
      id, listing_id, buyer_id, submitted_by, seq, requested_kg, state,
      received_at, reviewer_id, reviewed_at, reason
    ) VALUES
      ($1, $8, $12, $15, 1, 600000, 'approved', $18, $17, $19, 'Verified linkage entitlement for Kaniha TPS'),
      ($2, $8, $13, $15, 2, 600000, 'approved', $20, $17, $21, 'Approved under Q4 captive power quota'),
      ($3, $8, $13, $15, 3, 2500000, 'rejected', $22, $17, $23, 'Duplicate request overlapping approved allocation'),
      ($4, $9, $14, $16, 1, 900000, 'approved', $18, $17, $19, 'Fixed 3-day schedule confirmed'),
      ($5, $9, $11, $15, 2, 600000, 'approved', $20, $17, $21, 'Smelter blending grade approved'),
      ($6, $10, $12, $15, 1, 450000, 'pending', $24, NULL, NULL, NULL),
      ($7, $25, $11, $15, 1, 600000, 'approved', $26, $17, $26, 'Closed historical month allocation')
     ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.requestNtpcApproved,
      SEED_IDS.requestJsplApproved,
      SEED_IDS.requestJsplRejected,
      SEED_IDS.requestHindalcoApproved,
      SEED_IDS.requestVedantaIbApproved,
      SEED_IDS.requestNtpcLakPending,
      SEED_IDS.requestVedantaHistApproved,
      SEED_IDS.listingHingula,
      SEED_IDS.listingIbValley,
      SEED_IDS.listingLakhanpur,
      SEED_IDS.orgBuyerVedanta,
      SEED_IDS.orgBuyerNtpc,
      SEED_IDS.orgBuyerJspl,
      SEED_IDS.orgBuyerHindalco,
      SEED_IDS.userBuyerVedanta,
      SEED_IDS.userBuyerHindalco,
      SEED_IDS.userSupplier,
      hrsAgo(96),
      hrsAgo(90),
      hrsAgo(72),
      hrsAgo(68),
      hrsAgo(54),
      hrsAgo(50),
      hrsAgo(4),
      SEED_IDS.listingHingulaClosed,
      histOpen,
    ],
  );

  // Additional Allocations + Exact Integer-kg Daily Buckets + Ledger Releases
  const newAllocations = [
    {
      id: SEED_IDS.allocationNtpcHingula,
      requestId: SEED_IDS.requestNtpcApproved,
      listingId: SEED_IDS.listingHingula,
      siteId: SEED_IDS.siteHingula,
      buyerId: SEED_IDS.orgBuyerNtpc,
      kg: 600000,
      start: startDay,
      end: endDay,
      policy: 'rolling_3d_v1' as const,
    },
    {
      id: SEED_IDS.allocationJsplHingula,
      requestId: SEED_IDS.requestJsplApproved,
      listingId: SEED_IDS.listingHingula,
      siteId: SEED_IDS.siteHingula,
      buyerId: SEED_IDS.orgBuyerJspl,
      kg: 600000,
      start: startDay,
      end: endDay,
      policy: 'rolling_3d_v1' as const,
    },
    {
      id: SEED_IDS.allocationHindalcoIb,
      requestId: SEED_IDS.requestHindalcoApproved,
      listingId: SEED_IDS.listingIbValley,
      siteId: SEED_IDS.siteIbValley,
      buyerId: SEED_IDS.orgBuyerHindalco,
      kg: 900000,
      start: startDay,
      end: endDay,
      policy: 'fixed_3d_v1' as const,
    },
    {
      id: SEED_IDS.allocationVedantaIb,
      requestId: SEED_IDS.requestVedantaIbApproved,
      listingId: SEED_IDS.listingIbValley,
      siteId: SEED_IDS.siteIbValley,
      buyerId: SEED_IDS.orgBuyerVedanta,
      kg: 600000,
      start: startDay,
      end: endDay,
      policy: 'fixed_3d_v1' as const,
    },
    {
      id: SEED_IDS.allocationVedantaHist,
      requestId: SEED_IDS.requestVedantaHistApproved,
      listingId: SEED_IDS.listingHingulaClosed,
      siteId: SEED_IDS.siteHingula,
      buyerId: SEED_IDS.orgBuyerVedanta,
      kg: 600000,
      start: histStart,
      end: histEnd,
      policy: 'rolling_3d_v1' as const,
    },
  ];

  for (const a of newAllocations) {
    await client.query(
      `INSERT INTO allocations (
        id, request_id, listing_id, site_id, buyer_id, approved_kg, start_day, end_day, policy_version
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (id) DO NOTHING`,
      [a.id, a.requestId, a.listingId, a.siteId, a.buyerId, a.kg, a.start, a.end, a.policy],
    );

    const bList = computeBucketReleases(a.kg, a.start, a.end, a.policy);
    if (bList.length > 0) {
      const inserted = await client.query<{ id: string; released_kg: string }>(
        `INSERT INTO buckets (allocation_id, service_day, expires_on, released_kg)
         SELECT $1, d::date, e::date, r::bigint
         FROM unnest($2::text[], $3::text[], $4::bigint[]) AS t(d, e, r)
         ON CONFLICT (allocation_id, service_day) DO NOTHING
         RETURNING id, released_kg::text`,
        [
          a.id,
          bList.map((b) => b.serviceDay),
          bList.map((b) => b.expiresOn),
          bList.map((b) => b.releasedKg),
        ],
      );
      if (inserted.rows.length > 0) {
        await client.query(
          `INSERT INTO ledger (bucket_id, kind, kg, note)
           SELECT b_id::uuid, 'release', kg_val::bigint, 'Initial allocation release'
           FROM unnest($1::text[], $2::bigint[]) AS t(b_id, kg_val)`,
          [
            inserted.rows.map((r) => r.id),
            inserted.rows.map((r) => Number(r.released_kg)),
          ],
        );
      }
    }
  }

  // Additional Nominations (with carrier sublimit caps)
  await client.query(
    `INSERT INTO nominations (id, allocation_id, carrier_id, valid_from, valid_to, active, created_by, cap_kg, held_kg, lifted_kg) VALUES
      ($1, $6, $10, $12, $13, true, $14, 400000, 0, 24850),
      ($2, $7, $11, $12, $13, true, $14, 350000, 18000, 19400),
      ($3, $8, $10, $12, $13, true, $15, 500000, 0, 29120),
      ($4, $9, $11, $12, $13, true, $14, 400000, 0, 22450),
      ($5, $16, $10, $17, $18, true, $14, 600000, 0, 48300)
     ON CONFLICT (id) DO NOTHING`,
    [
      SEED_IDS.nomination2,
      SEED_IDS.nomination3,
      SEED_IDS.nomination4,
      SEED_IDS.nomination5,
      SEED_IDS.nomination6,
      SEED_IDS.allocationNtpcHingula,
      SEED_IDS.allocationJsplHingula,
      SEED_IDS.allocationHindalcoIb,
      SEED_IDS.allocationVedantaIb,
      SEED_IDS.orgTransporter,
      SEED_IDS.orgTransporterUtkal,
      startDay,
      endDay,
      SEED_IDS.userBuyerVedanta,
      SEED_IDS.userBuyerHindalco,
      SEED_IDS.allocationVedantaHist,
      histStart,
      histEnd,
    ],
  );

  // Additional Trips (respecting idx_trips_active_vehicle: vehicles 2..6 used once each in active states)
  const tripCompleted1 = 'a0000000-0000-4000-8000-000000000002';
  const tripCompleted2 = 'a0000000-0000-4000-8000-000000000003';
  const tripCompleted3 = 'a0000000-0000-4000-8000-000000000004';
  const tripCompleted4 = 'a0000000-0000-4000-8000-000000000005';
  const tripAdmitted1 = 'a0000000-0000-4000-8000-000000000006';
  const tripPassIssued2 = 'a0000000-0000-4000-8000-000000000007';
  const tripAssigned1 = 'a0000000-0000-4000-8000-000000000008';
  const tripException1 = 'a0000000-0000-4000-8000-000000000009';
  const tripCancelled1 = 'a0000000-0000-4000-8000-000000000010';
  const tripCompleted5 = 'a0000000-0000-4000-8000-000000000011';

  const tripRows: Array<[string, string, string, string, string, string, number, string, string]> = [
    [tripCompleted1, SEED_IDS.nomination2, SEED_IDS.allocationNtpcHingula, SEED_IDS.siteHingula, SEED_IDS.vehicle2, SEED_IDS.driver2, 25000, addDays(today, -2), 'completed'],
    [tripCompleted2, SEED_IDS.nomination4, SEED_IDS.allocationHindalcoIb, SEED_IDS.siteIbValley, SEED_IDS.vehicle3, SEED_IDS.driver3, 29000, addDays(today, -2), 'completed'],
    [tripCompleted3, SEED_IDS.nomination5, SEED_IDS.allocationVedantaIb, SEED_IDS.siteIbValley, SEED_IDS.vehicle7, SEED_IDS.driver7, 23000, addDays(today, -1), 'completed'],
    [tripCompleted4, SEED_IDS.nomination3, SEED_IDS.allocationJsplHingula, SEED_IDS.siteHingula, SEED_IDS.vehicle8, SEED_IDS.driver8, 20000, addDays(today, -1), 'completed'],
    [tripCompleted5, SEED_IDS.nomination6, SEED_IDS.allocationVedantaHist, SEED_IDS.siteHingula, SEED_IDS.vehicle9, SEED_IDS.driver9, 25000, addDays(today, -12), 'completed'],
    [tripAdmitted1, SEED_IDS.nomination3, SEED_IDS.allocationJsplHingula, SEED_IDS.siteHingula, SEED_IDS.vehicle4, SEED_IDS.driver4, 18000, today, 'admitted'],
    [tripPassIssued2, SEED_IDS.nomination4, SEED_IDS.allocationHindalcoIb, SEED_IDS.siteIbValley, SEED_IDS.vehicle5, SEED_IDS.driver5, 28000, today, 'pass_issued'],
    [tripAssigned1, SEED_IDS.nomination2, SEED_IDS.allocationNtpcHingula, SEED_IDS.siteHingula, SEED_IDS.vehicle6, SEED_IDS.driver6, 22000, addDays(today, 1), 'assigned'],
    [tripException1, SEED_IDS.nomination5, SEED_IDS.allocationVedantaIb, SEED_IDS.siteIbValley, SEED_IDS.vehicle10, SEED_IDS.driver10, 30000, addDays(today, -1), 'exception'],
    [tripCancelled1, SEED_IDS.nomination1, SEED_IDS.allocationVedanta, SEED_IDS.siteTalcher, SEED_IDS.vehicle2, SEED_IDS.driver2, 10000, addDays(today, -3), 'cancelled'],
  ];

  for (const [id, nomId, allocId, siteId, vehId, drvId, plannedKg, sDay, state] of tripRows) {
    await client.query(
      `INSERT INTO trips (
        id, nomination_id, allocation_id, site_id, vehicle_id, driver_id,
        planned_kg, service_day, state, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (id) DO NOTHING`,
      [id, nomId, allocId, siteId, vehId, drvId, plannedKg, sDay, state, SEED_IDS.userDispatcher],
    );
  }

  // Passes for completed/admitted/pass_issued trips
  const passDefs: Array<[string, string, string, string, boolean]> = [
    ['b0000000-0000-4000-8000-000000000002', tripCompleted1, 'CF-7390', 'CF-DEMO-7390-HIN', true],
    ['b0000000-0000-4000-8000-000000000003', tripCompleted2, 'CF-2214', 'CF-DEMO-2214-IBV', true],
    ['b0000000-0000-4000-8000-000000000004', tripCompleted3, 'CF-6640', 'CF-DEMO-6640-IBV', true],
    ['b0000000-0000-4000-8000-000000000005', tripCompleted4, 'CF-8125', 'CF-DEMO-8125-HIN', true],
    ['b0000000-0000-4000-8000-000000000006', tripAdmitted1, 'CF-5582', 'CF-DEMO-5582-HIN', true],
    ['b0000000-0000-4000-8000-000000000007', tripPassIssued2, 'CF-9031', 'CF-DEMO-9031-IBV', false],
  ];
  for (const [id, tripId, shortRef, rawToken, consumed] of passDefs) {
    const digest = crypto.createHash('sha256').update(rawToken).digest('hex');
    await client.query(
      `INSERT INTO passes (id, trip_id, short_ref, token_digest, expires_at, consumed_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO NOTHING`,
      [
        id,
        tripId,
        shortRef,
        digest,
        new Date(Date.now() + 24 * 3600_000).toISOString(),
        consumed ? hrsAgo(6) : null,
      ],
    );
  }

  // Visits (Weighbridge Slips + Gate Holds)
  const visitDefs: Array<{
    id: string;
    tripId: string;
    siteId: string;
    gateId: string;
    admittedDay: string;
    reservedKg: number;
    slipRef: string | null;
    tareKg: number | null;
    grossKg: number | null;
    netKg: number | null;
    exitGate: string | null;
    exceptionReason: string | null;
  }> = [
    {
      id: 'e1000000-0000-4000-8000-000000000001',
      tripId: tripCompleted1,
      siteId: SEED_IDS.siteHingula,
      gateId: 'HIN-GATE-1',
      admittedDay: addDays(today, -2),
      reservedKg: 25000,
      slipRef: 'WB-HIN-2612-101',
      tareKg: 11200,
      grossKg: 36050,
      netKg: 24850,
      exitGate: 'HIN-EXIT-1',
      exceptionReason: null,
    },
    {
      id: 'e1000000-0000-4000-8000-000000000002',
      tripId: tripCompleted2,
      siteId: SEED_IDS.siteIbValley,
      gateId: 'IBV-GATE-2',
      admittedDay: addDays(today, -2),
      reservedKg: 29000,
      slipRef: 'WB-IBV-2612-204',
      tareKg: 12150,
      grossKg: 41270,
      netKg: 29120,
      exitGate: 'IBV-EXIT-1',
      exceptionReason: null,
    },
    {
      id: 'e1000000-0000-4000-8000-000000000003',
      tripId: tripCompleted3,
      siteId: SEED_IDS.siteIbValley,
      gateId: 'IBV-GATE-1',
      admittedDay: addDays(today, -1),
      reservedKg: 23000,
      slipRef: 'WB-IBV-2612-211',
      tareKg: 10900,
      grossKg: 33350,
      netKg: 22450,
      exitGate: 'IBV-EXIT-1',
      exceptionReason: null,
    },
    {
      id: 'e1000000-0000-4000-8000-000000000004',
      tripId: tripCompleted4,
      siteId: SEED_IDS.siteHingula,
      gateId: 'HIN-GATE-1',
      admittedDay: addDays(today, -1),
      reservedKg: 20000,
      slipRef: 'WB-HIN-2612-118',
      tareKg: 10400,
      grossKg: 29800,
      netKg: 19400,
      exitGate: 'HIN-EXIT-1',
      exceptionReason: null,
    },
    {
      id: 'e1000000-0000-4000-8000-000000000005',
      tripId: tripCompleted5,
      siteId: SEED_IDS.siteHingula,
      gateId: 'HIN-GATE-2',
      admittedDay: addDays(today, -12),
      reservedKg: 25000,
      slipRef: 'WB-HIN-2612-042',
      tareKg: 11100,
      grossKg: 35900,
      netKg: 24800,
      exitGate: 'HIN-EXIT-2',
      exceptionReason: null,
    },
    {
      id: 'e1000000-0000-4000-8000-000000000006',
      tripId: tripAdmitted1,
      siteId: SEED_IDS.siteHingula,
      gateId: 'HIN-GATE-1',
      admittedDay: today,
      reservedKg: 18000,
      slipRef: null,
      tareKg: 9850,
      grossKg: null,
      netKg: null,
      exitGate: null,
      exceptionReason: null,
    },
    {
      id: 'e1000000-0000-4000-8000-000000000007',
      tripId: tripException1,
      siteId: SEED_IDS.siteIbValley,
      gateId: 'IBV-GATE-2',
      admittedDay: addDays(today, -1),
      reservedKg: 30000,
      slipRef: 'WB-IBV-2612-219',
      tareKg: 12400,
      grossKg: 43040,
      netKg: 30640,
      exitGate: null,
      exceptionReason: 'Excess net weight (+640 kg) above planned allocation tolerance',
    },
  ];

  for (const v of visitDefs) {
    await client.query(
      `INSERT INTO visits (
        id, trip_id, site_id, gate_id, officer_id, admitted_at, admitted_site_day,
        reserved_kg, slip_ref, tare_kg, gross_kg, net_kg, posted_at, weigh_operator_id,
        exit_gate_id, exit_officer_id, exit_at, exception_reason
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      ON CONFLICT (id) DO NOTHING`,
      [
        v.id,
        v.tripId,
        v.siteId,
        v.gateId,
        SEED_IDS.userGate,
        hrsAgo(18),
        v.admittedDay,
        v.reservedKg,
        v.slipRef,
        v.tareKg,
        v.grossKg,
        v.netKg,
        v.netKg !== null ? hrsAgo(14) : null,
        v.netKg !== null ? SEED_IDS.userWeigh : null,
        v.exitGate,
        v.exitGate ? SEED_IDS.userGate : null,
        v.exitGate ? hrsAgo(13) : null,
        v.exceptionReason,
      ],
    );
  }

  // Operational Exceptions (4 realistic items)
  await client.query(
    `INSERT INTO exceptions (id, allocation_id, trip_id, kind, reason, state, opened_by, resolved_by, resolution_note) VALUES
      ($1, $5, $8, 'excess_weight', 'Gross weighment exceeded planned 30,000 kg tolerance by +640 kg at Weighbridge-2.', 'open', $10, NULL, NULL),
      ($2, $6, $9, 'cutoff_delay', 'Truck entered gate 18 minutes after slot cutoff due to NH-55 rail crossing congestion.', 'in_review', $11, NULL, NULL),
      ($3, $7, $8, 'slip_discrepancy', 'Duplicate slip reference WB-IBV-2612-204 entered during shift handover; reconciled against ledger.', 'resolved', $10, $12, 'Voided draft entry; primary slip confirmed.'),
      ($4, $6, $9, 'plate_mismatch', 'OCR flagged OD-19-KL-5582 due to mud on front bumper; physical plate matched OD-14-GH-5582.', 'dismissed', $11, $12, 'Visual gate verification completed.')
     ON CONFLICT (id) DO NOTHING`,
    [
      'f1000000-0000-4000-8000-000000000001',
      'f1000000-0000-4000-8000-000000000002',
      'f1000000-0000-4000-8000-000000000003',
      'f1000000-0000-4000-8000-000000000004',
      SEED_IDS.allocationVedantaIb,
      SEED_IDS.allocationJsplHingula,
      SEED_IDS.allocationHindalcoIb,
      tripException1,
      tripAdmitted1,
      SEED_IDS.userWeigh,
      SEED_IDS.userGate,
      SEED_IDS.userSupervisor,
    ],
  );

  // Destinations & Deliveries
  const destVedanta = 'f2000000-0000-4000-8000-000000000001';
  const destHindalco = 'f2000000-0000-4000-8000-000000000002';
  const destNtpc = 'f2000000-0000-4000-8000-000000000003';
  const destJspl = 'f2000000-0000-4000-8000-000000000004';

  await client.query(
    `INSERT INTO destinations (id, buyer_id, name, address, district_code) VALUES
      ($1, $5, 'Vedanta Jharsuguda Smelter', 'Bhurkhamunda Industrial Area, Jharsuguda, Odisha 768201', 'OD-JSG'),
      ($2, $6, 'Hindalco Hirakud Plant', 'Hirakud Industrial Estate, Sambalpur, Odisha 768016', 'OD-SBP'),
      ($3, $7, 'NTPC Kaniha STPS', 'Deepashikha, Kaniha, Angul, Odisha 759117', 'OD-ANG'),
      ($4, $8, 'JSPL Angul CPP', 'Chhendipada Road, Nisha, Angul, Odisha 759111', 'OD-ANG')
     ON CONFLICT (id) DO NOTHING`,
    [
      destVedanta,
      destHindalco,
      destNtpc,
      destJspl,
      SEED_IDS.orgBuyerVedanta,
      SEED_IDS.orgBuyerHindalco,
      SEED_IDS.orgBuyerNtpc,
      SEED_IDS.orgBuyerJspl,
    ],
  );

  await client.query(
    `INSERT INTO deliveries (id, trip_id, reported_by, arrived_at, expected_kg, received_kg, receiver_id, accepted_at, state, discrepancy_reason, proof_ref) VALUES
      ('f3000000-0000-4000-8000-000000000001', $1, $5, $8, 24850, 24850, $6, $9, 'delivered', NULL, 'GRN-NTPC-2612-881'),
      ('f3000000-0000-4000-8000-000000000002', $2, $5, $8, 29120, 29080, $7, $9, 'delivered', NULL, 'GRN-HAL-2612-412'),
      ('f3000000-0000-4000-8000-000000000003', $3, $5, $10, 22450, 21900, $6, NULL, 'disputed', 'Moisture & transit loss variance of 550 kg reported at plant gate', 'GRN-VDL-2612-907'),
      ('f3000000-0000-4000-8000-000000000004', $4, $5, $11, 19400, 0, NULL, NULL, 'awaiting_receipt', NULL, NULL)
     ON CONFLICT (id) DO NOTHING`,
    [
      tripCompleted1,
      tripCompleted2,
      tripCompleted3,
      tripCompleted4,
      SEED_IDS.userDriver,
      SEED_IDS.userBuyerVedanta,
      SEED_IDS.userBuyerHindalco,
      hrsAgo(30),
      hrsAgo(28),
      hrsAgo(10),
      hrsAgo(2),
    ],
  );

  // Queue Pool, Reporting Points, Transport Bookings & FIFO Queue Entries
  const poolId = 'f4000000-0000-4000-8000-000000000001';
  const rp1 = 'f5000000-0000-4000-8000-000000000001';
  const rp2 = 'f5000000-0000-4000-8000-000000000002';

  await client.query(
    `INSERT INTO queue_pools (id, association_org_id, code, name, next_sequence, active)
     VALUES ($1, $2, 'TAL-POOL-01', 'Talcher–Angul Coal Corridor Pool', 4, true)
     ON CONFLICT (id) DO NOTHING`,
    [poolId, SEED_IDS.orgAssociation],
  );

  await client.query(
    `INSERT INTO reporting_points (id, pool_id, code, name, district_code, address, hours, verifier_id, active) VALUES
      ($1, $3, 'RP-NH55-01', 'Angul NH-55 Weigh Plaza', 'OD-ANG', 'NH-55 Bypass, Near Jarapada Chowk, Angul', '00:00-23:59 IST', $4, true),
      ($2, $3, 'RP-KAN-02', 'Kaniha Junction Checkpoint', 'OD-ANG', 'Kaniha Main Approach Road, Talcher', '06:00-22:00 IST', $4, true)
     ON CONFLICT (id) DO NOTHING`,
    [rp1, rp2, poolId, SEED_IDS.userGate],
  );

  const bk1 = 'f6000000-0000-4000-8000-000000000001';
  const bk2 = 'f6000000-0000-4000-8000-000000000002';
  const bk3 = 'f6000000-0000-4000-8000-000000000003';
  await client.query(
    `INSERT INTO transport_bookings (
      id, reference, allocation_id, association_org_id, destination_id, point_pool_id,
      requested_kg, preferred_payload_kg, from_day, to_day, contact_ref, instructions, status
    ) VALUES
      ($1, 'TB-2026-0101', $4, $7, $8, $11, 200000, 25000, $12, $13, '+91-676-555-0181', 'Tarpaulin cover mandatory before exit.', 'open'),
      ($2, 'TB-2026-0102', $5, $7, $9, $11, 150000, 30000, $12, $13, '+91-676-555-0182', 'Report to RP-KAN-02 before 18:00 IST.', 'pending_review'),
      ($3, 'TB-2026-0103', $6, $7, $10, $11, 120000, 25000, $12, $13, '+91-676-555-0183', 'Priority dispatch for Unit-4 bunker.', 'completed')
     ON CONFLICT (id) DO NOTHING`,
    [
      bk1,
      bk2,
      bk3,
      SEED_IDS.allocationVedanta,
      SEED_IDS.allocationHindalcoIb,
      SEED_IDS.allocationNtpcHingula,
      SEED_IDS.orgAssociation,
      destVedanta,
      destHindalco,
      destNtpc,
      poolId,
      today,
      addDays(today, 10),
    ],
  );

  // Additional Private Driver Cases (DPDP isolated: only reporter & case worker)
  const case2 = 'c0000000-0000-4000-8000-000000000002';
  const case3 = 'c0000000-0000-4000-8000-000000000003';
  await client.query(
    `INSERT INTO cases (
      id, ticket_code, trip_id, reporter_id, category, jurisdiction,
      landmark, narrative, owner_queue, status, assigned_to, occurred_at
    ) VALUES
      ($1, 'CASE-1002', $3, $5, 'revenue', 'District Revenue Officer Queue', 'Hingula Approach Toll Plaza', 'Unreceipted weighbridge entry fee requested during night shift.', 'revenue_queue', 'resolved', $6, $7),
      ($2, 'CASE-1003', $4, $5, 'unclear', 'Manual Triage Queue', 'IB Valley Gate 2 Layby', 'Conflicting guidance from local checkpost regarding transit permit renewal.', 'manual_triage', 'received', NULL, $8)
     ON CONFLICT (id) DO NOTHING`,
    [case2, case3, tripCompleted1, tripCompleted2, SEED_IDS.userDriver, SEED_IDS.userCaseWorker, hrsAgo(48), hrsAgo(5)],
  );

  await client.query(
    `INSERT INTO case_events (case_id, actor_id, action, public_update, private_note, delivery_state)
     SELECT $1, $2, 'resolved', 'Clarification issued; local checkpoint notified that no additional fee applies.', 'Verified with Hingula shift supervisor.', 'acknowledged'
     WHERE NOT EXISTS (SELECT 1 FROM case_events WHERE case_id = $1)`,
    [case2, SEED_IDS.userCaseWorker],
  );

  // In-app Notifications (unread & read for demo users)
  const notifRows: Array<[string, string, string, string, string, string, string, string]> = [
    ['f7000000-0000-4000-8000-000000000001', SEED_IDS.userSupplier, 'ev-req-pending-1', 'request_pending', 'FCFS request pending review', 'Hindalco submitted a 15,000 t request (Seq #2) on Talcher Lingaraj.', '/supply', 'unread'],
    ['f7000000-0000-4000-8000-000000000002', SEED_IDS.userSupplier, 'ev-req-pending-2', 'request_pending', 'New request at Lakhanpur Gate 2', 'NTPC Talcher Kaniha requested 450 t of G-13 Washed Coal.', '/supply', 'unread'],
    ['f7000000-0000-4000-8000-000000000003', SEED_IDS.userSupervisor, 'ev-exc-open-1', 'exception_opened', 'Excess weight flagged (+640 kg)', 'Slip WB-IBV-2612-219 exceeded tolerance and requires review.', '/operations/exceptions', 'unread'],
    ['f7000000-0000-4000-8000-000000000004', SEED_IDS.userWeigh, 'ev-visit-open-1', 'visit_awaiting_slip', 'Truck admitted — awaiting slip', 'OD-09-LM-1147 admitted at HIN-GATE-1 with 9,850 kg tare weight.', '/operations/weigh', 'unread'],
    ['f7000000-0000-4000-8000-000000000005', SEED_IDS.userBuyerVedanta, 'ev-deliv-disp-1', 'delivery_disputed', 'Delivery variance reported', 'GRN-VDL-2612-907 flagged 550 kg transit loss variance.', '/deliveries', 'unread'],
    ['f7000000-0000-4000-8000-000000000006', SEED_IDS.userAdmin, 'ev-sched-app-1', 'schedule_approved', 'Monthly schedule approved', 'Hingula OCP G-10 Thermal Coal schedule approved for current month.', '/supply/schedules', 'read'],
  ];
  for (const [id, userId, eventId, templateKey, title, summary, href, state] of notifRows) {
    await client.query(
      `INSERT INTO notifications (id, user_id, event_id, template_key, title, summary, href, state, read_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO NOTHING`,
      [id, userId, eventId, templateKey, title, summary, href, state, state === 'read' ? hrsAgo(12) : null],
    );
  }

  // Audit Log Highlights
  const auditEntries: Array<[string, string, string, string, string, string]> = [
    ['f8000000-0000-4000-8000-000000000001', SEED_IDS.userSupplier, SEED_IDS.orgSupplier, 'listing.publish', 'listing', SEED_IDS.listingHingula],
    ['f8000000-0000-4000-8000-000000000002', SEED_IDS.userSupplier, SEED_IDS.orgSupplier, 'listing.publish', 'listing', SEED_IDS.listingIbValley],
    ['f8000000-0000-4000-8000-000000000003', SEED_IDS.userSupplier, SEED_IDS.orgSupplier, 'request.approve', 'request', SEED_IDS.requestNtpcApproved],
    ['f8000000-0000-4000-8000-000000000004', SEED_IDS.userSupplier, SEED_IDS.orgSupplier, 'request.reject', 'request', SEED_IDS.requestJsplRejected],
    ['f8000000-0000-4000-8000-000000000005', SEED_IDS.userGate, SEED_IDS.orgSupplier, 'gate.admit', 'trip', tripAdmitted1],
    ['f8000000-0000-4000-8000-000000000006', SEED_IDS.userWeigh, SEED_IDS.orgSupplier, 'weigh.post_slip', 'trip', tripCompleted1],
    ['f8000000-0000-4000-8000-000000000007', SEED_IDS.userWeigh, SEED_IDS.orgSupplier, 'exception.flag', 'trip', tripException1],
    ['f8000000-0000-4000-8000-000000000008', SEED_IDS.userAdmin, SEED_IDS.orgSupplier, 'schedule.approve', 'monthly_schedule', schedHingula],
  ];
  for (const [id, actorId, orgId, action, recordType, recordId] of auditEntries) {
    await client.query(
      `INSERT INTO audit (id, actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [id, actorId, orgId, action, recordType, recordId, JSON.stringify({ seeded: true, source: 'pilot_seed' })],
    );
  }
}
