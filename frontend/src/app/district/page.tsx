import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';
import { DistrictClient } from './DistrictClient';

export const dynamic = 'force-dynamic';

export default async function DistrictDashboardPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  const [
    waiting,
    cancels,
    delays,
    caseTotals,
    sitesCount,
    poolsCount,
    pointsRes,
    grievanceRes,
    assignmentStateRes,
    delayStateRes,
  ] = await Promise.all([
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM queue_entries WHERE status = 'waiting'`),
    query<{ cnt: number; released_kg: string }>(
      `SELECT COUNT(*)::int AS cnt, COALESCE(SUM(released_kg), 0)::text AS released_kg
       FROM assignment_cancellations`,
    ),
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM delay_reviews WHERE state = 'pending'`),
    query<{ open_cnt: number; resolved_cnt: number }>(
      `SELECT
         COUNT(*) FILTER (WHERE status <> 'resolved')::int AS open_cnt,
         COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_cnt
       FROM cases`,
    ),
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM sites`),
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM queue_pools WHERE active = true`),
    query<{
      id: string;
      code: string;
      name: string;
      pool_name: string;
      association_name: string;
      district_code: string;
      hours: string;
      active: boolean;
      waiting_count: number;
    }>(
      `SELECT rp.id, rp.code, rp.name, qp.name AS pool_name, o.name AS association_name,
              rp.district_code, rp.hours, rp.active,
              COUNT(qe.id) FILTER (WHERE qe.status = 'waiting')::int AS waiting_count
       FROM reporting_points rp
       JOIN queue_pools qp ON qp.id = rp.pool_id
       JOIN organisations o ON o.id = qp.association_org_id
       LEFT JOIN queue_entries qe ON qe.point_id = rp.id
       GROUP BY rp.id, qp.name, o.name
       ORDER BY waiting_count DESC, rp.name ASC`,
    ),
    query<{
      category: string;
      queue: string;
      open_cnt: number;
      resolved_cnt: number;
      total_cnt: number;
    }>(
      `SELECT category, owner_queue AS queue,
              COUNT(*) FILTER (WHERE status <> 'resolved')::int AS open_cnt,
              COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_cnt,
              COUNT(*)::int AS total_cnt
       FROM cases
       GROUP BY category, owner_queue
       ORDER BY open_cnt DESC, total_cnt DESC`,
    ),
    query<{ state: string; cnt: number; planned_kg: string }>(
      `SELECT state, COUNT(*)::int AS cnt, COALESCE(SUM(planned_kg), 0)::text AS planned_kg
       FROM assignments
       GROUP BY state
       ORDER BY cnt DESC`,
    ),
    query<{ state: string; cnt: number }>(
      `SELECT state, COUNT(*)::int AS cnt
       FROM delay_reviews
       GROUP BY state
       ORDER BY cnt DESC`,
    ),
  ]);

  const assignmentStates = assignmentStateRes.rows.map((r) => ({
    state: r.state,
    count: r.cnt,
    tonnes: Number(r.planned_kg) / 1000,
  }));
  const totalAssignments = assignmentStates.reduce((sum, r) => sum + r.count, 0);

  return (
    <AppShell
      actor={actor}
      title="District Monitor Dashboard"
      subtitle="Aggregate queue fairness, cancellation, delay, and grievance metrics. No private narratives exposed."
    >
      <DistrictClient
        data={{
          waitingCount: waiting.rows[0]?.cnt ?? 0,
          cancellationsCount: cancels.rows[0]?.cnt ?? 0,
          releasedTonnes: Number(cancels.rows[0]?.released_kg ?? 0) / 1000,
          pendingDelaysCount: delays.rows[0]?.cnt ?? 0,
          openCasesCount: caseTotals.rows[0]?.open_cnt ?? 0,
          resolvedCasesCount: caseTotals.rows[0]?.resolved_cnt ?? 0,
          totalAssignments,
          activeSites: sitesCount.rows[0]?.cnt ?? 0,
          activePools: poolsCount.rows[0]?.cnt ?? 0,
          reportingPoints: pointsRes.rows.map((r) => ({
            id: r.id,
            code: r.code,
            name: r.name,
            poolName: r.pool_name,
            associationName: r.association_name,
            districtCode: r.district_code,
            hours: r.hours,
            waitingCount: r.waiting_count,
            active: r.active,
          })),
          grievanceBreakdown: grievanceRes.rows.map((g) => ({
            category: g.category,
            queue: g.queue,
            openCount: g.open_cnt,
            resolvedCount: g.resolved_cnt,
            totalCount: g.total_cnt,
          })),
          assignmentStates,
          delayStates: delayStateRes.rows.map((d) => ({
            state: d.state,
            count: d.cnt,
          })),
        }}
      />
    </AppShell>
  );
}
