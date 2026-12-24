/**
 * Idempotent Release 4 seed script for Association, Queue Pools, Reporting Points,
 * Destinations, and Carrier Memberships.
 *
 * Usage:
 *   cd frontend
 *   node --env-file-if-exists=.env.local --import tsx db/seed-r4.ts
 */
import { query, closePool } from '../src/server/db';

async function main() {
  const orgs = await query<{ id: string; name: string; kind: string }>(
    `SELECT id, name, kind FROM organisations ORDER BY created_at ASC`,
  );
  const sites = await query<{ id: string; code: string; name: string }>(
    `SELECT id, code, name FROM sites ORDER BY code ASC`,
  );

  const buyer = orgs.rows.find((o) => o.kind === 'buyer') ?? orgs.rows[0];
  const carrier = orgs.rows.find((o) => o.kind === 'transporter') ?? orgs.rows[0];
  const assocOrg = orgs.rows.find((o) => o.kind === 'authority') ?? orgs.rows[0];

  if (!buyer || !carrier || !assocOrg) {
    console.log('No base organisations found. Run `npm run db:seed` first.');
    return;
  }

  // 1. Seed 3 buyer destinations (required for distinct 3-rank FIFO check-in)
  const destSeeds = [
    { name: 'Talcher Power Plant Unit 1', address: 'Industrial Area, Talcher, Odisha', district: 'OD-ANGUL' },
    { name: 'Angul Captive Yard', address: 'Phase II, Angul, Odisha', district: 'OD-ANGUL' },
    { name: 'Jharsuguda Thermal Terminal', address: 'Siding Road, Jharsuguda, Odisha', district: 'OD-JHARSUGUDA' },
  ];
  for (const d of destSeeds) {
    const exists = await query(`SELECT id FROM destinations WHERE buyer_id = $1 AND name = $2`, [buyer.id, d.name]);
    if (exists.rowCount === 0) {
      await query(
        `INSERT INTO destinations (buyer_id, name, address, district_code, active) VALUES ($1, $2, $3, $4, true)`,
        [buyer.id, d.name, d.address, d.district],
      );
    }
  }

  // 2. Seed primary Association FIFO Queue Pool
  await query(
    `INSERT INTO queue_pools (association_org_id, code, name)
     VALUES ($1, 'OD-POOL-1', 'Odisha Pilot FIFO Pool')
     ON CONFLICT (code) DO NOTHING`,
    [assocOrg.id],
  );
  const poolRes = await query<{ id: string }>(`SELECT id FROM queue_pools WHERE code = 'OD-POOL-1' LIMIT 1`);
  const poolId = poolRes.rows[0]?.id;

  if (poolId) {
    await query(
      `INSERT INTO reporting_points (pool_id, code, name, district_code, address, hours)
       VALUES ($1, 'RP-TALCHER-01', 'Talcher Highway Reporting Yard', 'OD-ANGUL', 'NH-55 Junction, Talcher', '06:00-22:00 IST')
       ON CONFLICT (pool_id, code) DO NOTHING`,
      [poolId],
    );
  }

  // 3. Register carrier as active member of Association
  await query(
    `INSERT INTO association_members (association_org_id, carrier_org_id, state, reason)
     VALUES ($1, $2, 'active', 'Pilot cohort verified')
     ON CONFLICT (association_org_id, carrier_org_id) DO NOTHING`,
    [assocOrg.id, carrier.id],
  );

  // 4. Seed one approved monthly schedule if sites exist
  const firstSite = sites.rows[0];
  if (firstSite) {
    const month = new Date().toISOString().slice(0, 7);
    const exists = await query(
      `SELECT id FROM monthly_schedules WHERE site_id = $1 AND grade_code = 'G10' AND month = $2`,
      [firstSite.id, month],
    );
    if (exists.rowCount === 0) {
      await query(
        `INSERT INTO monthly_schedules (site_id, grade_code, month, scheduled_kg, status)
         VALUES ($1, 'G10', $2, 10000000, 'approved')`,
        [firstSite.id, month],
      );
    }
  }

  console.log('Release 4 seed complete: destinations, OD-POOL-1, RP-TALCHER-01, association membership, monthly schedule.');
}

main()
  .catch((err) => {
    console.error('Seed R4 failed:', err);
    process.exit(1);
  })
  .finally(() => closePool());
