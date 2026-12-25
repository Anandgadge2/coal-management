import { NextRequest } from 'next/server';
import { invalidateActorCache, requirePermission } from '@/server/auth';
import { withTransaction } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  try {
    const actor = await requirePermission('roles.manage');
    const { key } = await context.params;
    const body = (await req.json()) as {
      name?: string;
      description?: string;
      homePath?: string;
      permissions?: string[];
    };

    const updated = await withTransaction(async (tx) => {
      const existingRes = await tx.query<{
        key: string;
        name: string;
        description: string;
        home_path: string;
        is_system: boolean;
      }>(`SELECT key, name, description, home_path, is_system FROM roles WHERE key = $1 LIMIT 1`, [
        key,
      ]);

      const existing = existingRes.rows[0];
      if (!existing) {
        throw new DomainError('NOT_FOUND', `Role "${key}" not found.`, 404);
      }

      const nextName = body.name?.trim() || existing.name;
      const nextDescription =
        typeof body.description === 'string' ? body.description.trim() : existing.description;
      const nextHomePath = body.homePath?.trim() || existing.home_path;

      await tx.query(
        `UPDATE roles SET name = $2, description = $3, home_path = $4 WHERE key = $1`,
        [key, nextName, nextDescription, nextHomePath],
      );

      let nextPermissions: string[] | null = null;
      if (Array.isArray(body.permissions)) {
        nextPermissions = Array.from(new Set(body.permissions));
        if (key === 'administrator' && !nextPermissions.includes('roles.manage')) {
          nextPermissions.push('roles.manage');
        }
        await tx.query(`DELETE FROM role_permissions WHERE role_key = $1`, [key]);
        for (const permKey of nextPermissions) {
          await tx.query(
            `INSERT INTO role_permissions (role_key, permission_key)
             VALUES ($1, $2)
             ON CONFLICT (role_key, permission_key) DO NOTHING`,
            [key, permKey],
          );
        }
      }

      const permRows =
        nextPermissions ??
        (
          await tx.query<{ permission_key: string }>(
            `SELECT permission_key FROM role_permissions WHERE role_key = $1`,
            [key],
          )
        ).rows.map((p) => p.permission_key);

      await tx.query(
        `INSERT INTO audit (actor_id, org_id, action, record_type, details)
         VALUES ($1, $2, 'role.update', 'role', $3::jsonb)`,
        [
          actor.userId,
          actor.membership.orgId,
          JSON.stringify({ key, name: nextName, homePath: nextHomePath, permissions: permRows }),
        ],
      );

      return {
        key,
        name: nextName,
        description: nextDescription,
        homePath: nextHomePath,
        isSystem: existing.is_system,
        permissions: permRows,
      };
    });

    invalidateActorCache();
    return jsonOk({ role: updated });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  try {
    const actor = await requirePermission('roles.manage');
    const { key } = await context.params;

    await withTransaction(async (tx) => {
      const existingRes = await tx.query<{ key: string; is_system: boolean }>(
        `SELECT key, is_system FROM roles WHERE key = $1 LIMIT 1`,
        [key],
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        throw new DomainError('NOT_FOUND', `Role "${key}" not found.`, 404);
      }
      if (existing.is_system) {
        throw new DomainError('SYSTEM_ROLE', 'Built-in system roles cannot be deleted.', 409);
      }

      const memCount = await tx.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM memberships WHERE role = $1`,
        [key],
      );
      if ((memCount.rows[0]?.cnt ?? 0) > 0) {
        throw new DomainError(
          'ROLE_IN_USE',
          'Reassign all members using this role before deleting it.',
          409,
        );
      }

      await tx.query(`DELETE FROM roles WHERE key = $1`, [key]);
      await tx.query(
        `INSERT INTO audit (actor_id, org_id, action, record_type, details)
         VALUES ($1, $2, 'role.delete', 'role', $3::jsonb)`,
        [actor.userId, actor.membership.orgId, JSON.stringify({ key })],
      );
    });

    invalidateActorCache();
    return jsonOk({ deleted: key });
  } catch (err) {
    return jsonError(err);
  }
}
