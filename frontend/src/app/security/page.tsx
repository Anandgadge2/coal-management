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

export default function SecurityPage() {
  return (
    <PublicPageShell
      eyebrow="Trust & compliance"
      title="Security architecture & DPDP Act 2023 safeguards"
      subtitle="CoalFlow is engineered for sensitive multi-organisation logistics with strict database isolation, hardened HTTP headers, and privacy-by-default data minimisation."
      action={
        <>
          <Link
            href="/privacy"
            className="inline-flex h-10 items-center border border-white/25 bg-black/50 px-4 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#f59723] hover:text-[#f59723]"
          >
            DPDP Privacy Notice
          </Link>
          <Link
            href="/support"
            className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
          >
            Contact Security Desk
            <ArrowRight size={14} />
          </Link>
        </>
      }
    >
      <div className="space-y-8">
        {/* Highlight KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="kpi-card p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Compliance
            </p>
            <p className="mt-2 text-lg font-bold text-[#f59723]">DPDP Act 2023</p>
            <p className="mt-0.5 text-xs text-neutral-500">India digital privacy aligned</p>
          </div>
          <div className="kpi-card p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Encryption
            </p>
            <p className="mt-2 text-lg font-bold text-white">TLS + HSTS</p>
            <p className="mt-0.5 text-xs text-neutral-500">Strict transport security</p>
          </div>
          <div className="kpi-card p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Access Control
            </p>
            <p className="mt-2 text-lg font-bold text-[#f59723]">Dynamic RBAC</p>
            <p className="mt-0.5 text-xs text-neutral-500">Org &amp; site scoped SQL</p>
          </div>
          <div className="kpi-card p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Data Minimisation
            </p>
            <p className="mt-2 text-lg font-bold text-white">GPS Off Default</p>
            <p className="mt-0.5 text-xs text-neutral-500">Opt-in optional modules</p>
          </div>
        </div>

        {/* 4-Card Controls Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SECURITY_CONTROLS.map(({ icon: Icon, title, items }) => (
            <section
              key={title}
              className="border border-white/10 bg-[#111111] p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <span className="inline-grid h-10 w-10 place-items-center border border-[#f59723]/30 bg-[#f59723]/10 text-[#f59723]">
                  <Icon size={18} />
                </span>
                <h2 className="text-base font-bold uppercase tracking-wide text-white">{title}</h2>
              </div>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs leading-relaxed text-neutral-300">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#f59723]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* VAPT Matrix */}
        <section className="border border-white/10 bg-[#111111] overflow-hidden">
          <div className="border-b border-white/10 px-6 py-4 flex items-center gap-2.5">
            <Server size={17} className="text-[#f59723]" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-white">Implemented VAPT Control Matrix</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0a0a0a] text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400 border-b border-white/10">
                <tr>
                  <th className="px-6 py-3">Security Control</th>
                  <th className="px-6 py-3">Implementation Mechanism</th>
                  <th className="px-6 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {VAPT_CHECKLIST.map((row) => (
                  <tr key={row.control} className="hover:bg-white/[0.03]">
                    <td className="px-6 py-3.5 font-semibold text-white">{row.control}</td>
                    <td className="px-6 py-3.5 text-neutral-400">{row.mechanism}</td>
                    <td className="px-6 py-3.5 text-right">
                      <span className="inline-flex items-center gap-1.5 border border-[#f59723]/40 bg-[#f59723]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#f59723]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#f59723]" />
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
        <section className="border border-[#f59723]/35 bg-[#111111] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck size={20} className="mt-0.5 text-[#f59723] shrink-0" />
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-white">Responsible Disclosure &amp; DPO Contact</h3>
              <p className="mt-1 text-xs text-neutral-400">
                To report a security finding or request a DPDP Act 2023 data audit, contact our
                designated Grievance &amp; Security Desk.
              </p>
            </div>
          </div>
          <Link
            href="/support"
            className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] shrink-0"
          >
            <FileText size={14} />
            Contact Security Desk
          </Link>
        </section>
      </div>
    </PublicPageShell>
  );
}
