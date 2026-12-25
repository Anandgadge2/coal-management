import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  ListOrdered,
  Layers,
  Truck,
  BarChart3,
  MessageSquareWarning,
  KeyRound,
  Scale,
  Globe,
  ShieldCheck,
  FileSpreadsheet,
  SlidersHorizontal,
  Bell,
} from 'lucide-react';
import { PublicPageShell } from '@/components/PublicChrome';

export const metadata: Metadata = {
  title: 'Platform Capabilities · CoalFlow',
  description:
    'Explore CoalFlow capabilities: strict FCFS queues, rolling & fixed 3-day quota buckets, dual-mode QR passes, weighbridge settlement, dynamic RBAC, and private incident routing.',
};

const CORE_MODULES = [
  {
    icon: ListOrdered,
    category: 'Allocation',
    title: 'Strict FCFS Request Queue',
    text: 'Committed receipt order enforced under PostgreSQL transaction locks — eliminating queue skipping, manual favouritism, and silent partial grants.',
    highlights: ['Server-stamped receipt numbers', 'Lock-protected approval sequence', 'Full declined/withdrawn audit trail'],
  },
  {
    icon: Layers,
    category: 'Quota Engine',
    title: 'Rolling & Fixed 3-Day Windows',
    text: 'Exact integer-kilogram arithmetic across eligible service days with side-by-side policy previews before a listing is ever published.',
    highlights: ['Zero floating-point drift', 'Released / Held / Lifted / Free ledger', 'Automated unused hold release'],
  },
  {
    icon: Truck,
    category: 'Dispatch',
    title: 'Multi-Carrier Nominations & Fleet',
    text: 'Nominate multiple transporters under one parent buyer allocation balance with optional tonnage caps, vehicle checks, and driver assignments.',
    highlights: ['Parent balance cap enforcement', 'Conflict-free slot scheduling', 'Vehicle compliance metadata'],
  },
  {
    icon: ShieldCheck,
    category: 'Gate Ops',
    title: 'Dual-Mode QR Gate Passes',
    text: 'Verify opaque trip QR or reusable vehicle QR credentials online at the colliery gate with instant revocation and physical plate verification.',
    highlights: ['Opaque tamper-resistant tokens', 'Instant pass revocation', 'Atomic gate hold on admission'],
  },
  {
    icon: Scale,
    category: 'Weighbridge',
    title: 'Manual Slips & Excess Exceptions',
    text: 'Post site-unique tare, gross, and net weighbridge slips against active gate holds and route over-weight trucks to supervisor review before exit.',
    highlights: ['Site-unique slip deduplication', 'Tolerance threshold alerting', 'Supervisor exception sign-off'],
  },
  {
    icon: MessageSquareWarning,
    category: 'Safety & Ethics',
    title: 'Private Incident Case Desk',
    text: 'Driver grievances stay cryptographically and logically isolated from employers and route strictly to authorised Revenue, RTO, or liaison officers.',
    highlights: ['Employer-isolated SQL boundaries', 'Status & acknowledgement timeline', 'Internal-only pilot routing'],
  },
  {
    icon: BarChart3,
    category: 'Insights',
    title: 'Live Analytics & Reconciliation',
    text: 'Interactive breakdown views, sortable Sr. No. operational tables, multi-dimensional filters, and reconciled lifting summaries.',
    highlights: ['Fulfillment rate KPIs', 'Site & grade drill-downs', 'IST date-range filtering'],
  },
  {
    icon: FileSpreadsheet,
    category: 'Reporting',
    title: 'Formula-Safe CSV Exports',
    text: 'Download clean, spreadsheet-safe CSV statements for monthly audits, siding reconciliation, and transporter billing verification.',
    highlights: ['CSV formula-injection protection', 'Deterministic column ordering', 'Role-scoped export access'],
  },
  {
    icon: KeyRound,
    category: 'Governance',
    title: 'Dynamic RBAC & Custom Roles',
    text: 'Create custom operational roles, toggle granular module permissions live, and scope visibility by site or organisation.',
    highlights: ['10 default system roles', 'Live permission matrix', 'Immutable admin audit log'],
  },
  {
    icon: Globe,
    category: 'Accessibility',
    title: 'Multilingual Field UI',
    text: 'Designed for colliery gates, weighbridges, and driver phones with support for English, हिन्दी (Hindi), and ଓଡ଼ିଆ (Odia).',
    highlights: ['Responsive mobile-first layouts', 'High-contrast status badges', 'Guided in-app spotlight tours'],
  },
  {
    icon: SlidersHorizontal,
    category: 'Optional Modules',
    title: 'Modular GPS & Finance Switches',
    text: 'Keep optional GPS tracking, invoicing, payments, and refund workflows disabled by default to minimise operational scope and data exposure.',
    highlights: ['DPDP data-minimization default', 'Clean feature toggles', 'Separate finance ledgers'],
  },
  {
    icon: Bell,
    category: 'Alerts',
    title: 'Operational Notifications',
    text: 'In-app notifications alert officers when requests arrive, passes are revoked, exceptions trigger, or case updates are posted.',
    highlights: ['Role-targeted alerts', 'Zero spam defaults', 'Linked directly to action views'],
  },
];

