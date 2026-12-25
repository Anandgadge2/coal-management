import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Boxes,
  ListOrdered,
  Layers,
  Truck,
  QrCode,
  Scale,
  CheckCircle2,
  ShieldAlert,
  Clock3,
} from 'lucide-react';
import { PublicPageShell } from '@/components/PublicChrome';
import { getSessionActor } from '@/server/auth';

export const metadata: Metadata = {
  title: 'Operations Workflow · CoalFlow',
  description:
    'End-to-end 6-stage coal logistics workflow from supply window publishing and strict FCFS queueing to QR gate admission and manual weighbridge reconciliation.',
};

const STAGES = [
  {
    id: 'supply',
    step: '01',
    icon: Boxes,
    actor: 'Supplier Officer',
    title: 'Publish monthly supply windows',
    summary:
      'Create lifting windows per mine or siding with coal grade, open/close timestamps in IST, eligible lifting dates, total tonnage in integer kilograms, and quota policy selection.',
    rules: [
      'Choose Rolling 3-Day or Fixed 3-Day quota bucket release rules before publishing.',
      'Draft listings stay invisible to buyers until explicitly verified and published.',
      'Every policy edit increments the immutable listing version counter.',
    ],
    tone: 'kpi-blue',
    iconCls: 'bg-blue-200/70 text-blue-800',
  },
  {
    id: 'fcfs',
    step: '02',
    icon: ListOrdered,
    actor: 'Buyer & Supplier Officer',
    title: 'Strict FCFS request queueing',
    summary:
      'Buyers submit tonnage requests and immediately receive a server-stamped receipt number. Approvals are locked strictly in committed receipt order under PostgreSQL transactions.',
    rules: [
      'No skipping ahead or silent partial grants — earliest pending receipt wins.',
      'Approved requests atomically deduct from the listing remaining balance.',
      'Declined or withdrawn requests leave an audited reason in the ledger.',
    ],
    tone: 'kpi-teal',
    iconCls: 'bg-teal-200/70 text-teal-800',
  },
  {
    id: 'buckets',
    step: '03',
    icon: Layers,
    actor: 'Automated Quota Engine',
    title: 'Integer-kg daily bucket release',
    summary:
      'Approved allocations automatically distribute into daily eligible lifting buckets calculated strictly in integer kilograms so there is zero floating-point rounding drift.',
    rules: [
      'Tracks Released, Held, Lifted, Expired, and Free balance per service day.',
      'Rolling mode carries forward unused allowance within the 3-day window.',
      'Fixed mode strictly isolates every 3-day tranche for predictable siding load.',
    ],
    tone: 'kpi-emerald',
    iconCls: 'bg-emerald-200/80 text-emerald-800',
  },
  {
    id: 'dispatch',
    step: '04',
    icon: Truck,
    actor: 'Buyer & Dispatcher',
    title: 'Multi-carrier nomination & scheduling',
    summary:
      'Buyers nominate one or more transporters under a single parent allocation balance with optional tonnage caps. Dispatchers assign compliant vehicles and licensed drivers.',
    rules: [
      'Multiple transporters can haul simultaneously without splitting parent ledgers.',
      'Prevents double-booking the same vehicle or driver across overlapping slots.',
      'Generates an opaque, tamper-resistant QR pass bound to the trip or vehicle.',
    ],
    tone: 'kpi-amber',
    iconCls: 'bg-amber-200/70 text-amber-800',
  },
  {
    id: 'gate',
    step: '05',
    icon: QrCode,
    actor: 'Gate Officer & Driver',
    title: 'Online QR pass verification & admission',
    summary:
      'Drivers present their opaque QR pass at the colliery gate. Officers verify pass validity online, inspect the physical plate and driver identity, and admit the truck.',
    rules: [
      'Supports both single-trip QR and reusable vehicle QR credentials.',
      'Admission creates an atomic quota hold on the corresponding bucket.',
      'Revoked or expired passes are blocked immediately with an audit record.',
    ],
    tone: 'kpi-blue',
    iconCls: 'bg-blue-200/70 text-blue-800',
  },
  {
    id: 'weights',
    step: '06',
    icon: Scale,
    actor: 'Weigh Operator & Supervisor',
    title: 'Manual weighbridge slips & settlement',
    summary:
      'Weighbridge operators record site-unique slip numbers with tare, gross, and net coal weights. Unused holds auto-release back to free balance while excess loads trigger supervisor review.',
    rules: [
      'Every slip is reconciled directly against its active gate hold.',
      'Excess weight beyond tolerance is flagged as an exception before exit.',
      'Formula-safe CSV statements export reconciled balances in Asia/Kolkata (IST).',
    ],
    tone: 'kpi-emerald',
    iconCls: 'bg-emerald-200/80 text-emerald-800',
  },
];

