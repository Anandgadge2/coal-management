import { requireSessionActor } from '@/server/auth';
import { withTransaction } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { evaluateArrivalTimeliness } from '@/domain/fifo';

export async function POST(req: Request) {
  try {
    const actor = await requireSessionActor(['gate_officer', 'supervisor', 'administrator']);
    const body = await readJsonBody<{
      assignmentId?: string;
      gateId?: string;
      observedPlate?: string;
    }>(req);

    if (!body.assignmentId || !body.gateId?.trim() || !body.observedPlate?.trim()) {
      throw new DomainError('INVALID_INPUT', 'assignmentId, gateId, and observedPlate are required.', 422);
    }

    const result = await withTransaction(async (tx) => {
      const res = await tx.query<{
        id: string;
        adjusted_deadline: string;
        state: string;
        plate_no: string;
      }>(
        `SELECT a.id, a.adjusted_deadline, a.state, v.plate AS plate_no
         FROM assignments a
         JOIN queue_entries qe ON qe.id = a.entry_id
         JOIN vehicles v ON v.id = qe.vehicle_id
         WHERE a.id = $1
         FOR UPDATE OF a`,
        [body.assignmentId],
      );
      const assignment = res.rows[0];
      if (!assignment) throw new DomainError('NOT_FOUND', 'Assignment not found.', 404);
      if (assignment.state === 'cancelled') {
        throw new DomainError('ASSIGNMENT_CANCELLED', 'Cannot log arrival for a cancelled assignment.', 409);
      }

      const normInput = body.observedPlate!.replace(/\s+/g, '').toUpperCase();
      const normExpected = assignment.plate_no.replace(/\s+/g, '').toUpperCase();
      const nowIso = new Date().toISOString();

      let outcome: 'accepted' | 'late' | 'plate_mismatch' = 'accepted';
      if (normInput !== normExpected) {
        outcome = 'plate_mismatch';
      } else if (evaluateArrivalTimeliness(nowIso, assignment.adjusted_deadline) === 'late') {
        outcome = 'late';
      }

      const ins = await tx.query<{ id: string }>(
        `INSERT INTO gate_arrivals (assignment_id, gate_id, officer_id, observed_plate, observed_at, outcome)
         VALUES ($1, $2, $3, $4, $5::timestamptz, $6)
         RETURNING id`,
        [assignment.id, body.gateId!.trim(), actor.userId, normInput, nowIso, outcome],
      );

      if (outcome === 'accepted') {
        await tx.query(
          `UPDATE assignments SET state = 'arrived', version = version + 1, updated_at = now() WHERE id = $1`,
          [assignment.id],
        );
      }

      const inserted = ins.rows[0];
      if (!inserted) throw new DomainError('INTERNAL_ERROR', 'Failed to record arrival.', 500);

      return {
        id: inserted.id,
        assignmentId: assignment.id,
        observedAt: nowIso,
        adjustedDeadline: assignment.adjusted_deadline,
        outcome,
      };
    });

    return jsonOk(result, 201);
  } catch (err) {
    return jsonError(err);
  }
}
