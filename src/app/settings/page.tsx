import { redirect } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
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

  const memRes = await query<{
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
     ORDER BY o.name ASC, m.role ASC`,
  );

  return (
    <AppShell
      actor={actor}
      title="Settings & stakeholder decisions"
      subtitle="Manage memberships, review active policy versions, and track open stakeholder sign-offs."
    >
      <SettingsClient
        isAdmin={actor.membership.role === 'administrator'}
        initialMemberships={memRes.rows.map((m) => ({
          id: m.id,
          displayName: m.display_name,
          email: m.email,
          orgName: m.org_name,
          role: m.role,
          active: m.active,
        }))}
      />
    </AppShell>
  );
}
