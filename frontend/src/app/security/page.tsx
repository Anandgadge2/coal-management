import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  ShieldCheck,
  Lock,
  Database,
  EyeOff,
  Server,
  KeyRound,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { PublicPageShell } from '@/components/PublicChrome';
import { getSessionActor } from '@/server/auth';

export const metadata: Metadata = {
  title: 'Security & DPDP Act 2023 · CoalFlow',
  description:
    'CoalFlow security architecture, VAPT hardening controls, PostgreSQL transaction integrity, employer-isolated grievance routing, and DPDP Act 2023 compliance.',
};

const SECURITY_CONTROLS = [
  {
    icon: Lock,
    title: 'Transport & HTTP Hardening',
    items: [
      'TLS encryption in transit with HSTS enforcement',
      'Strict Content-Security-Policy with frame-ancestors none',
      'X-Frame-Options: DENY and X-Content-Type-Options: nosniff',
      'Server fingerprinting reduced with X-Powered-By disabled',
    ],
  },
  {
    icon: KeyRound,
    title: 'Authentication & Sessions',
    items: [
      'HttpOnly, SameSite=Lax, Secure session cookies',
      'Constant-time password verification on auth endpoints',
      'Per-IP rate limiting on /api/v1/auth/login',
      'Generic auth error responses preventing account enumeration',
    ],
  },
  {
    icon: Database,
    title: 'PostgreSQL Integrity & Audit',
    items: [
      'Strict integer-kg arithmetic preventing rounding drift',
      'Row-level transactional locks for FCFS approval sequence',
      'Idempotency keys on state-mutating dispatch & weight APIs',
      'Immutable audit logs with masked authentication emails',
    ],
  },
  {
    icon: EyeOff,
    title: 'Privacy & Role Isolation',
    items: [
      'Driver incident narratives isolated from employer queries',
      'Optional GPS tracking and Finance modules disabled by default',
      'Organisation and site-scoped SQL filters on every route',
      'Formula-safe CSV escaping on all reconciliation exports',
    ],
  },
];

const VAPT_CHECKLIST = [
  { control: 'SQL Injection Prevention', mechanism: 'Parameterised pg queries across all API routes', status: 'Active' },
  { control: 'Cross-Site Request Forgery (CSRF)', mechanism: 'Same-origin verification + SameSite=Lax cookies', status: 'Active' },
  { control: 'Clickjacking Defense', mechanism: 'CSP frame-ancestors none + X-Frame-Options: DENY', status: 'Active' },
  { control: 'CSV Formula Injection', mechanism: 'Leading-character sanitisation on report exports', status: 'Active' },
  { control: 'External Grievance Leak', mechanism: 'EXTERNAL_DELIVERY=false enforced in pilot mode', status: 'Active' },
  { control: 'DPDP Data Export', mechanism: 'Authenticated JSON export at /api/v1/me/privacy', status: 'Active' },
];

export default async function SecurityPage() {
  const actor = await getSessionActor().catch(() => null);

  return (
    <PublicPageShell
      actorName={actor?.displayName ?? null}
      actorRole={actor?.membership.roleName ?? null}
      destination={actor ? actor.membership.homePath : '/login'}
      eyebrow="Trust & compliance"
      title="Security architecture & DPDP Act 2023 safeguards"
      subtitle="CoalFlow is engineered for sensitive multi-organisation logistics with strict database isolation, hardened HTTP headers, and privacy-by-default data minimisation."
      action={
        <>
          <Link
            href="/privacy"
            className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            DPDP privacy notice
          </Link>
          <Link
            href="/status"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
          >
            Live system status
            <ArrowRight size={14} />
          </Link>
        </>
      }
    >
      <div className="space-y-8">
        {/* Highlight KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="kpi-card kpi-emerald p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
              Compliance
            </p>
            <p className="mt-2 text-lg font-bold text-slate-950">DPDP Act 2023</p>
            <p className="mt-0.5 text-xs text-emerald-900/80">India digital privacy aligned</p>
          </div>
          <div className="kpi-card kpi-blue p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-900">
              Encryption
            </p>
            <p className="mt-2 text-lg font-bold text-slate-950">TLS + HSTS</p>
            <p className="mt-0.5 text-xs text-blue-900/80">Strict transport security</p>
          </div>
          <div className="kpi-card kpi-teal p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-900">
              Access control
            </p>
            <p className="mt-2 text-lg font-bold text-slate-950">Dynamic RBAC</p>
            <p className="mt-0.5 text-xs text-teal-900/80">Org &amp; site scoped SQL</p>
          </div>
          <div className="kpi-card kpi-amber p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Data minimisation
            </p>
            <p className="mt-2 text-lg font-bold text-slate-950">GPS Off by Default</p>
            <p className="mt-0.5 text-xs text-amber-900/80">Opt-in optional modules</p>
          </div>
        </div>

        {/* 4-Card Controls Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SECURITY_CONTROLS.map(({ icon: Icon, title, items }) => (
            <section
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
            >
              <div className="flex items-center gap-3">
                <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-800">
                  <Icon size={18} />
                </span>
                <h2 className="text-base font-bold text-slate-950">{title}</h2>
              </div>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-700" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* VAPT Matrix */}
        <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="border-b border-slate-200 px-6 py-4 flex items-center gap-2.5">
            <Server size={17} className="text-emerald-700" />
            <h2 className="text-sm font-bold text-slate-950">Implemented VAPT control matrix</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Security control</th>
                  <th className="px-6 py-3">Implementation mechanism</th>
                  <th className="px-6 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {VAPT_CHECKLIST.map((row) => (
                  <tr key={row.control} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{row.control}</td>
                    <td className="px-6 py-3.5 text-slate-600">{row.mechanism}</td>
                    <td className="px-6 py-3.5 text-right">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Disclosure CTA */}
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck size={20} className="mt-0.5 text-emerald-700 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-950">Responsible disclosure &amp; DPO contact</h3>
              <p className="mt-1 text-xs text-slate-700">
                To report a security finding or request a DPDP Act 2023 data audit, contact our
                designated Grievance &amp; Security Desk.
              </p>
            </div>
          </div>
          <Link
            href="/support"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 shrink-0"
          >
            <FileText size={14} />
            Contact security desk
          </Link>
        </section>
      </div>
    </PublicPageShell>
  );
}
