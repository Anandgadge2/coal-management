import { NextRequest } from 'next/server';
import { requirePermission } from '@/server/auth';
import { withTransaction } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission('roles.manage');
    const body = (await req.json()) as {
      membershipId?: string;
      role?: string;
    };

    if (!body.membershipId || !body.role?.trim()) {
      throw new DomainError('INVALID_INPUT', 'membershipId and role key are required.', 422);
    }

    const roleKey = body.role.trim();

    const updated = await withTransaction(async (tx) => {
      const roleRes = await tx.query<{ key: string; name: string }>(
        `SELECT key, name FROM roles WHERE key = $1 LIMIT 1`,
        [roleKey],
      );
      if (!roleRes.rows[0]) {
        throw new DomainError('ROLE_NOT_FOUND', `Role "${roleKey}" does not exist.`, 404);
      }

      const memRes = await tx.query<{ id: string; role: string }>(
        `UPDATE memberships SET role = $2 WHERE id = $1 RETURNING id, role`,
        [body.membershipId, roleKey],
      );
      if (!memRes.rows[0]) {
        throw new DomainError('NOT_FOUND', 'Membership not found.', 404);
      }

      await tx.query(
        `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
         VALUES ($1, $2, 'membership.role_assign', 'membership', $3, $4::jsonb)`,
        [actor.userId, actor.membership.orgId, body.membershipId, JSON.stringify({ role: roleKey })],
      );

      return {
        membershipId: body.membershipId,
        role: roleKey,
        roleName: roleRes.rows[0].name,
      };
    });

    return jsonOk(updated);
  } catch (err) {
    return jsonError(err);
  }
}
