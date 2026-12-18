import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';
import type { CaseQueue, CaseStatus } from '@/domain/types';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireSessionActor(['case_worker']);
    const { id: caseId } = await context.params;
    const body = (await req.json()) as {
      action?: 'acknowledge' | 'transfer' | 'in_review' | 'resolve' | 'reopen';
      reason?: string;
      targetQueue?: CaseQueue;
      publicUpdate?: string;
      privateNote?: string;
    };

    if (!body.action) {
      throw new DomainError('INVALID_ACTION', 'action is required.', 422);
    }
    if ((body.action === 'transfer' || body.action === 'reopen') && (!body.reason || body.reason.trim().length < 3)) {
      throw new DomainError('REASON_REQUIRED', 'A reason is required for transfer or reopen.', 422);
    }

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: `POST /api/v1/cases/${caseId}/events`,
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const caseRes = await tx.query<{ id: string; status: CaseStatus; owner_queue: CaseQueue }>(
          `SELECT id, status, owner_queue FROM cases WHERE id = $1 FOR UPDATE`,
          [caseId],
        );
        const current = caseRes.rows[0];
        if (!current) {
          throw new DomainError('NOT_FOUND', 'Case not found.', 404);
        }

        let nextStatus: CaseStatus = current.status;
        let nextQueue: CaseQueue = current.owner_queue;
        let defaultPublic = body.publicUpdate?.trim() || '';

        if (body.action === 'acknowledge') {
          nextStatus = 'assigned';
          defaultPublic ||= 'Assigned to case worker for review.';
        } else if (body.action === 'in_review') {
          nextStatus = 'in_review';
          defaultPublic ||= 'Case is currently under review.';
        } else if (body.action === 'transfer') {
          if (!body.targetQueue) {
            throw new DomainError('MISSING_QUEUE', 'targetQueue is required for transfer.', 422);
          }
          nextQueue = body.targetQueue;
          nextStatus = 'assigned';
          defaultPublic ||= `Transferred to ${body.targetQueue.replace('_', ' ')}.`;
        } else if (body.action === 'resolve') {
          nextStatus = 'resolved';
          defaultPublic ||= 'Case resolved.';
        } else if (body.action === 'reopen') {
          nextStatus = 'in_review';
          defaultPublic ||= `Case reopened: ${body.reason!.trim()}`;
        }

        await tx.query(
          `UPDATE cases SET status = $2, owner_queue = $3, assigned_to = $4 WHERE id = $1`,
          [caseId, nextStatus, nextQueue, actor.userId],
        );

        const evRes = await tx.query<{ id: string }>(
          `INSERT INTO case_events (case_id, actor_id, action, public_update, private_note, delivery_state)
           VALUES ($1, $2, $3, $4, $5, 'queued')
           RETURNING id`,
          [
            caseId,
            actor.userId,
            body.action,
            defaultPublic,
            body.privateNote?.trim() || body.reason?.trim() || null,
          ],
        );

        return {
          status: 201,
          payload: {
            eventId: evRes.rows[0]!.id,
            status: nextStatus,
            ownerQueue: nextQueue,
          },
        };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
