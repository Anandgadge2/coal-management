import { NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { query } from '@/server/db';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk } from '@/server/http';
import { getSiteToday, summarizeAllocation } from '@/domain/quota';
import { computeExpiringTonightKg } from '@/domain/v3';
import type { BucketInput } from '@/domain/types';

export interface DashboardKpiCard {
  metric: string;
  labelKey: string;
  value: string;
  unit: 'kg' | 'count';
  context: Record<string, string | number>;
  asOf: string;
  snapshotId: string;
  routeKey: string;
  filters: Record<string, string>;
}

export async function GET(req: NextRequest) {
  try {
    const actor = await requireSessionActor();
    const asOf = new Date().toISOString();
    const serviceDay = req.nextUrl.searchParams.get('serviceDay') || getSiteToday(new Date(), 'Asia/Kolkata');
    const snapshotId = `snap-${crypto.randomBytes(6).toString('hex')}`;
    const role = actor.membership.role;
    const cards: DashboardKpiCard[] = [];

    if (role === 'supplier_officer' || role === 'administrator' || role === 'supervisor') {
      const supplyRes = await query<{ unallocated_kg: string; open_count: string }>(
        `SELECT
           COALESCE(SUM(total_kg - approved_kg), 0)::text AS unallocated_kg,
           COUNT(*)::text AS open_count
         FROM listings
         WHERE status = 'published'
           AND ($1::uuid IS NULL OR site_id = $1::uuid)`,
        [role === 'administrator' ? null : actor.membership.siteId],
      );

      cards.push({
        metric: 'unallocated_supply',
        labelKey: 'kpi.unallocatedSupply',
        value: supplyRes.rows[0]?.unallocated_kg ?? '0',
        unit: 'kg',
        context: { openListings: Number(supplyRes.rows[0]?.open_count ?? '0') },
        asOf,
        snapshotId,
        routeKey: 'supplyList',
        filters: { state: 'published' },
      });

      const queueRes = await query<{ pending_count: string }>(
        `SELECT COUNT(*)::text AS pending_count
         FROM requests r
         JOIN listings l ON l.id = r.listing_id
         WHERE r.state = 'pending'
           AND ($1::uuid IS NULL OR l.site_id = $1::uuid)`,
        [role === 'administrator' ? null : actor.membership.siteId],
      );

      cards.push({
        metric: 'waiting_approval',
        labelKey: 'kpi.waitingApproval',
        value: queueRes.rows[0]?.pending_count ?? '0',
        unit: 'count',
        context: {},
        asOf,
        snapshotId,
        routeKey: 'queueList',
        filters: { status: 'pending' },
      });
    }

    if (role === 'buyer') {
      const bucketsRes = await query<{
        id: string;
        allocation_id: string;
        service_day: string;
        expires_on: string;
        released_kg: string;
        held_kg: string;
        lifted_kg: string;
        expired_kg: string;
      }>(
        `SELECT
           b.id,
           b.allocation_id,
           b.service_day::text,
           b.expires_on::text,
           b.released_kg::text,
           b.held_kg::text,
           b.lifted_kg::text,
           b.expired_kg::text
         FROM buckets b
         JOIN allocations a ON a.id = b.allocation_id
         WHERE a.buyer_id = $1`,
        [actor.membership.orgId],
      );

      const inputs: BucketInput[] = bucketsRes.rows.map((r) => ({
        id: r.id,
        serviceDay: r.service_day,
        expiresOn: r.expires_on,
        releasedKg: Number(r.released_kg),
        heldKg: Number(r.held_kg),
        liftedKg: Number(r.lifted_kg),
        expiredKg: Number(r.expired_kg),
      }));

      const summary = summarizeAllocation(inputs, serviceDay);
      const expiringTonightKg = computeExpiringTonightKg(inputs, serviceDay);

      cards.push({
        metric: 'free_today',
        labelKey: 'kpi.availableToday',
        value: String(summary.freeKg),
        unit: 'kg',
        context: { expiringKg: String(expiringTonightKg) },
        asOf,
        snapshotId,
        routeKey: 'allocationList',
        filters: { serviceDay, bucket: 'free' },
      });

      cards.push({
        metric: 'expiring_tonight',
        labelKey: 'kpi.atRiskTonight',
        value: String(expiringTonightKg),
        unit: 'kg',
        context: { serviceDay },
        asOf,
        snapshotId,
        routeKey: 'allocationList',
        filters: { serviceDay, bucket: 'expiring' },
      });

      cards.push({
        metric: 'in_gate_holds',
        labelKey: 'kpi.inGateHolds',
        value: String(summary.heldKg),
        unit: 'kg',
        context: {},
        asOf,
        snapshotId,
        routeKey: 'visitList',
        filters: { state: 'held' },
      });
    }

    if (role === 'weigh_operator' || role === 'supervisor' || role === 'administrator') {
      const waitRes = await query<{ awaiting_count: string; lifted_today_kg: string }>(
        `SELECT
           COUNT(*) FILTER (WHERE v.posted_at IS NULL)::text AS awaiting_count,
           COALESCE(SUM(v.net_kg) FILTER (WHERE v.posted_at IS NOT NULL AND v.admitted_site_day = $2::date), 0)::text AS lifted_today_kg
         FROM visits v
         WHERE ($1::uuid IS NULL OR v.site_id = $1::uuid)`,
        [role === 'administrator' ? null : actor.membership.siteId, serviceDay],
      );

      cards.push({
        metric: 'awaiting_weight',
        labelKey: 'kpi.awaitingWeight',
        value: waitRes.rows[0]?.awaiting_count ?? '0',
        unit: 'count',
        context: {},
        asOf,
        snapshotId,
        routeKey: 'visitList',
        filters: { state: 'pending' },
      });

      cards.push({
        metric: 'lifted_today',
        labelKey: 'kpi.liftedToday',
        value: waitRes.rows[0]?.lifted_today_kg ?? '0',
        unit: 'kg',
        context: { serviceDay },
        asOf,
        snapshotId,
        routeKey: 'reportLifting',
        filters: { basis: 'posted', serviceDay },
      });
    }

    if (role === 'case_worker' || role === 'administrator') {
      const caseRes = await query<{ open_count: string }>(
        `SELECT COUNT(*)::text AS open_count
         FROM cases
         WHERE status IN ('received', 'assigned', 'in_review')`,
      );

      cards.push({
        metric: 'overdue_grievances',
        labelKey: 'kpi.overdueGrievances',
        value: caseRes.rows[0]?.open_count ?? '0',
        unit: 'count',
        context: {},
        asOf,
        snapshotId,
        routeKey: 'caseList',
        filters: { status: 'open' },
      });
    }

    const res = jsonOk({
      role,
      orgId: actor.membership.orgId,
      siteId: actor.membership.siteId,
      serviceDay,
      asOf,
      snapshotId,
      cards,
    });
    res.headers.set('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
