import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireSessionActor(['driver', 'case_worker']);
    const { id } = await context.params;

    const caseRes = await query<{
      id: string;
      ticket_code: string;
      trip_id: string;
      reporter_id: string;
      category: string;
      jurisdiction: string;
      landmark: string | null;
      narrative: string;
      owner_queue: string;
      status: string;
      occurred_at: string;
      created_at: string;
      plate: string;
      site_name: string;
    }>(
      `SELECT
         c.id, c.ticket_code, c.trip_id, c.reporter_id, c.category, c.jurisdiction,
         c.landmark, c.narrative, c.owner_queue, c.status, c.occurred_at, c.created_at,
         v.plate, s.name AS site_name
       FROM cases c
       JOIN trips t ON t.id = c.trip_id
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN sites s ON s.id = t.site_id
       WHERE c.id = $1`,
      [id],
    );

    const row = caseRes.rows[0];
    if (!row) {
      throw new DomainError('NOT_FOUND', 'Case not found.', 404);
    }
    if (actor.membership.role === 'driver' && row.reporter_id !== actor.userId) {
      throw new DomainError('NOT_FOUND', 'Case not found.', 404);
    }

    // Audit sensitive case read
    await query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id)
       VALUES ($1, $2, 'case.read', 'case', $3)`,
      [actor.userId, actor.membership.orgId, id],
    );

    const eventsRes = await query<{
      id: string;
      action: string;
      public_update: string | null;
      private_note: string | null;
      delivery_state: string;
      receipt: string | null;
      created_at: string;
      actor_name: string;
    }>(
      `SELECT
         ce.id, ce.action, ce.public_update, ce.private_note, ce.delivery_state,
         ce.receipt, ce.created_at, u.display_name AS actor_name
       FROM case_events ce
       JOIN users u ON u.id = ce.actor_id
       WHERE ce.case_id = $1
       ORDER BY ce.created_at ASC`,
      [id],
    );

    const isCaseWorker = actor.membership.role === 'case_worker';

    return jsonOk({
      id: row.id,
      ticketCode: row.ticket_code,
      tripId: row.trip_id,
      plate: row.plate,
      siteName: row.site_name,
      category: row.category,
      jurisdiction: row.jurisdiction,
      landmark: row.landmark,
      narrative: row.narrative,
      ownerQueue: row.owner_queue,
      status: row.status,
      occurredAt: row.occurred_at,
      createdAt: row.created_at,
      events: eventsRes.rows.map((e) => ({
        id: e.id,
        action: e.action,
        publicUpdate: e.public_update,
        privateNote: isCaseWorker ? e.private_note : null,
        deliveryState: e.delivery_state,
        receipt: e.receipt,
        createdAt: e.created_at,
        actorName: isCaseWorker ? e.actor_name : 'Case Desk',
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}
