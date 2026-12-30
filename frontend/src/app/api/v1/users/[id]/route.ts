import { hasPermission, requireAnyPermission, invalidateActorCache } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { query, withTransaction } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['settings.manage', 'roles.manage']);
    const { id } = await context.params; // membershipId or userId
    const body = await readJsonBody<{
      displayName?: string;
      email?: string;
      orgId?: string;
      role?: string;
      active?: boolean;
    }>(req);

    const existing = await query<{
      user_id: string;
      membership_id: string;
      display_name: string;
      email: string;
      org_id: string;
      role: string;
      active: boolean;
    }>(
      `SELECT u.id AS user_id, m.id AS membership_id, u.display_name, u.email, m.org_id, m.role, m.active
       FROM memberships m
       JOIN users u ON u.id = m.user_id
       WHERE m.id = $1 OR u.id = $1
       LIMIT 1`,
      [id],
    );
    const cur = existing.rows[0];
    if (!cur) throw new DomainError('NOT_FOUND', 'User membership not found.', 404);

    const displayName = body.displayName !== undefined ? body.displayName.trim() : cur.display_name;
    const email = body.email !== undefined ? body.email.trim().toLowerCase() : cur.email;
    const orgId = body.orgId !== undefined ? body.orgId.trim() : cur.org_id;
    const role = body.role !== undefined ? body.role.trim() : cur.role;
    const active = body.active !== undefined ? Boolean(body.active) : cur.active;

    if (displayName.length < 2) {
      throw new DomainError('INVALID_NAME', 'Display name must be at least 2 characters.', 422);
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new DomainError('INVALID_EMAIL', 'Enter a valid email address.', 422);
    }
    // Prevent privilege escalation on PATCH
    if (
      (cur.role === 'administrator' || role === 'administrator') &&
      !hasPermission(actor, 'roles.manage')
    ) {
      throw new DomainError(
        'FORBIDDEN_ROLE_ESCALATION',
        'Only roles.manage can modify or grant the administrator role.',
        403,
      );
    }

    await withTransaction(async (tx) => {
      await tx.query(
        `UPDATE users SET display_name = $1, email = $2 WHERE id = $3`,
        [displayName, email, cur.user_id],
      );
      await tx.query(
        `UPDATE memberships SET org_id = $1, role = $2, active = $3 WHERE id = $4`,
        [orgId, role, active, cur.membership_id],
      );
      await tx.query(
        `UPDATE drivers SET full_name = $1, carrier_id = $2, active = $3 WHERE user_id = $4`,
        [displayName, orgId, active, cur.user_id],
      );
      await tx.query(
        `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
         VALUES ($1, $2, 'user.update', 'user', $3, $4::jsonb)`,
        [actor.userId, actor.membership.orgId, cur.user_id, JSON.stringify({ displayName, email, role, active })],
      );
    });

    invalidateActorCache(cur.user_id);
    invalidateCachePrefix('master-options:');
    return jsonOk({ updated: true, userId: cur.user_id, membershipId: cur.membership_id });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission(['roles.manage']);
    const { id } = await context.params;

    const existing = await query<{ user_id: string; membership_id: string; email: string }>(
      `SELECT u.id AS user_id, m.id AS membership_id, u.email
       FROM memberships m
       JOIN users u ON u.id = m.user_id
       WHERE m.id = $1 OR u.id = $1
       LIMIT 1`,
      [id],
    );
    const cur = existing.rows[0];
    if (!cur) throw new DomainError('NOT_FOUND', 'User membership not found.', 404);
    if (cur.user_id === actor.userId) {
      throw new DomainError('CANNOT_DELETE_SELF', 'You cannot delete your own active account.', 409);
    }

    const links = await query<{ cnt: number }>(
      `SELECT (
         COALESCE((SELECT COUNT(*) FROM trips t JOIN drivers d ON d.id = t.driver_id WHERE d.user_id = $1), 0) +
         COALESCE((SELECT COUNT(*) FROM trips t WHERE t.created_by = $1), 0) +
         COALESCE((SELECT COUNT(*) FROM nominations n WHERE n.created_by = $1), 0) +
         COALESCE((SELECT COUNT(*) FROM queue_entries qe JOIN drivers d ON d.id = qe.driver_id WHERE d.user_id = $1), 0)
       )::int AS cnt`,
      [cur.user_id],
    );
    if ((links.rows[0]?.cnt ?? 0) > 0) {
      throw new DomainError(
        'USER_IN_USE',
        'Cannot delete this user because they are linked to trips, nominations, or queue entries. Deactivate instead.',
        409,
      );
    }

    await withTransaction(async (tx) => {
      await tx.query(`DELETE FROM drivers WHERE user_id = $1`, [cur.user_id]);
      await tx.query(`DELETE FROM memberships WHERE user_id = $1`, [cur.user_id]);
      await tx.query(`DELETE FROM users WHERE id = $1`, [cur.user_id]);
    });

    invalidateActorCache(cur.user_id);
    invalidateCachePrefix('master-options:');
    return jsonOk({ deleted: true, id: cur.user_id });
  } catch (err) {
    return jsonError(err);
  }
}
