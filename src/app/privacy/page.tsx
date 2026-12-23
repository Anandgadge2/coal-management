import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Lock, FileText, UserCheck, Database, Download } from 'lucide-react';
import { requireSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function PrivacyPage() {
  const actor = await requireSessionActor().catch(() => null);
  if (!actor) redirect('/login');

  return (
    <AppShell
      actor={actor}
      title="Privacy & DPDP compliance"
      subtitle="Data Principal rights, purpose limitation, and security safeguards under India's Digital Personal Data Protection Act, 2023."
      action={
        <a
          href="/api/v1/me/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)]"
        >
          <Download size={15} />
          Export my data (JSON)
        </a>
      }
    >
      <div className="space-y-5">
        {/* 4-Card Compliance Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Framework
            </p>
            <p className="mt-1.5 text-base font-bold text-slate-950">DPDP Act 2023</p>
            <p className="mt-0.5 text-[11px] text-slate-500">India digital privacy</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Transport security
            </p>
            <p className="mt-1.5 font-mono text-base font-bold text-emerald-700">TLS + HSTS</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Strict verify-full DB</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Session cookies
            </p>
            <p className="mt-1.5 font-mono text-base font-bold text-slate-950">HttpOnly</p>
            <p className="mt-0.5 text-[11px] text-slate-500">SameSite=Lax + Secure</p>
          </div>
          <div className="rounded-2xl border border-[#d7d1fa] bg-[var(--tint)]/60 p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-hover)]">
              Optional GPS
            </p>
            <p className="mt-1.5 text-base font-bold text-slate-950">Disabled by default</p>
            <p className="mt-0.5 text-[11px] text-[var(--accent-hover)]">Data minimization</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <UserCheck size={17} className="text-[var(--accent)]" />
              <h2 className="text-sm font-bold text-slate-950">Your DPDP rights</h2>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-600 list-disc pl-4">
              <li>
                <strong className="text-slate-900">Right to access:</strong> Export your profile,
                active organisation scope, preferences, and onboarding history via{' '}
                <code className="font-mono text-[11px]">GET /api/v1/me/privacy</code>.
              </li>
              <li>
                <strong className="text-slate-900">Right to correction & erasure:</strong> Submit an
                audited request via{' '}
                <code className="font-mono text-[11px]">POST /api/v1/me/privacy</code>.
              </li>
              <li>
                <strong className="text-slate-900">Private grievance redressal:</strong> Driver
                incident narratives are isolated from employers and routed only to authorised
                officers.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Database size={17} className="text-[var(--accent)]" />
              <h2 className="text-sm font-bold text-slate-950">Purpose & retention</h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Personal fields (display name, work email, role membership, locale) are processed
              strictly for authenticated coal allocation, gate verification, weighbridge posting,
              and grievance routing. Emails are masked in authentication audit logs.
            </p>
            <p className="text-xs leading-relaxed text-slate-600">
              Quota ledgers, weighbridge slips, and audit trails are immutable statutory records and
              are retained separately from redactable personal profile fields.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Lock size={17} className="text-[var(--accent)]" />
              <h2 className="text-sm font-bold text-slate-950">Implemented VAPT safeguards</h2>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
              <li>HSTS, CSP (`frame-ancestors &apos;none&apos;`), `X-Frame-Options: DENY`, `nosniff`, strict Referrer &amp; Permissions policies</li>
              <li>`X-Powered-By` header disabled to reduce server fingerprinting</li>
              <li>Rate limiting &amp; constant-time credential verification on `/api/v1/auth/login`</li>
              <li>Generic auth error messages to prevent account enumeration</li>
              <li>Same-origin check on cookie-authenticated sign-in writes</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <FileText size={17} className="text-[var(--accent)]" />
              <h2 className="text-sm font-bold text-slate-950">Grievance Officer & links</h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              For privacy inquiries, consent withdrawal, or data correction requests, contact your
              organisation&apos;s designated Data Protection Officer (DPO) or use the CoalFlow
              in-app grievance workflow.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/profile"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ShieldCheck size={14} /> My profile
              </Link>
              <Link
                href="/settings"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Settings & governance
              </Link>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
