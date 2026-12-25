import { requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['driver.pass', 'fleet.manage', 'queue.decide', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      type?: 'traffic' | 'system_outage' | 'gate_block';
      startsAt?: string;
      endsAt?: string;
      reason?: string;
      evidenceRef?: string;
    }>(req);

    if (!body.type || !body.startsAt || !body.endsAt || !body.reason?.trim()) {
      throw new DomainError('INVALID_INPUT', 'type, startsAt, endsAt, and reason are required.', 422);
    }
    if (new Date(body.endsAt).getTime() <= new Date(body.startsAt).getTime()) {
      throw new DomainError('INVALID_INTERVAL', 'endsAt must be after startsAt.', 422);
    }

    const res = await query<{ id: string; state: string }>(
      `INSERT INTO delay_reviews (assignment_id, type, starts_at, ends_at, reason, evidence_ref, submitted_by, state)
       VALUES ($1, $2, $3::timestamptz, $4::timestamptz, $5, $6, $7, 'pending')
       RETURNING id, state`,
      [id, body.type, body.startsAt, body.endsAt, body.reason.trim(), body.evidenceRef?.trim() || null, actor.userId],
    );
    return jsonOk(res.rows[0], 201);
  } catch (err) {
    return jsonError(err);
  }
}
