import { NextRequest, NextResponse } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';
import { escapeCsvCell } from '@/domain/format';

export async function GET(req: NextRequest) {
  try {
    const actor = await requireSessionActor([
      'supplier_officer',
      'buyer',
      'supervisor',
      'administrator',
    ]);
    const { searchParams } = new URL(req.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const format = searchParams.get('format');

    const params: unknown[] = [];
    const where: string[] = [];

    if (actor.membership.role === 'buyer') {
      params.push(actor.membership.orgId);
      where.push(`a.buyer_id = $${params.length}`);
    } else if (actor.membership.siteId) {
      params.push(actor.membership.siteId);
      where.push(`a.site_id = $${params.length}`);
    }

    if (from) {
      params.push(from);
      where.push(`b.service_day >= $${params.length}::date`);
    }
    if (to) {
      params.push(to);
      where.push(`b.service_day <= $${params.length}::date`);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const res = await query<{
      allocation_id: string;
      buyer_name: string;
      site_name: string;
      timezone: string;
      service_day: string;
      released_kg: string;
      held_kg: string;
      lifted_kg: string;
      expired_kg: string;
    }>(
      `SELECT
         a.id AS allocation_id,
         o.name AS buyer_name,
         s.name AS site_name,
         s.timezone,
         b.service_day::text,
         b.released_kg::text,
         b.held_kg::text,
         b.lifted_kg::text,
         b.expired_kg::text
       FROM buckets b
       JOIN allocations a ON a.id = b.allocation_id
       JOIN organisations o ON o.id = a.buyer_id
       JOIN sites s ON s.id = a.site_id
       ${whereClause}
       ORDER BY b.service_day ASC, a.id ASC`,
      params,
    );

    await query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, details)
       VALUES ($1, $2, 'report.lifting_export', 'report', $3::jsonb)`,
      [
        actor.userId,
        actor.membership.orgId,
        JSON.stringify({ from, to, format: format || 'json', rowCount: res.rows.length }),
      ],
    );

    const rows = res.rows.map((r) => {
      const releasedKg = Number(r.released_kg);
      const heldKg = Number(r.held_kg);
      const liftedKg = Number(r.lifted_kg);
      const expiredKg = Number(r.expired_kg);
      const freeKg = releasedKg - heldKg - liftedKg - expiredKg;
      return {
        allocationId: r.allocation_id,
        buyerName: r.buyer_name,
        siteName: r.site_name,
        timezone: r.timezone,
        serviceDay: r.service_day,
        releasedKg,
        heldKg,
        liftedKg,
        expiredKg,
        freeKg,
      };
    });

    const totals = rows.reduce(
      (acc, r) => ({
        releasedKg: acc.releasedKg + r.releasedKg,
        heldKg: acc.heldKg + r.heldKg,
        liftedKg: acc.liftedKg + r.liftedKg,
        expiredKg: acc.expiredKg + r.expiredKg,
        freeKg: acc.freeKg + r.freeKg,
      }),
      { releasedKg: 0, heldKg: 0, liftedKg: 0, expiredKg: 0, freeKg: 0 },
    );

    if (format === 'csv') {
      const header = [
        'Allocation ID',
        'Buyer',
        'Site',
        'Timezone',
        'Service Day',
        'Released (kg)',
        'Held (kg)',
        'Lifted (kg)',
        'Expired (kg)',
        'Closing Free (kg)',
      ].join(',');
      const lines = rows.map((r) =>
        [
          escapeCsvCell(r.allocationId),
          escapeCsvCell(r.buyerName),
          escapeCsvCell(r.siteName),
          escapeCsvCell(r.timezone),
          escapeCsvCell(r.serviceDay),
          escapeCsvCell(r.releasedKg),
          escapeCsvCell(r.heldKg),
          escapeCsvCell(r.liftedKg),
          escapeCsvCell(r.expiredKg),
          escapeCsvCell(r.freeKg),
        ].join(','),
      );
      const csv = [header, ...lines].join('\r\n');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="coalflow-lifting-statement.csv"',
        },
      });
    }

    return jsonOk({
      asOf: new Date().toISOString(),
      totals,
      items: rows,
      nextCursor: null,
    });
  } catch (err) {
    return jsonError(err);
  }
}
