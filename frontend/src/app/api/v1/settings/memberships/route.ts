import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(['administrator']);
    const body = (await req.json()) as {
      membershipId?: string;
      active?: boolean;
    };

    if (!body.membershipId || typeof body.active !== 'boolean') {
      throw new DomainError('INVALID_INPUT', 'membershipId and active boolean are required.', 422);
    }

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: 'POST /api/v1/settings/memberships',
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const res = await tx.query<{ id: string }>(
          `UPDATE memberships SET active = $2 WHERE id = $1 RETURNING id`,
          [body.membershipId, body.active],
        );
        if (!res.rows[0]) {
          throw new DomainError('NOT_FOUND', 'Membership not found.', 404);
        }
        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'membership.toggle', 'membership', $3, $4::jsonb)`,
          [actor.userId, actor.membership.orgId, body.membershipId, JSON.stringify({ active: body.active })],
        );
        return {
          status: 200,
          payload: { membershipId: body.membershipId, active: body.active },
        };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