const ROLE_MATRIX = [
  { role: 'Supplier Officer', focus: 'Supply drafts, listing publication, FCFS queue approval', portal: '/supply' },
  { role: 'Buyer', focus: 'Open offers, FCFS requests, carrier nominations, lifting reports', portal: '/offers' },
  { role: 'Dispatcher', focus: 'Fleet management, vehicle & driver assignment, pass issuance', portal: '/fleet' },
  { role: 'Driver', focus: 'My Trip Pass QR, delivery confirmation, private incident reporting', portal: '/driver' },
  { role: 'Gate Officer', focus: 'Online QR pass verification, plate check, vehicle admission', portal: '/gate' },
  { role: 'Weigh Operator', focus: 'Manual tare/gross/net slip entry and active hold settlement', portal: '/weights' },
  { role: 'Site Supervisor', focus: 'Excess weight exceptions, reconciliation analytics, audit oversight', portal: '/operations/exceptions' },
  { role: 'Case Worker', focus: 'Private grievance triage, acknowledgements, resolution tracking', portal: '/cases' },
  { role: 'Administrator', focus: 'Dynamic RBAC roles, reporting points, governance, audit trail', portal: '/roles' },
];

export default function CapabilitiesPage() {
  return (
    <PublicPageShell
      eyebrow="Platform capabilities"
      title="Engineered for fairness, precision, and audit readiness"
      subtitle="Twelve tightly integrated modules power every step of multi-supplier coal allocation, dispatch, gate admission, and statutory weighbridge reconciliation."
      action={
        <Link
          href="/login"
          className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
        >
          Open Portal
          <ArrowRight size={14} />
        </Link>
      }
    >
      <div className="space-y-10">
        {/* Modules Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {CORE_MODULES.map(({ icon: Icon, category, title, text, highlights }) => (
            <article
              key={title}
              className="border border-white/10 bg-[#111111] p-6 transition hover:border-[#f59723]/55"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-grid h-10 w-10 place-items-center border border-[#f59723]/30 bg-[#f59723]/10 text-[#f59723]">
                  <Icon size={18} />
                </span>
                <span className="border border-white/15 bg-black/50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f59723]">
                  {category}
                </span>
              </div>
              <h2 className="mt-4 text-base font-bold uppercase tracking-wide text-white">{title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-neutral-400">{text}</p>
              <ul className="mt-4 space-y-1.5 border-t border-white/10 pt-3">
                {highlights.map((h) => (
                  <li key={h} className="flex items-center gap-2 text-[11px] font-medium text-neutral-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#f59723] shrink-0" />
                    {h}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        {/* Role Portal Matrix */}
        <section className="border border-white/10 bg-[#111111] overflow-hidden">
          <div className="border-b border-white/10 px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f59723]">
                Role-Based Access Control
              </p>
              <h2 className="mt-1 text-lg font-bold uppercase tracking-tight text-white">
                Dedicated Workspaces For Every Participant
              </h2>
            </div>
            <Link
              href="/login"
              className="inline-flex h-9 items-center gap-1.5 bg-[#f59723] px-4 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] shrink-0"
            >
              Sign In
              <ArrowRight size={13} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0a0a0a] text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400 border-b border-white/10">
                <tr>
                  <th className="px-6 py-3">Sr.</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Primary Operational Responsibilities</th>
                  <th className="px-6 py-3 text-right">Entry Route</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {ROLE_MATRIX.map((row, idx) => (
                  <tr key={row.role} className="hover:bg-white/[0.03]">
                    <td className="px-6 py-3.5 font-mono text-neutral-500">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-white">{row.role}</td>
                    <td className="px-6 py-3.5 text-neutral-400">{row.focus}</td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        href={row.portal}
                        className="font-mono text-[11px] font-semibold text-[#f59723] hover:underline"
                      >
                        {row.portal}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PublicPageShell>
  );
}
