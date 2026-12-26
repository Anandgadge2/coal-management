import { redirect } from 'next/navigation';
import { requirePermission } from '@/server/auth';
import { query } from '@/server/db';
import { getOrSetCache } from '@/server/cache';
import { AppShell } from '@/components/AppShell';
import { RolesClient } from './RolesClient';

export const dynamic = 'force-dynamic';

export default async function RolesPage() {
  const actor = await requirePermission('roles.manage').catch(() => null);
  if (!actor) redirect('/login');

  const data = await getOrSetCache('roles:page', 15_000, async () => {
    const [rolesRes, permsRes, mapRes, membersRes] = await Promise.all([
      query<{
        key: string;
        name: string;
        description: string;
        home_path: string;
        is_system: boolean;
        member_count: number;
      }>(
        `SELECT
           r.key, r.name, r.description, r.home_path, r.is_system,
           COUNT(DISTINCT m.id) FILTER (WHERE m.active = true)::int AS member_count
         FROM roles r
         LEFT JOIN memberships m ON m.role = r.key
         GROUP BY r.key, r.name, r.description, r.home_path, r.is_system
         ORDER BY r.is_system DESC, r.name ASC`,
      ),
      query<{
        key: string;
        module: string;
        label: string;
        description: string;
      }>(`SELECT key, module, label, description FROM permissions ORDER BY module ASC, key ASC`),
      query<{ role_key: string; permission_key: string }>(
        `SELECT role_key, permission_key FROM role_permissions`,
      ),
      query<{
        id: string;
        display_name: string;
        email: string;
        org_name: string;
        role: string;
        active: boolean;
      }>(
        `SELECT m.id, u.display_name, u.email, o.name AS org_name, m.role, m.active
         FROM memberships m
         JOIN users u ON u.id = m.user_id
         JOIN organisations o ON o.id = m.org_id
         ORDER BY u.display_name ASC`,
      ),
    ]);

    const permMap = new Map<string, string[]>();
    for (const row of mapRes.rows) {
      const arr = permMap.get(row.role_key) ?? [];
      arr.push(row.permission_key);
      permMap.set(row.role_key, arr);
    }

    return {
      initialRoles: rolesRes.rows.map((r) => ({
        key: r.key,
        name: r.name,
        description: r.description,
        homePath: r.home_path,
        isSystem: r.is_system,
        memberCount: r.member_count,
        permissions: permMap.get(r.key) ?? [],
      })),
      permissions: permsRes.rows,
      initialMembers: membersRes.rows.map((m) => ({
        id: m.id,
        displayName: m.display_name,
        email: m.email,
        orgName: m.org_name,
        role: m.role,
        active: m.active,
      })),
    };
  });

  return (
    <AppShell
      actor={actor}
      title="Roles & permissions"
      subtitle="Configure dynamic role-based access control (RBAC), create custom roles, and assign permissions live."
    >
      <RolesClient
        initialRoles={data.initialRoles}
        permissions={data.permissions}
        initialMembers={data.initialMembers}
      />
    </AppShell>
  );
}
