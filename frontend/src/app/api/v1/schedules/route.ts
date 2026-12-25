import { requireAnyPermission, requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET() {
  try {
    await requireSessionActor();
    const res = await query(
      `SELECT ms.id, ms.site_id, s.name AS site_name, ms.grade_code, ms.month,
              ms.scheduled_kg::text, ms.status, ms.created_at,
              COALESCE(SUM(aa.kg) FILTER (WHERE aa.incremental = true), 0)::text AS auction_kg
       FROM monthly_schedules ms
       JOIN sites s ON s.id = ms.site_id
       LEFT JOIN auction_awards aa ON aa.schedule_id = ms.id
       GROUP BY ms.id, s.name
       ORDER BY ms.month DESC, ms.created_at DESC
       LIMIT 100`,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['supply.manage', 'queue.decide', 'roles.manage']);
    const body = await readJsonBody<{
      siteId?: string;
      gradeCode?: string;
      month?: string;
      scheduledKg?: string | number;
    }>(req);

    const siteId = body.siteId?.trim();
    const gradeCode = body.gradeCode?.trim();
    const month = body.month?.trim();
    const scheduledKg = Number(body.scheduledKg);

    if (!siteId || !gradeCode || !month || !/^\d{4}-\d{2}$/.test(month)) {
      throw new DomainError('INVALID_INPUT', 'siteId, gradeCode, and YYYY-MM month are required.', 422);
    }
    if (!Number.isInteger(scheduledKg) || scheduledKg <= 0) {
      throw new DomainError('INVALID_QUANTITY', 'scheduledKg must be positive integer kg.', 422);
    }

    const res = await query<{ id: string }>(
      `INSERT INTO monthly_schedules (site_id, grade_code, month, scheduled_kg, status, approved_by)
       VALUES ($1, $2, $3, $4, 'approved', $5)
       RETURNING id`,
      [siteId, gradeCode, month, String(scheduledKg), actor.userId],
    );
    const row = res.rows[0];
    if (!row) throw new DomainError('INTERNAL_ERROR', 'Failed to create schedule.', 500);
    return jsonOk({ id: row.id, status: 'approved' }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
