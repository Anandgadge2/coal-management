import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireSessionActor(['supplier_officer', 'supervisor', 'administrator']);
    const { id } = await context.params;
    const body = await readJsonBody<{
      awardRef?: string;
      kg?: string | number;
      proofRef?: string;
      incremental?: boolean;
    }>(req);

    const awardRef = body.awardRef?.trim();
    const kg = Number(body.kg);
    if (!awardRef || !Number.isInteger(kg) || kg <= 0) {
      throw new DomainError('INVALID_INPUT', 'awardRef and positive integer kg are required.', 422);
    }

    const res = await query<{ id: string }>(
      `INSERT INTO auction_awards (schedule_id, award_ref, kg, proof_ref, incremental)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [id, awardRef, String(kg), body.proofRef?.trim() || null, body.incremental !== false],
    );
    const row = res.rows[0];
    if (!row) throw new DomainError('INTERNAL_ERROR', 'Failed to record award.', 500);
    return jsonOk({ id: row.id, awardRef, kg: String(kg) }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
