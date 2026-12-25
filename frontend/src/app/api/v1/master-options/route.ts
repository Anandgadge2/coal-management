import { NextResponse } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { getOrSetCache } from '@/server/cache';
import { query } from '@/server/db';
import { jsonError } from '@/server/http';

/**
 * Single scoped lookup endpoint powering real dropdown selectors on both
 * the Web Portal and the Android/iOS Mobile App (eliminates raw UUID typing).
 * Cached per role + org for 30s to avoid querying 9 tables on every navigation.
 */
export async function GET() {
  try {
    const actor = await requireSessionActor();
    const cacheKey = `master-options:${actor.membership.role}:${actor.membership.orgId}`;

    const payload = await getOrSetCache(cacheKey, 30_000, async () => {
      const [pools, points, destinations, vehicles, drivers, sites, associations, allocations, assignments] =
      await Promise.all([
        query(`SELECT id, code, name, association_org_id FROM queue_pools WHERE active = true ORDER BY name ASC`),
        query(`SELECT id, pool_id, code, name, district_code FROM reporting_points WHERE active = true ORDER BY name ASC`),
        query(`SELECT id, name, address, district_code, buyer_id FROM destinations WHERE active = true ORDER BY name ASC`),
        query(
          actor.membership.role === 'dispatcher'
            ? `SELECT id, plate AS plate_no, capacity_kg::text, carrier_id FROM vehicles WHERE carrier_id = $1 ORDER BY plate ASC`
            : `SELECT id, plate AS plate_no, capacity_kg::text, carrier_id FROM vehicles ORDER BY plate ASC`,
          actor.membership.role === 'dispatcher' ? [actor.membership.orgId] : [],
        ),
        query(
          actor.membership.role === 'dispatcher'
            ? `SELECT id, full_name AS name, contact_ref AS phone, carrier_id FROM drivers WHERE carrier_id = $1 ORDER BY full_name ASC`
            : `SELECT id, full_name AS name, contact_ref AS phone, carrier_id FROM drivers ORDER BY full_name ASC`,
          actor.membership.role === 'dispatcher' ? [actor.membership.orgId] : [],
        ),
        query(`SELECT id, code, name FROM sites ORDER BY name ASC`),
        query(`SELECT DISTINCT o.id, o.name FROM organisations o JOIN queue_pools qp ON qp.association_org_id = o.id ORDER BY o.name ASC`),
        query(
          actor.membership.role === 'buyer'
            ? `SELECT al.id, al.approved_kg::text, s.name AS site_name
               FROM allocations al
               JOIN requests r ON r.id = al.request_id
               JOIN listings l ON l.id = r.listing_id
               JOIN sites s ON s.id = l.site_id
               WHERE r.buyer_id = $1
               ORDER BY al.created_at DESC LIMIT 50`
            : `SELECT al.id, al.approved_kg::text, s.name AS site_name
               FROM allocations al
               JOIN requests r ON r.id = al.request_id
               JOIN listings l ON l.id = r.listing_id
               JOIN sites s ON s.id = l.site_id
               ORDER BY al.created_at DESC LIMIT 50`,
          actor.membership.role === 'buyer' ? [actor.membership.orgId] : [],
        ),
        query(
          `SELECT a.id, tb.reference AS booking_ref, v.plate AS plate_no, a.adjusted_deadline, a.state
           FROM assignments a
           JOIN queue_entries qe ON qe.id = a.entry_id
           JOIN vehicles v ON v.id = qe.vehicle_id
           JOIN transport_bookings tb ON tb.id = a.booking_id
           WHERE a.state IN ('active', 'arrived')
           ORDER BY a.assigned_at DESC LIMIT 50`,
        ),
      ]);

      return {
        pools: pools.rows,
        reportingPoints: points.rows,
        destinations: destinations.rows,
        vehicles: vehicles.rows,
        drivers: drivers.rows,
        sites: sites.rows,
        associations: associations.rows,
        allocations: allocations.rows,
        assignments: assignments.rows,
        asOf: new Date().toISOString(),
      };
    });

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'private, max-age=30, stale-while-revalidate=60',
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
