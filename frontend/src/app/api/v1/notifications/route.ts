import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';

export async function GET() {
  try {
    const actor = await requireSessionActor();
    const res = await query(
      `SELECT id, template_key, title, summary, href, state, read_at, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [actor.userId],
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireSessionActor();
    const body = await readJsonBody<{ id?: string; markAll?: boolean }>(req);

    if (body.markAll) {
      await query(
        `UPDATE notifications SET state = 'read', read_at = now() WHERE user_id = $1 AND state = 'unread'`,
        [actor.userId],
      );
      return jsonOk({ updated: 'all' });
    }
    if (body.id) {
      await query(
        `UPDATE notifications SET state = 'read', read_at = now() WHERE id = $1 AND user_id = $2`,
        [body.id, actor.userId],
      );
      return jsonOk({ updated: body.id });
    }
    return jsonOk({ updated: 'none' });
  } catch (err) {
    return jsonError(err);
  }
}
