import { redirect } from 'next/navigation';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { requireSessionActor, hasAnyPermission, hasPermission } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { SettingsClient } from './SettingsClient';
import { SettingsOnboardingPanel, type OrgOption } from './SettingsOnboardingPanel';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const actor = await requireSessionActor([
    'administrator',
    'supervisor',
    'supplier_officer',
  ]).catch(() => null);
  if (!actor) redirect('/login');

  const canManageRoles = hasPermission(actor, 'roles.manage');
  const canManageOrgsUsers = hasAnyPermission(actor, ['settings.manage', 'roles.manage']);

  const [memRes, rolesRes, orgSetRes, siteRes, orgsRes] = await Promise.all([
    query<{
      id: string;
      display_name: string;
      email: string;
      org_name: string;
      site_name: string | null;
      role: string;
      role_name: string | null;
      active: boolean;
    }>(
      `SELECT m.id, u.display_name, u.email, o.name AS org_name, s.name AS site_name,
              m.role, r.name AS role_name, m.active
       FROM memberships m
       JOIN users u ON u.id = m.user_id
       JOIN organisations o ON o.id = m.org_id
       LEFT JOIN sites s ON s.id = m.site_id
       LEFT JOIN roles r ON r.key = m.role
       ORDER BY o.name ASC, m.role ASC, u.display_name ASC, s.name ASC NULLS FIRST`,
    ),
    query<{ key: string; name: string; is_system: boolean }>(
      `SELECT key, name, is_system FROM roles ORDER BY is_system DESC, name ASC`,
    ),
    query<{
      gps_enabled: boolean;
      finance_enabled: boolean;
      max_vehicles: number | null;
      max_drivers: number | null;
      max_trips_daily: number | null;
      quota_timezone: string;
      revision: number;
    }>(
      `SELECT gps_enabled, finance_enabled, max_vehicles, max_drivers, max_trips_daily, quota_timezone, revision
       FROM org_settings WHERE org_id = $1`,
      [actor.membership.orgId],
    ),
    query<{ id: string; name: string }>(
      `SELECT id, name FROM sites ORDER BY name ASC LIMIT 1`,
    ),
    query<OrgOption>(
      `SELECT o.id, o.name, o.kind, o.status,
              COALESCE((SELECT COUNT(*) FROM memberships m WHERE m.org_id = o.id), 0)::int AS member_count,
              COALESCE((SELECT COUNT(*) FROM sites s WHERE s.supplier_id = o.id), 0)::int AS site_count,
              COALESCE((SELECT COUNT(*) FROM vehicles v WHERE v.carrier_id = o.id), 0)::int AS vehicle_count,
              COALESCE((SELECT COUNT(*) FROM drivers d WHERE d.carrier_id = o.id), 0)::int AS driver_count
       FROM organisations o
       ORDER BY o.name ASC`,
    ),
  ]);

  const orgRow = orgSetRes.rows[0];

  return (
    <AppShell
      actor={actor}
      title="Settings & governance"
      subtitle="Organisation configuration, member access, policy previews, and pilot decisions."
      action={
        canManageRoles ? (
          <Link
            href="/roles"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)]"
          >
            <KeyRound size={15} />
            Manage roles & RBAC
          </Link>
        ) : undefined
      }
    >
      <div className="space-y-5">
        <SettingsOnboardingPanel
          orgs={orgsRes.rows}
          roles={rolesRes.rows.map((r) => ({ key: r.key, name: r.name }))}
          canManage={canManageOrgsUsers}
        />
        <SettingsClient
        isAdmin={actor.membership.role === 'administrator' || canManageRoles}
        defaultSiteId={siteRes.rows[0]?.id ?? 'default'}
        defaultSiteName={siteRes.rows[0]?.name ?? 'Talcher Lingaraj Siding'}
        initialOrgSettings={{
          gpsEnabled: orgRow?.gps_enabled ?? false,
          financeEnabled: orgRow?.finance_enabled ?? false,
          maxVehicles: orgRow?.max_vehicles ?? null,
          maxDrivers: orgRow?.max_drivers ?? null,
          maxTripsDaily: orgRow?.max_trips_daily ?? null,
          quotaTimezone: orgRow?.quota_timezone ?? 'Asia/Kolkata',
          revision: orgRow?.revision ?? 1,
        }}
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
          siteName: m.site_name || 'All sites',
          role: m.role,
          roleName: m.role_name || m.role.replaceAll('_', ' '),
          active: m.active,
        }))}
      />
      </div>
    </AppShell>
  );
}
