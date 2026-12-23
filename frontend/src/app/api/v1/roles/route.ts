import { NextRequest } from 'next/server';
import { requirePermission } from '@/server/auth';
import { query, withTransaction } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { slugifyRoleKey } from '@/domain/rbac';

export async function GET() {
  try {
    await requirePermission('roles.manage');

    const rolesRes = await query<{
      key: string;
      name: string;
      description: string;
      home_path: string;
      is_system: boolean;
      created_at: string;
      member_count: number;
    }>(
      `SELECT
         r.key, r.name, r.description, r.home_path, r.is_system, r.created_at,
         COUNT(DISTINCT m.id) FILTER (WHERE m.active = true)::int AS member_count
       FROM roles r
       LEFT JOIN memberships m ON m.role = r.key
       GROUP BY r.key, r.name, r.description, r.home_path, r.is_system, r.created_at
       ORDER BY r.is_system DESC, r.name ASC`,
    );

    const permsRes = await query<{
      key: string;
      module: string;
      label: string;
      description: string;
    }>(
      `SELECT key, module, label, description FROM permissions ORDER BY module ASC, key ASC`,
    );

    const mappingsRes = await query<{ role_key: string; permission_key: string }>(
      `SELECT role_key, permission_key FROM role_permissions`,
    );

    const mapByRole = new Map<string, string[]>();
    for (const m of mappingsRes.rows) {
      const list = mapByRole.get(m.role_key) ?? [];
      list.push(m.permission_key);
      mapByRole.set(m.role_key, list);
    }

    return jsonOk({
      roles: rolesRes.rows.map((r) => ({
        key: r.key,
        name: r.name,
        description: r.description,
        homePath: r.home_path,
        isSystem: r.is_system,
        memberCount: r.member_count,
        permissions: mapByRole.get(r.key) ?? [],
      })),
      permissions: permsRes.rows,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission('roles.manage');
    const body = (await req.json()) as {
      key?: string;
      name?: string;
      description?: string;
      homePath?: string;
      permissions?: string[];
    };

    const name = body.name?.trim();
    if (!name || name.length < 2) {
      throw new DomainError('INVALID_INPUT', 'Role name must be at least 2 characters.', 422);
    }

    const key = slugifyRoleKey(body.key?.trim() || name);
    if (!key || key.length < 2) {
      throw new DomainError('INVALID_INPUT', 'Role key must contain at least 2 letters or digits.', 422);
    }

    const description = body.description?.trim() ?? '';
    const homePath = body.homePath?.trim() || '/profile';
    const permKeys = Array.from(new Set(body.permissions ?? []));

    const created = await withTransaction(async (tx) => {
      const existing = await tx.query<{ key: string }>(
        `SELECT key FROM roles WHERE key = $1 LIMIT 1`,
        [key],
      );
      if (existing.rows[0]) {
        throw new DomainError('ROLE_EXISTS', `Role key "${key}" already exists.`, 409);
      }

      await tx.query(
        `INSERT INTO roles (key, name, description, home_path, is_system)
         VALUES ($1, $2, $3, $4, false)`,
        [key, name, description, homePath],
      );

      for (const permKey of permKeys) {
        await tx.query(
          `INSERT INTO role_permissions (role_key, permission_key)
           VALUES ($1, $2)
           ON CONFLICT (role_key, permission_key) DO NOTHING`,
          [key, permKey],
        );
      }

      await tx.query(
        `INSERT INTO audit (actor_id, org_id, action, record_type, details)
         VALUES ($1, $2, 'role.create', 'role', $3::jsonb)`,
        [
          actor.userId,
          actor.membership.orgId,
          JSON.stringify({ key, name, homePath, permissions: permKeys }),
        ],
      );

      return {
        key,
        name,
        description,
        homePath,
        isSystem: false,
        memberCount: 0,
        permissions: permKeys,
      };
    });

    return jsonOk({ role: created }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
