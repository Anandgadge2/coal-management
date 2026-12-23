import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, KeyRound } from 'lucide-react';
import { requireSessionActor, hasPermission } from '@/server/auth';
import { AppShell } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function Profile() {
  const actor = await requireSessionActor().catch(() => null);
  if (!actor) redirect('/login');
  const { membership: m } = actor;
  const canManageRoles = hasPermission(actor, 'roles.manage');

  return (
    <AppShell
      actor={actor}
      title="My profile"
      subtitle="Your active account, organisation assignment, and dynamic RBAC permissions."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="profileCard lg:col-span-6">
          <div>
            <span className="initials">
              {actor.displayName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)}
            </span>
            <div>
              <h2>{actor.displayName}</h2>
              <p className="text-xs text-[var(--muted)]">{m.roleName}</p>
            </div>
          </div>
          <dl>
            {Object.entries({
              'Work email': actor.email,
              Role: `${m.roleName} (${m.role})`,
              Organisation: m.orgName,
              Site: m.siteName || 'No single site assigned',
              'Default workspace': m.homePath,
              'Time zone': 'India Standard Time (UTC+05:30)',
            }).map(([key, v]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd className={key === 'Default workspace' ? 'font-mono text-xs' : ''}>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            <Link href="/login" className="primary">
              Switch account
            </Link>
            <Link className="secondary" href="/guide">
              Field guide
            </Link>
            {canManageRoles && (
              <Link className="secondary" href="/roles">
                <KeyRound size={15} /> Manage roles
              </Link>
            )}
          </div>
        </section>

        <section className="profileCard lg:col-span-6">
          <div className="mb-4">
            <span className="tile">
              <ShieldCheck size={20} />
            </span>
            <div>
              <h2>Active permissions</h2>
              <p className="text-xs text-[var(--muted)]">
                {m.permissions.length} permission{m.permissions.length === 1 ? '' : 's'} granted via{' '}
                {m.roleName}
              </p>
            </div>
          </div>
          {m.permissions.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              No module permissions are currently assigned to this role.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 pt-2">
              {m.permissions.map((perm) => (
                <code
                  key={perm}
                  className="rounded-full border border-[#bfe2dc] bg-[var(--tint)] px-3 py-1 text-xs font-mono font-semibold text-[var(--accent-hover)]"
                >
                  {perm}
                </code>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
