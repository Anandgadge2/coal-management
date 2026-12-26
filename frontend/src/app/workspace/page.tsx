import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileBarChart2,
  KeyRound,
  Layers,
  ListOrdered,
  MapPin,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { getSessionActor, hasPermission } from '@/server/auth';
import { query } from '@/server/db';
import { getOrSetCache } from '@/server/cache';
import { AppShell } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

function fmtTonnes(kg: number): string {
  const mt = kg / 1000;
  return `${mt.toLocaleString('en-IN', { maximumFractionDigits: 1 })} t`;
}

export default async function WorkspaceOverviewPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  const { kpi, auditRows } = await getOrSetCache('workspace:overview', 30_000, async () => {
    const [kpiRes, auditRes] = await Promise.all([
      query<{
        published_kg: string;
        approved_kg: string;
        lifted_kg: string;
        held_kg: string;
        pending_requests: number;
        active_trips: number;
        open_exceptions: number;
        site_count: number;
      }>(
        `SELECT
           COALESCE((SELECT SUM(total_kg) FROM listings WHERE status = 'published'), 0)::text AS published_kg,
           COALESCE((SELECT SUM(approved_kg) FROM listings WHERE status = 'published'), 0)::text AS approved_kg,
           COALESCE((SELECT SUM(lifted_kg) FROM buckets), 0)::text AS lifted_kg,
           COALESCE((SELECT SUM(held_kg) FROM buckets), 0)::text AS held_kg,
           COALESCE((SELECT COUNT(*) FROM requests WHERE state = 'pending'), 0)::int AS pending_requests,
           COALESCE((SELECT COUNT(*) FROM trips WHERE state IN ('assigned', 'pass_issued', 'admitted')), 0)::int AS active_trips,
           COALESCE((SELECT COUNT(*) FROM exceptions WHERE state IN ('open', 'in_review')), 0)::int AS open_exceptions,
           COALESCE((SELECT COUNT(*) FROM sites), 0)::int AS site_count`,
      ).catch(() => ({
        rows: [
          {
            published_kg: '0',
            approved_kg: '0',
            lifted_kg: '0',
            held_kg: '0',
            pending_requests: 0,
            active_trips: 0,
            open_exceptions: 0,
            site_count: 0,
          },
        ],
      })),
      query<{
        id: string;
        action: string;
        record_type: string;
        created_at: string;
      }>(
        `SELECT id, action, record_type, created_at
         FROM audit
         ORDER BY created_at DESC
         LIMIT 6`,
      ).catch(() => ({ rows: [] })),
    ]);

    return { kpi: kpiRes.rows[0]!, auditRows: auditRes.rows };
  });
  const publishedKg = Number(kpi.published_kg);
  const approvedKg = Number(kpi.approved_kg);
  const liftedKg = Number(kpi.lifted_kg);
  const heldKg = Number(kpi.held_kg);
  const allocPct = publishedKg > 0 ? Math.round((approvedKg / publishedKg) * 100) : 0;

  const quickActions = [
    {
      href: '/supply',
      title: 'Supply Windows',
      desc: 'Publish buyer-facing FCFS lifting windows.',
      icon: Boxes,
      show: hasPermission(actor, 'supply.view'),
    },
    {
      href: '/supply/schedules',
      title: 'Monthly Schedules',
      desc: 'Baseline site plans & e-auction awards.',
      icon: CalendarDays,
      show: hasPermission(actor, 'supply.view') || hasPermission(actor, 'queue.decide'),
    },
    {
      href: '/queue',
      title: 'FCFS Request Queue',
      desc: 'Approve pending buyer requests in order.',
      icon: ListOrdered,
      show: hasPermission(actor, 'queue.view'),
    },
    {
      href: '/allocations',
      title: 'Allocations Ledger',
      desc: 'Monitor buckets, holds & carrier splits.',
      icon: Layers,
      show: true,
    },
    {
      href: '/analytics',
      title: 'Analytics & Insights',
      desc: 'Fulfillment charts & site velocity.',
      icon: BarChart3,
      show: hasPermission(actor, 'reports.view'),
    },
    {
      href: '/reports',
      title: 'Operations Reports',
      desc: 'Reconciled ledger & CSV statements.',
      icon: FileBarChart2,
      show: hasPermission(actor, 'reports.view'),
    },
    {
      href: '/operations/exceptions',
      title: 'Exceptions Desk',
      desc: 'Resolve excess load & cutoff alerts.',
      icon: ShieldAlert,
      show: hasPermission(actor, 'queue.view') || hasPermission(actor, 'weights.settle'),
    },
    {
      href: '/admin/sites',
      title: 'Sites & Sidings',
      desc: 'Manage active mines, gates & sidings.',
      icon: MapPin,
      show: hasPermission(actor, 'settings.view') || hasPermission(actor, 'roles.manage'),
    },
    {
      href: '/roles',
      title: 'Roles & Permissions',
      desc: 'Configure dynamic RBAC policies.',
      icon: KeyRound,
      show: hasPermission(actor, 'roles.manage'),
    },
  ].filter((a) => a.show);

  return (
    <AppShell
      actor={actor}
      title="Operations Overview"
      subtitle={`Welcome back, ${actor.displayName} — live corridor summary and quick links for your active role.`}
      action={
        <Link
          href={actor.membership.homePath || '/supply'}
          className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
        >
          Open Role Home
          <ArrowRight size={14} />
        </Link>
      }
    >
      {/* 6-Card Executive KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <div className="kpi-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              Published
            </p>
            <Boxes size={15} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-white">
            {fmtTonnes(publishedKg)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">{kpi.site_count} active site(s)</p>
        </div>

        <div className="kpi-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              Approved
            </p>
            <CheckCircle2 size={15} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-[#f59723]">
            {fmtTonnes(approvedKg)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">{allocPct}% allocated</p>
        </div>

        <div className="kpi-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              Lifted
            </p>
            <Layers size={15} className="text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-white">
            {fmtTonnes(liftedKg)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Settled net coal</p>
        </div>

        <div className="kpi-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              Held at Gate
            </p>
            <Clock3 size={15} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-[#f59723]">
            {fmtTonnes(heldKg)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Active bucket holds</p>
        </div>

        <div className="kpi-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              Active Trips
            </p>
            <Truck size={15} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-white">
            {kpi.active_trips}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {kpi.pending_requests} pending queue
          </p>
        </div>

        <div className="kpi-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              Exceptions
            </p>
            <ShieldAlert size={15} className="text-rose-400" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-[#f59723]">
            {kpi.open_exceptions}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Open review items</p>
        </div>
      </div>

      {/* Main Split: Quick Actions + Role Scope & Audit Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Quick Launch Grid */}
        <section className="xl:col-span-8 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#f59723]">
            Quick Workspace Actions
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {quickActions.map(({ href, title, desc, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                prefetch={true}
                className="group kpi-card p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <span className="inline-grid h-9 w-9 place-items-center border border-[#f59723]/30 bg-[#f59723]/10 text-[#f59723]">
                    <Icon size={17} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wide text-white group-hover:text-[#f59723] transition">
                      {title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-400">{desc}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#f59723]">
                  Open <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Right Column: Active Scope + Recent Audit Feed */}
        <div className="xl:col-span-4 space-y-5">
          <section className="border border-white/10 bg-[#111111] p-5 space-y-3.5">
            <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
              <Building2 size={16} className="text-[#f59723]" />
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
                Active Access Scope
              </h2>
            </div>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-neutral-400">Organisation</dt>
                <dd className="font-semibold text-white text-right">
                  {actor.membership.orgName}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-neutral-400">Role</dt>
                <dd className="font-bold text-[#f59723] text-right">
                  {actor.membership.roleName}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-neutral-400">Tenant Type</dt>
                <dd className="font-mono uppercase text-neutral-200">
                  {actor.membership.orgKind}
                </dd>
              </div>
              {actor.membership.siteName && (
                <div className="flex justify-between gap-3">
                  <dt className="text-neutral-400">Assigned Site</dt>
                  <dd className="font-semibold text-white text-right">
                    {actor.membership.siteName}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3 border-t border-white/10 pt-2.5">
                <dt className="text-neutral-400">Permissions Granted</dt>
                <dd className="font-mono font-bold text-[#f59723]">
                  {actor.membership.permissions.length}
                </dd>
              </div>
            </dl>
          </section>

          <section className="border border-white/10 bg-[#111111] overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
                Recent Audit Activity
              </h2>
              <Link
                href="/admin/audit"
                className="text-[11px] font-semibold text-[#f59723] hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="divide-y divide-white/8">
              {auditRows.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-neutral-500">
                  No recent audit events recorded.
                </p>
              ) : (
                auditRows.map((ev) => (
                  <div
                    key={ev.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-semibold text-white truncate">
                        {ev.action}
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                        {ev.record_type}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] text-neutral-400 whitespace-nowrap">
                      {new Date(ev.created_at).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
