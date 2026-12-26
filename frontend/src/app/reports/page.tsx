import { redirect } from 'next/navigation';
import { requirePermission } from '@/server/auth';
import { query } from '@/server/db';
import { getOrSetCache } from '@/server/cache';
import { AppShell } from '@/components/AppShell';
import { ReportsClient } from './ReportsClient';

export const dynamic = 'force-dynamic';

export default async function ReportsPage() {
  const actor = await requirePermission('reports.view').catch(() => null);
  if (!actor) redirect('/login');

  const isBuyer = actor.membership.role === 'buyer';

  const scope = isBuyer
    ? 'WHERE a.buyer_id=$1'
    : 'WHERE ($1::uuid IS NULL OR a.site_id=$1)';
  const scopeId = isBuyer ? actor.membership.orgId : actor.membership.siteId;
  const params = [scopeId];
  const cacheKey = `reports:${isBuyer ? 'buyer' : 'ops'}:${scopeId ?? 'all'}`;

  const data = await getOrSetCache(cacheKey, 30_000, async () => {
    const [liftingRes, gateRes, reconRes] = await Promise.all([
      query<{
        allocation_id: string;
        buyer_name: string;
        site_name: string;
        service_day: string;
        released_kg: string;
        held_kg: string;
        lifted_kg: string;
        expired_kg: string;
      }>(
        `SELECT a.id AS allocation_id, o.name AS buyer_name, s.name AS site_name,
                b.service_day::text, b.released_kg::text, b.held_kg::text,
                b.lifted_kg::text, b.expired_kg::text
         FROM buckets b
         JOIN allocations a ON a.id = b.allocation_id
         JOIN organisations o ON o.id = a.buyer_id
         JOIN sites s ON s.id = a.site_id
         ${scope}
         ORDER BY b.service_day ASC`,
        params,
      ),
      isBuyer
        ? Promise.resolve({
            rows: [] as Array<{
              id: string;
              plate: string;
              admitted_site_day: string;
              reserved_kg: string;
              slip_ref: string | null;
              net_kg: string | null;
              posted_at: string | null;
              exception_reason: string | null;
            }>,
          })
        : query<{
            id: string;
            plate: string;
            admitted_site_day: string;
            reserved_kg: string;
            slip_ref: string | null;
            net_kg: string | null;
            posted_at: string | null;
            exception_reason: string | null;
          }>(
            `SELECT v.id, veh.plate, v.admitted_site_day::text, v.reserved_kg::text,
                    v.slip_ref, v.net_kg::text, v.posted_at, v.exception_reason
             FROM visits v
             JOIN trips t ON t.id = v.trip_id
             JOIN vehicles veh ON veh.id = t.vehicle_id
             WHERE ($1::uuid IS NULL OR v.site_id=$1)
             ORDER BY v.admitted_at DESC
             LIMIT 50`,
            params,
          ),
      query<{
        bucket_released: string;
        ledger_released: string;
        bucket_lifted: string;
        ledger_lifted: string;
      }>(
        `WITH scoped AS (SELECT b.* FROM buckets b JOIN allocations a ON a.id=b.allocation_id ${scope}) SELECT
           COALESCE((SELECT SUM(released_kg) FROM scoped), 0)::text AS bucket_released,
           COALESCE((SELECT SUM(kg) FROM ledger JOIN scoped ON scoped.id=ledger.bucket_id WHERE kind = 'release'), 0)::text AS ledger_released,
           COALESCE((SELECT SUM(lifted_kg) FROM scoped), 0)::text AS bucket_lifted,
           COALESCE((SELECT SUM(kg) FROM ledger JOIN scoped ON scoped.id=ledger.bucket_id WHERE kind = 'lift'), 0)::text AS ledger_lifted`,
        params,
      ),
    ]);

    const recon = reconRes.rows[0]!;
    return {
      asOf: new Date().toISOString(),
      isReconciled:
        recon.bucket_released === recon.ledger_released &&
        recon.bucket_lifted === recon.ledger_lifted,
      liftingRows: liftingRes.rows.map((r) => {
        const releasedKg = Number(r.released_kg);
        const heldKg = Number(r.held_kg);
        const liftedKg = Number(r.lifted_kg);
        const expiredKg = Number(r.expired_kg);
        return {
          allocationId: r.allocation_id,
          buyerName: r.buyer_name,
          siteName: r.site_name,
          serviceDay: r.service_day,
          releasedKg,
          heldKg,
          liftedKg,
          expiredKg,
          freeKg: releasedKg - heldKg - liftedKg - expiredKg,
        };
      }),
      gateRows: gateRes.rows.map((g) => ({
        id: g.id,
        plate: g.plate,
        admittedSiteDay: g.admitted_site_day,
        reservedKg: Number(g.reserved_kg),
        slipRef: g.slip_ref,
        netKg: g.net_kg ? Number(g.net_kg) : null,
        postedAt: g.posted_at,
        exceptionReason: g.exception_reason,
      })),
    };
  });

  return (
    <AppShell
      actor={actor}
      title="Operations reports"
      subtitle="Review lifting balances and compare the ledger with site records. All dates use Indian Standard Time."
    >
      <ReportsClient
        isBuyer={isBuyer}
        asOf={data.asOf}
        isReconciled={data.isReconciled}
        liftingRows={data.liftingRows}
        gateRows={data.gateRows}
      />
    </AppShell>
  );
}
