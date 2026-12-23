import { NextRequest } from 'next/server';
import { query } from '@/server/db';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk } from '@/server/http';

/**
 * Pulls scoped changes since an opaque cursor for offline mobile reconciliation (§9).
 */
export async function GET(req: NextRequest) {
  try {
    const actor = await requireSessionActor();
    const cursorParam = req.nextUrl.searchParams.get('cursor');
    const sinceSeq = cursorParam && /^\d+$/.test(cursorParam) ? Number(cursorParam) : 0;
    const scopeKey = `org:${actor.membership.orgId}`;

    const res = await query<{
      seq: string;
      scope_key: string;
      entity_type: string;
      entity_id: string;
      version: string;
      action: string;
      occurred_at: string;
    }>(
      `SELECT seq::text, scope_key, entity_type, entity_id, version::text, action, occurred_at
       FROM change_log
       WHERE scope_key = $1 AND seq > $2
       ORDER BY seq ASC
       LIMIT 100`,
      [scopeKey, sinceSeq],
    );

    const lastSeq = res.rows.length > 0 ? res.rows[res.rows.length - 1]!.seq : String(sinceSeq);

    return jsonOk({
      scopeKey,
      items: res.rows,
      nextCursor: lastSeq,
      asOf: new Date().toISOString(),
    });
  } catch (err) {
    return jsonError(err);
  }
}
