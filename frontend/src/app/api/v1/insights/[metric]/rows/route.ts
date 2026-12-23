import { NextRequest } from 'next/server';
import { query } from '@/server/db';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError, getSiteToday } from '@/domain/quota';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ metric: string }> },
) {
  try {
    const actor = await requireSessionActor();
    const { metric } = await context.params;
    const role = actor.membership.role;
    const serviceDay = req.nextUrl.searchParams.get('serviceDay') || getSiteToday(new Date(), 'Asia/Kolkata');

    if (metric === 'unallocated_supply') {
      if (!['supplier_officer', 'administrator', 'supervisor'].includes(role)) {
        throw new DomainError('FORBIDDEN', 'Not authorised for supply metric.', 403);
      }
      const res = await query<{
        id: string;
        grade: string;
        total_kg: string;
        approved_kg: string;
        unallocated_kg: string;
        status: string;
        end_day: string;
      }>(
        `SELECT id, grade, total_kg::text, approved_kg::text, (total_kg - approved_kg)::text AS unallocated_kg, status, end_day::text
         FROM listings
         WHERE status = 'published'
           AND ($1::uuid IS NULL OR site_id = $1::uuid)
         ORDER BY end_day ASC`,
        [role === 'administrator' ? null : actor.membership.siteId],
      );
      const totalKg = res.rows.reduce((sum, r) => sum + Number(r.unallocated_kg), 0);
      const out = jsonOk({ metric, unit: 'kg', total: String(totalKg), items: res.rows, asOf: new Date().toISOString() });
      out.headers.set('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
      return out;
    }

    if (metric === 'waiting_approval') {
      if (!['supplier_officer', 'administrator', 'supervisor'].includes(role)) {
        throw new DomainError('FORBIDDEN', 'Not authorised for queue metric.', 403);
      }
      const res = await query(
        `SELECT r.id, r.listing_id, r.seq, r.requested_kg::text, r.state, r.received_at, o.name AS buyer_name
         FROM requests r
         JOIN listings l ON l.id = r.listing_id
         JOIN organisations o ON o.id = r.buyer_id
         WHERE r.state = 'pending'
           AND ($1::uuid IS NULL OR l.site_id = $1::uuid)
         ORDER BY r.listing_id ASC, r.seq ASC`,
        [role === 'administrator' ? null : actor.membership.siteId],
      );
      return jsonOk({ metric, unit: 'count', total: String(res.rows.length), items: res.rows, asOf: new Date().toISOString() });
    }

    if (metric === 'free_today' || metric === 'expiring_tonight' || metric === 'in_gate_holds') {
      if (role !== 'buyer') {
        throw new DomainError('FORBIDDEN', 'Not authorised for buyer allocation metric.', 403);
      }
      const res = await query<{
        id: string;
        allocation_id: string;
        service_day: string;
        expires_on: string;
        released_kg: string;
        held_kg: string;
        lifted_kg: string;
        expired_kg: string;
      }>(
        `SELECT b.id, b.allocation_id, b.service_day::text, b.expires_on::text,
                b.released_kg::text, b.held_kg::text, b.lifted_kg::text, b.expired_kg::text
         FROM buckets b
         JOIN allocations a ON a.id = b.allocation_id
         WHERE a.buyer_id = $1
         ORDER BY b.service_day ASC`,
        [actor.membership.orgId],
      );
      const filtered = res.rows.filter((r) => {
        const residual = Number(r.released_kg) - Number(r.held_kg) - Number(r.lifted_kg) - Number(r.expired_kg);
        if (metric === 'in_gate_holds') return Number(r.held_kg) > 0;
        if (metric === 'expiring_tonight') {
          const nextDay = new Date(`${serviceDay}T00:00:00Z`);
          nextDay.setUTCDate(nextDay.getUTCDate() + 1);
          const nextIso = nextDay.toISOString().slice(0, 10);
          return r.service_day <= serviceDay && r.expires_on === nextIso && residual > 0;
        }
        return r.service_day <= serviceDay && serviceDay < r.expires_on && residual > 0;
      });
      const totalKg = filtered.reduce((sum, r) => {
        if (metric === 'in_gate_holds') return sum + Number(r.held_kg);
        return sum + (Number(r.released_kg) - Number(r.held_kg) - Number(r.lifted_kg) - Number(r.expired_kg));
      }, 0);
      return jsonOk({ metric, unit: 'kg', total: String(totalKg), items: filtered, asOf: new Date().toISOString() });
    }

    throw new DomainError('METRIC_NOT_FOUND', `Unknown metric: ${metric}`, 404);
  } catch (err) {
    return jsonError(err);
  }
}
