import { redirect } from 'next/navigation';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { requireSessionActor, hasPermission } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { SettingsClient } from './SettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const actor = await requireSessionActor([
    'administrator',
    'supervisor',
    'supplier_officer',
  ]).catch(() => null);
  if (!actor) redirect('/login');

  const canManageRoles = hasPermission(actor, 'roles.manage');

  const memRes = await query<{
    id: string;
    display_name: string;
    email: string;
    org_name: string;
    role: string;
    role_name: string | null;
    active: boolean;
  }>(
    `SELECT m.id, u.display_name, u.email, o.name AS org_name, m.role, r.name AS role_name, m.active
     FROM memberships m
     JOIN users u ON u.id = m.user_id
     JOIN organisations o ON o.id = m.org_id
     LEFT JOIN roles r ON r.key = m.role
     ORDER BY o.name ASC, m.role ASC`,
  );

  const rolesRes = await query<{ key: string; name: string; is_system: boolean }>(
    `SELECT key, name, is_system FROM roles ORDER BY is_system DESC, name ASC`,
  );

  return (
    <AppShell
      actor={actor}
      title="Settings & stakeholder decisions"
      subtitle="Manage memberships, assign dynamic roles, and review active policy assumptions."
      action={
        canManageRoles ? (
          <Link href="/roles" className="primary">
            <KeyRound size={16} />
            Manage roles & permissions
          </Link>
        ) : undefined
      }
    >
      <SettingsClient
        isAdmin={actor.membership.role === 'administrator' || canManageRoles}
        roles={rolesRes.rows.map((r) => ({
          key: r.key,
          name: r.name,
          isSystem: r.is_system,
        }))}
        initialMemberships={memRes.rows.map((m) => ({
          id: m.id,
          displayName: m.display_name,
          email: m.email,
          orgName: m.org_name,
          role: m.role,
          roleName: m.role_name || m.role.replaceAll('_', ' '),
          active: m.active,
        }))}
      />
    </AppShell>
  );
}
