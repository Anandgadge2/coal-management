import { requireAnyPermission } from '@/server/auth';
import { withTransaction } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { computeAdjustedDeadline } from '@/domain/fifo';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['queue.decide', 'roles.manage']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      decision?: 'approved' | 'rejected';
      note?: string;
    }>(req);

    if (!body.decision || !['approved', 'rejected'].includes(body.decision)) {
      throw new DomainError('INVALID_DECISION', 'Decision must be approved or rejected.', 422);
    }

    const result = await withTransaction(async (tx) => {
      const drRes = await tx.query<{
        id: string;
        assignment_id: string;
        submitted_by: string | null;
        state: string;
      }>(
        `SELECT id, assignment_id, submitted_by, state FROM delay_reviews WHERE id = $1 FOR UPDATE`,
        [id],
      );
      const dr = drRes.rows[0];
      if (!dr) throw new DomainError('NOT_FOUND', 'Delay review not found.', 404);
      if (dr.submitted_by && dr.submitted_by === actor.userId) {
        throw new DomainError('SELF_APPROVAL_FORBIDDEN', 'Submitter cannot approve their own delay exception.', 403);
      }

      await tx.query(
        `UPDATE delay_reviews
         SET state = $2, reviewer_id = $3, review_note = $4, updated_at = now()
         WHERE id = $1`,
        [id, body.decision, actor.userId, body.note?.trim() || null],
      );

      // Recompute adjusted_deadline as assigned_at + 30m + UNION of all approved delays (A22)
      const assignRes = await tx.query<{ id: string; assigned_at: string }>(
        `SELECT id, assigned_at FROM assignments WHERE id = $1 FOR UPDATE`,
        [dr.assignment_id],
      );
      const assign = assignRes.rows[0];
      if (!assign) throw new DomainError('NOT_FOUND', 'Assignment not found.', 404);
      const delaysRes = await tx.query<{ starts_at: string; ends_at: string }>(
        `SELECT starts_at, ends_at FROM delay_reviews WHERE assignment_id = $1 AND state = 'approved'`,
        [dr.assignment_id],
      );
      const adjusted = computeAdjustedDeadline(
        assign.assigned_at,
        delaysRes.rows.map((r) => ({ startsAt: r.starts_at, endsAt: r.ends_at })),
      );

      await tx.query(
        `UPDATE assignments SET adjusted_deadline = $2, version = version + 1, updated_at = now() WHERE id = $1`,
        [dr.assignment_id, adjusted.toISOString()],
      );

      return { id, decision: body.decision, adjustedDeadline: adjusted.toISOString() };
    });

    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
