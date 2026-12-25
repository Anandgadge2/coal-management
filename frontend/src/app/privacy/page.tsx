import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, Lock, FileText, UserCheck, Database, Download, ArrowRight } from 'lucide-react';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { PublicPageShell } from '@/components/PublicChrome';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Privacy & DPDP Act 2023 · CoalFlow',
  description:
    'Data Principal rights, purpose limitation, retention policies, and VAPT security safeguards under India’s Digital Personal Data Protection Act, 2023.',
};

export default async function PrivacyPage() {
  const actor = await getSessionActor().catch(() => null);

  const body = (
    <div className="space-y-5">
      {/* 4-Card Premium Tinted Compliance Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="kpi-card kpi-blue p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-900/80">
            Framework
          </p>
          <p className="mt-2 text-base font-bold text-slate-950">DPDP Act 2023</p>
          <p className="mt-0.5 text-[11px] font-medium text-blue-900/70">India digital privacy</p>
        </div>
        <div className="kpi-card kpi-teal p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-teal-900/80">
            Transport security
          </p>
          <p className="mt-2 font-mono text-base font-bold text-teal-800">TLS + HSTS</p>
          <p className="mt-0.5 text-[11px] font-medium text-teal-900/70">Strict verify-full DB</p>
        </div>
        <div className="kpi-card kpi-amber p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
            Session cookies
          </p>
          <p className="mt-2 font-mono text-base font-bold text-amber-950">HttpOnly</p>
          <p className="mt-0.5 text-[11px] font-medium text-amber-800">SameSite=Lax + Secure</p>
        </div>
        <div className="kpi-card kpi-emerald p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
            Optional GPS
          </p>
          <p className="mt-2 text-base font-bold text-emerald-950">Disabled by default</p>
          <p className="mt-0.5 text-[11px] font-medium text-emerald-800">Data minimization</p>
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
              <strong className="text-slate-900">Right to correction &amp; erasure:</strong> Submit
              an audited request via{' '}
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
            <h2 className="text-sm font-bold text-slate-950">Purpose &amp; retention</h2>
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
            <li>
              HSTS, CSP (<code className="font-mono">frame-ancestors &apos;none&apos;</code>),{' '}
              <code className="font-mono">X-Frame-Options: DENY</code>, <code className="font-mono">nosniff</code>,
              strict Referrer &amp; Permissions policies
            </li>
            <li>
              <code className="font-mono">X-Powered-By</code> header disabled to reduce server fingerprinting
            </li>
            <li>
              Rate limiting &amp; constant-time credential verification on{' '}
              <code className="font-mono">/api/v1/auth/login</code>
            </li>
            <li>Generic auth error messages to prevent account enumeration</li>
            <li>Same-origin check on cookie-authenticated sign-in writes</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <FileText size={17} className="text-[var(--accent)]" />
            <h2 className="text-sm font-bold text-slate-950">Grievance Officer &amp; links</h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            For privacy inquiries, consent withdrawal, or data correction requests, contact your
            organisation&apos;s designated Data Protection Officer (DPO) or use the CoalFlow
            in-app grievance workflow.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {actor ? (
              <>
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
                  Settings &amp; governance
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/support"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <ShieldCheck size={14} /> Contact DPO
                </Link>
                <Link
                  href="/terms"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Terms of service
                </Link>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );

  if (actor) {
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
        {body}
      </AppShell>
    );
  }

  return (
    <PublicPageShell
      eyebrow="Privacy & compliance"
      title="Privacy & DPDP Act 2023 notice"
      subtitle="Data Principal rights, purpose limitation, retention policies, and VAPT security safeguards under India's Digital Personal Data Protection Act, 2023."
      action={
        <Link
          href="/login"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
        >
          Sign in to export my data
          <ArrowRight size={14} />
        </Link>
      }
    >
      {body}
    </PublicPageShell>
  );
}
