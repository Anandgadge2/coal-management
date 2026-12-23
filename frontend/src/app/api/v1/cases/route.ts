import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { routeComplaintCategory } from '@/domain/cases';
import type { CaseCategory } from '@/domain/types';

const VALID_CATEGORIES: CaseCategory[] = ['revenue', 'stoppage', 'violence', 'rto', 'unclear'];

export async function GET() {
  try {
    const actor = await requireSessionActor(['driver', 'case_worker']);
    const isDriver = actor.membership.role === 'driver';

    const res = await query<{
      id: string;
      ticket_code: string;
      trip_id: string;
      category: CaseCategory;
      jurisdiction: string;
      landmark: string | null;
      owner_queue: string;
      status: string;
      occurred_at: string;
      created_at: string;
      delivery_state: string | null;
    }>(
      `SELECT
         c.id, c.ticket_code, c.trip_id, c.category, c.jurisdiction, c.landmark,
         c.owner_queue, c.status, c.occurred_at, c.created_at,
         (SELECT ce.delivery_state FROM case_events ce WHERE ce.case_id = c.id ORDER BY ce.created_at DESC LIMIT 1) AS delivery_state
       FROM cases c
       ${isDriver ? 'WHERE c.reporter_id = $1' : ''}
       ORDER BY c.created_at DESC
       LIMIT 50`,
      isDriver ? [actor.userId] : [],
    );

    return jsonOk({
      items: res.rows.map((r) => ({
        id: r.id,
        ticketCode: r.ticket_code,
        tripId: r.trip_id,
        category: r.category,
        jurisdiction: r.jurisdiction,
        landmark: r.landmark,
        ownerQueue: r.owner_queue,
        status: r.status,
        occurredAt: r.occurred_at,
        createdAt: r.created_at,
        deliveryState: r.delivery_state ?? 'queued',
      })),
      nextCursor: null,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(['driver']);
    const body = (await req.json()) as {
      tripId?: string;
      category?: CaseCategory;
      occurredAt?: string;
      description?: string;
      landmark?: string;
    };

    if (!body.tripId || !body.category || !body.occurredAt || !body.description) {
      throw new DomainError(
        'MISSING_FIELDS',
        'tripId, category, occurredAt, and description are required.',
        422,
      );
    }
    if (!VALID_CATEGORIES.includes(body.category)) {
      throw new DomainError('INVALID_CATEGORY', 'Invalid complaint category.', 422);
    }
    if (body.description.trim().length < 10) {
      throw new DomainError(
        'DESCRIPTION_TOO_SHORT',
        'Please provide at least 10 characters describing what happened.',
        422,
      );
    }

    const route = routeComplaintCategory(body.category);

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: 'POST /api/v1/cases',
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        // Verify driver is assigned to this trip
        const tripCheck = await tx.query<{ id: string }>(
          `SELECT t.id
           FROM trips t
           JOIN drivers d ON d.id = t.driver_id
           WHERE t.id = $1 AND d.user_id = $2`,
          [body.tripId, actor.userId],
        );
        if (!tripCheck.rows[0]) {
          throw new DomainError('NOT_FOUND', 'Trip not found in your assigned trips.', 404);
        }

        const ticketCode = `CASE-${Math.floor(1000 + crypto.randomInt(9000))}`;
        const inserted = await tx.query<{ id: string }>(
          `INSERT INTO cases (
             ticket_code, trip_id, reporter_id, category, jurisdiction,
             landmark, narrative, owner_queue, status, occurred_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'received', $9)
           RETURNING id`,
          [
            ticketCode,
            body.tripId,
            actor.userId,
            body.category,
            route.jurisdiction,
            body.landmark?.trim() || null,
            body.description!.trim(),
            route.ownerQueue,
            new Date(body.occurredAt!).toISOString(),
          ],
        );

        const caseId = inserted.rows[0]!.id;
        // External delivery is disabled in pilot (EXTERNAL_DELIVERY=false) -> queued, never fake-delivered
        const deliveryState = 'queued';
        await tx.query(
          `INSERT INTO case_events (case_id, actor_id, action, public_update, private_note, delivery_state)
           VALUES ($1, $2, 'created', $3, 'Internal queue only; external agency delivery disabled in pilot.', $4)`,
          [
            caseId,
            actor.userId,
            `Ticket ${ticketCode} received and routed to ${route.recipientLabel}.`,
            deliveryState,
          ],
        );

        await tx.query(
          `INSERT INTO outbox (event_type, payload, delivery_state)
           VALUES ('case.created', $1::jsonb, 'queued')`,
          [JSON.stringify({ caseId, ticketCode, ownerQueue: route.ownerQueue })],
        );

        return {
          status: 201,
          payload: {
            caseId,
            ticketCode,
            status: 'received',
            ownerQueue: route.ownerQueue,
            deliveryState,
          },
        };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
