import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText, ArrowRight, Scale, ShieldCheck } from 'lucide-react';
import { PublicPageShell } from '@/components/PublicChrome';

export const metadata: Metadata = {
  title: 'Terms of Service · CoalFlow',
  description:
    'Terms of service and operational operating rules governing use of the CoalFlow multi-supplier coal allocation and dispatch platform.',
};

const SECTIONS = [
  {
    num: '01',
    title: 'Scope of the CoalFlow platform',
    body: 'CoalFlow provides a digital ledger for coordinating monthly coal supply windows, strict first-come-first-served (FCFS) buyer request queues, daily integer-kilogram quota buckets, multi-carrier nominations, QR gate passes, manual weighbridge slip reconciliation, and private driver grievance routing. Access is limited to authorised representatives of participating suppliers, buyers, transporters, and oversight bodies.',
  },
  {
    num: '02',
    title: 'Strict FCFS fairness & quota integrity',
    body: 'All listing requests are stamped server-side in Asia/Kolkata (IST) and evaluated strictly in committed receipt order. Users agree not to attempt automated queue flooding, duplicate account submission, or manipulation of weighbridge slip references. Quota balances are calculated in integer kilograms and reconciled against active gate holds.',
  },
  {
    num: '03',
    title: 'QR gate passes & physical verification',
    body: 'Trip QR and reusable vehicle QR credentials are opaque bearer tokens bound to scheduled dispatches. Gate officers must verify physical vehicle plates and driver identities prior to admission. Revoked, expired, or mismatched passes must be denied entry and escalated to the Site Supervisor.',
  },
  {
    num: '04',
    title: 'Manual weighbridge records & retention',
    body: 'Tare, gross, and net weights recorded inside CoalFlow serve as operational ledger records tied to site-unique weighbridge slip numbers. Statutory weighbridge records, quota bucket transitions, and administrative audit logs are immutable and retained separately from redactable personal profile attributes in compliance with applicable mining and transport regulations.',
  },
  {
    num: '05',
    title: 'Private grievances & non-retaliation',
    body: 'Driver incident reports submitted through the Case Desk are isolated from employer and transporter views. Participating organisations agree not to coerce drivers to disclose confidential submissions or retaliate against individuals exercising grievance rights.',
  },
  {
    num: '06',
    title: 'Data protection & DPDP Act 2023',
    body: 'Personal data processed by CoalFlow — including names, work email addresses, role memberships, and locale preferences — is handled strictly for operational authentication and communication under India’s Digital Personal Data Protection Act, 2023. Optional GPS tracking and finance modules remain disabled by default unless explicitly activated by governance administrators.',
  },
  {
    num: '07',
    title: 'Pilot environment notice',
    body: 'Where CoalFlow operates in pilot or demonstration mode, synthetic organisation data may be provided for evaluation, and external agency dispatch (EXTERNAL_DELIVERY=false) remains disabled so all grievances stay strictly inside authorised internal review queues.',
  },
];

export default function TermsPage() {
  return (
    <PublicPageShell
      eyebrow="Legal & governance"
      title="Terms of Service"
      subtitle="Effective 20 December 2026 · Operating rules for multi-supplier coal allocation, dispatch, gate verification, and grievance handling on CoalFlow."
      action={
        <Link
          href="/privacy"
          className="inline-flex h-10 items-center gap-2 border border-white/25 bg-black/50 px-4 text-xs font-bold uppercase tracking-wider text-white hover:border-[#f59723] hover:text-[#f59723]"
        >
          <ShieldCheck size={14} className="text-[#f59723]" />
          DPDP Privacy Notice
        </Link>
      }
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {SECTIONS.map((s) => (
          <section
            key={s.num}
            className="border border-white/10 bg-[#111111] p-6 space-y-2.5"
          >
            <div className="flex items-center gap-2.5">
              <span className="inline-grid h-7 w-7 place-items-center border border-[#f59723]/40 bg-[#f59723]/10 font-mono text-[11px] font-bold text-[#f59723]">
                {s.num}
              </span>
              <h2 className="text-base font-bold uppercase tracking-wide text-white">{s.title}</h2>
            </div>
            <p className="text-sm leading-relaxed text-neutral-400">{s.body}</p>
          </section>
        ))}

        <div className="border border-[#f59723]/35 bg-[#111111] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Scale size={18} className="mt-0.5 text-[#f59723] shrink-0" />
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-white">Questions About These Terms?</h3>
              <p className="text-xs text-neutral-400 mt-0.5">
                Reach the CoalFlow Governance &amp; Data Protection Officer through our support desk.
              </p>
            </div>
          </div>
          <Link
            href="/support"
            className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] shrink-0"
          >
            <FileText size={14} />
            Contact Support
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </PublicPageShell>
  );
}
