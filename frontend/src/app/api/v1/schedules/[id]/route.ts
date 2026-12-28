import { requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['supply.manage', 'queue.decide', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      gradeCode?: string;
      month?: string;
      scheduledKg?: string | number;
      status?: string;
    }>(req);

    const existing = await query<{
      id: string;
      grade_code: string;
      month: string;
      scheduled_kg: string;
      status: string;
    }>(
      `SELECT id, grade_code, month, scheduled_kg::text, status
       FROM monthly_schedules WHERE id = $1 LIMIT 1`,
      [id],
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Monthly schedule not found.', 404);
    }

    const gradeCode =
      body.gradeCode !== undefined ? body.gradeCode.trim() : current.grade_code;
    const month = body.month !== undefined ? body.month.trim() : current.month;
    const scheduledKg =
      body.scheduledKg !== undefined ? Number(body.scheduledKg) : Number(current.scheduled_kg);
    const status = body.status !== undefined ? body.status.trim() : current.status;

    if (!gradeCode || !/^\d{4}-\d{2}$/.test(month)) {
      throw new DomainError(
        'INVALID_INPUT',
        'Valid gradeCode and YYYY-MM month are required.',
        422,
      );
    }
    if (!Number.isInteger(scheduledKg) || scheduledKg <= 0) {
      throw new DomainError(
        'INVALID_QUANTITY',
        'scheduledKg must be a positive integer.',
        422,
      );
    }

    const updated = await query(
      `UPDATE monthly_schedules
       SET grade_code = $1, month = $2, scheduled_kg = $3, status = $4
       WHERE id = $5
       RETURNING id, grade_code, month, scheduled_kg::text, status`,
      [gradeCode, month, String(scheduledKg), status, id],
    );

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'schedule.update', 'monthly_schedule', $3, $4::jsonb)`,
      [
        actor.userId,
        actor.membership.orgId,
        id,
        JSON.stringify({ gradeCode, month, scheduledKg, status }),
      ],
    ).catch(() => {});

    return jsonOk({ item: updated.rows[0] });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['supply.manage', 'queue.decide', 'roles.manage']);
    const { id } = await context.params;

    const existing = await query<{
      id: string;
      grade_code: string;
      month: string;
      award_count: number;
    }>(
      `SELECT ms.id, ms.grade_code, ms.month,
              COALESCE((SELECT COUNT(*) FROM auction_awards aa WHERE aa.schedule_id = ms.id), 0)::int AS award_count
       FROM monthly_schedules ms
       WHERE ms.id = $1
       LIMIT 1`,
      [id],
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Monthly schedule not found.', 404);
    }
    if (current.award_count > 0) {
      throw new DomainError(
        'SCHEDULE_HAS_AWARDS',
        `Cannot delete schedule ${current.grade_code} (${current.month}) because it has ${current.award_count} e-auction award(s) attached.`,
        409,
      );
    }

    await query(`DELETE FROM monthly_schedules WHERE id = $1`, [id]);

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'schedule.delete', 'monthly_schedule', $3, $4::jsonb)`,
      [
        actor.userId,
        actor.membership.orgId,
        id,
        JSON.stringify({ gradeCode: current.grade_code, month: current.month }),
      ],
    ).catch(() => {});

    return jsonOk({ deleted: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