export default async function WorkflowPage() {
  const actor = await getSessionActor().catch(() => null);

  return (
    <PublicPageShell
      actorName={actor?.displayName ?? null}
      actorRole={actor?.membership.roleName ?? null}
      destination={actor ? actor.membership.homePath : '/login'}
      eyebrow="End-to-end operations"
      title="Six-stage pit-to-gate coal logistics workflow"
      subtitle="Every tonne moves through deterministic, auditable PostgreSQL state transitions — from monthly supply publication to final weighbridge reconciliation and private grievance handling."
      action={
        <>
          <Link
            href="/guide"
            className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Read field guide
          </Link>
          <Link
            href={actor ? actor.membership.homePath : '/login'}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
          >
            {actor ? 'Open workspace' : 'Launch portal'}
            <ArrowRight size={14} />
          </Link>
        </>
      }
    >
      <div className="space-y-8">
        {/* Stage Jump Pills */}
        <nav aria-label="Workflow stages" className="flex flex-wrap gap-2">
          {STAGES.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800"
            >
              <span className="font-mono text-[11px] text-slate-400">{s.step}</span>
              <span>{s.title}</span>
            </a>
          ))}
        </nav>

        {/* Detailed Stage Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {STAGES.map(({ id, step, icon: Icon, actor: roleLabel, title, summary, rules, tone, iconCls }) => (
            <section
              key={id}
              id={id}
              className={`scroll-mt-24 kpi-card ${tone} p-6 flex flex-col gap-4`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`inline-grid h-11 w-11 shrink-0 place-items-center rounded-xl ${iconCls}`}>
                    <Icon size={20} />
                  </span>
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Stage {step} · {roleLabel}
                    </p>
                    <h2 className="text-lg font-bold tracking-tight text-slate-950">{title}</h2>
                  </div>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-800">{summary}</p>

              <ul className="space-y-2 border-t border-slate-900/10 pt-4">
                {rules.map((r) => (
                  <li key={r} className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-800">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-800" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* Parallel Private Grievance Track */}
        <section className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-800">
              <ShieldAlert size={15} />
              Parallel safeguard track
            </span>
            <h2 className="text-xl font-bold text-slate-950">
              Private driver grievance &amp; incident routing
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              At any stage in the workflow, drivers can submit confidential incident reports.
              Narratives are isolated from employers and transporters at the database boundary and
              routed strictly to authorised Revenue, RTO, or District Liaison case workers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/security"
              className="inline-flex h-10 items-center rounded-xl border border-rose-300 bg-white px-4 text-xs font-semibold text-rose-900 transition hover:bg-rose-100/60"
            >
              View isolation controls
            </Link>
            <Link
              href="/support"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-rose-700 px-4 text-xs font-semibold text-white transition hover:bg-rose-800"
            >
              Grievance desk
              <ArrowRight size={14} />
            </Link>
          </div>
        </section>

        {/* Operational Timing Bar */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="flex items-start gap-3">
            <Clock3 size={18} className="mt-0.5 text-emerald-700 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-950">Unified IST timezone</h3>
              <p className="mt-1 text-xs text-slate-600">
                All queue cutoffs, service days, gate admissions, and weighbridge slips are stamped
                in Asia/Kolkata (IST).
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Layers size={18} className="mt-0.5 text-emerald-700 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-950">Zero double counting</h3>
              <p className="mt-1 text-xs text-slate-600">
                Every hold, release, and settlement executes inside serialised PostgreSQL
                transactions with idempotency keys.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 size={18} className="mt-0.5 text-emerald-700 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-950">Audit-ready CSV exports</h3>
              <p className="mt-1 text-xs text-slate-600">
                Formula-safe reconciliation statements tie every kilogram lifted back to its
                original allocation and gate pass.
              </p>
            </div>
          </div>
        </section>
      </div>
    </PublicPageShell>
  );
}
