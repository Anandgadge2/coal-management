import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  KeyRound,
  Mail,
  Building2,
  MapPin,
  Clock3,
  BookOpen,
  ArrowLeftRight,
  LayoutDashboard,
} from 'lucide-react';
import { requireSessionActor, hasPermission } from '@/server/auth';
import { AppShell } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function Profile() {
  const actor = await requireSessionActor().catch(() => null);
  if (!actor) redirect('/login');
  const { membership: m } = actor;
  const canManageRoles = hasPermission(actor, 'roles.manage');
  const initials = actor.displayName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <AppShell
      actor={actor}
      title="My profile"
      subtitle="Manage your identity, active organisation scope, and granted RBAC permissions."
    >
      <div className="space-y-5">
        {/* Hero Identity Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <span className="inline-grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[var(--tint)] text-xl font-bold text-[var(--accent-hover)] ring-1 ring-[#d7d1fa]">
              {initials}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-xl font-bold tracking-tight text-slate-950">
                  {actor.displayName}
                </h2>
                <span className="inline-flex items-center rounded-full border border-[#d7d1fa] bg-[var(--tint)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--accent-hover)]">
                  {m.roleName}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm text-slate-600">{actor.email}</p>
              <p className="mt-1 truncate text-xs text-slate-500">
                {m.orgName}{m.siteName ? ` · ${m.siteName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={m.homePath || '/supply'}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)]"
            >
              <LayoutDashboard size={15} />
              Workspace
            </Link>
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeftRight size={14} />
              Switch role
            </Link>
          </div>
        </section>

        {/* 4-Card Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active role
            </p>
            <p className="mt-1.5 truncate text-base font-bold text-slate-950">
              {m.roleName}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">{m.role}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Permissions
            </p>
            <p className="mt-1.5 font-mono text-xl font-bold text-slate-950 tabular-nums">
              {m.permissions.length}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Granted dynamically</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Org type
            </p>
            <p className="mt-1.5 text-base font-bold capitalize text-slate-950">
              {m.orgKind}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">{m.orgName}</p>
          </div>
          <div className="rounded-2xl border border-[#d7d1fa] bg-[var(--tint)]/60 p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-hover)]">
              Timezone
            </p>
            <p className="mt-1.5 font-mono text-base font-bold text-slate-950">
              IST +05:30
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--accent-hover)]">Asia/Kolkata</p>
          </div>
        </div>

        {/* 2-Column Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-950">Account & scope details</h3>
            <dl className="divide-y divide-slate-100 text-sm">
              {[
                { icon: Mail, label: 'Work email', value: actor.email, mono: true },
                { icon: Building2, label: 'Organisation', value: m.orgName, mono: false },
                { icon: MapPin, label: 'Assigned site', value: m.siteName || 'All authorised sites', mono: false },
                { icon: Clock3, label: 'Operational timezone', value: 'India Standard Time (UTC+05:30)', mono: false },
              ].map(({ icon: Icon, label, value, mono }) => (
                <div key={label} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <dt className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 shrink-0">
                    <Icon size={14} className="text-slate-400" />
                    {label}
                  </dt>
                  <dd className={`truncate text-right text-xs font-semibold text-slate-900 ${mono ? 'font-mono' : ''}`}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <Link
                href="/guide"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <BookOpen size={14} /> Field guide
              </Link>
              {canManageRoles && (
                <Link
                  href="/roles"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <KeyRound size={14} /> Manage roles
                </Link>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-[var(--accent)]" />
                <h3 className="text-sm font-bold text-slate-950">Active permissions</h3>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 tabular-nums">
                {m.permissions.length}
              </span>
            </div>
            {m.permissions.length === 0 ? (
              <p className="text-sm text-slate-500">
                No module permissions are currently assigned to this role.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {m.permissions.map((perm) => (
                  <code
                    key={perm}
                    className="rounded-full border border-[#d7d1fa] bg-[var(--tint)] px-3 py-1 text-[11px] font-mono font-semibold text-[var(--accent-hover)]"
                  >
                    {perm}
                  </code>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
