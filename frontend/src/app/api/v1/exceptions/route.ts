import { requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET() {
  try {
    await requireAnyPermission(['queue.view', 'weights.settle', 'settings.view']);
    const res = await query(
      `SELECT e.id, e.allocation_id, e.trip_id, e.kind, e.reason, e.state,
              e.opened_by, e.created_at,
              UPPER(LEFT(t.id::text, 8)) AS trip_code
       FROM exceptions e
       LEFT JOIN trips t ON t.id = e.trip_id
       ORDER BY e.created_at DESC
       LIMIT 100`,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['queue.decide', 'roles.manage']);
    const body = await readJsonBody<{ id?: string; note?: string }>(req);
    if (!body.id || !body.note?.trim()) {
      throw new DomainError('INVALID_INPUT', 'Exception id and resolution note are required.', 422);
    }

    const res = await query<{ id: string }>(
      `UPDATE exceptions
       SET state = 'resolved',
           resolved_by = $2,
           resolution_note = $3,
           updated_at = now()
       WHERE id = $1
       RETURNING id`,
      [body.id, actor.userId, body.note.trim()],
    );
    if (!res.rows[0]) throw new DomainError('NOT_FOUND', 'Exception not found.', 404);

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'exception.resolve', 'exception', $3, $4::jsonb)`,
      [actor.userId, actor.membership.orgId, body.id, JSON.stringify({ note: body.note.trim() })],
    ).catch(() => {});

    return jsonOk({ id: body.id, state: 'resolved' });
  } catch (err) {
    return jsonError(err);
  }
}
