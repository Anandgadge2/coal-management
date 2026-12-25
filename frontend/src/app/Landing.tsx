'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, MotionConfig, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Boxes,
  Truck,
  Scale,
  ListOrdered,
  ShieldCheck,
  MessageSquareWarning,
  KeyRound,
  BarChart3,
  Clock3,
  Layers,
  CheckCircle2,
  Globe,
  Lock,
  Activity,
} from 'lucide-react';
import { PublicHeader, PublicFooter } from '@/components/PublicChrome';
import { type PublicListingRow } from '@/lib/publicData';

interface LandingStats {
  publishedTonnes: number;
  approvedTonnes: number;
  liftedTonnes: number;
  pendingRequests: number;
  activeTrips: number;
  activeRoles: number;
  activeSites: number;
  fulfillmentPct: number;
  avgTurnaroundMin: number;
}

const EASE = [0.22, 1, 0.36, 1] as const;

const HERO_SLIDES = [
  {
    image: '/haul.webp',
    label: 'Dispatch',
    alt: 'Loaded coal haul truck moving along mine road',
    badge: 'Multi-supplier coal logistics platform',
    titleLine1: 'Fair allocation,',
    titleAccent: 'from pit to gate.',
    body: 'Coordinate monthly supply windows, strict FCFS buyer queues, rolling or fixed quota buckets, multi-carrier nominations, QR gate passes, manual weighbridge slips, and private grievance routing in one auditable PostgreSQL ledger.',
  },
  {
    image: '/loading.webp',
    label: 'Allocation',
    alt: 'Excavator loading coal into heavy mining haul truck',
    badge: 'Rolling & fixed 3-day quota engine',
    titleLine1: 'Plan supply.',
    titleAccent: 'Control every tonne.',
    body: 'Publish lifting windows, approve buyer requests strictly in committed receipt order, and watch daily integer-kg quota buckets release and reconcile atomically.',
  },
  {
    image: '/pit.webp',
    label: 'Reconciliation',
    alt: 'Wide view of open-pit coal mining operations',
    badge: 'Audit-ready weighbridge & receipts',
    titleLine1: 'Every lift,',
    titleAccent: 'accounted for.',
    body: 'Match tare and gross weighbridge slips against active gate holds, flag excess loads before exit, and confirm destination delivery with zero double counting.',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    icon: Boxes,
    title: 'Supply & FCFS allocation',
    text: 'Publish monthly lifting windows, receive buyer requests in strict receipt order, and release daily quota buckets with zero rounding drift.',
    href: '/workflow#supply',
    tone: 'kpi-blue',
    iconCls: 'bg-blue-200/70 text-blue-800',
  },
  {
    num: '02',
    icon: Truck,
    title: 'Multi-carrier dispatch & QR',
    text: 'Nominate multiple transporters under one parent balance, schedule compliant trucks & drivers, and verify opaque QR passes at the gate.',
    href: '/workflow#dispatch',
    tone: 'kpi-teal',
    iconCls: 'bg-teal-200/70 text-teal-800',
  },
  {
    num: '03',
    icon: Scale,
    title: 'Manual weights & reports',
    text: 'Post tare/gross slips, auto-release unused holds, flag excess weight exceptions, and export reconciled CSV statements in IST.',
    href: '/workflow#weights',
    tone: 'kpi-emerald',
    iconCls: 'bg-emerald-200/80 text-emerald-800',
  },
];

const CAPABILITIES = [
  {
    icon: ListOrdered,
    title: 'Strict FCFS Request Queue',
    text: 'Committed receipt order enforced under PostgreSQL transaction locks — no skipping or silent partial grants.',
  },
  {
    icon: Layers,
    title: 'Rolling & Fixed 3-Day Windows',
    text: 'Integer kg arithmetic across eligible service days with side-by-side policy previews before activation.',
  },
  {
    icon: Truck,
    title: 'Dual-Mode QR Passes',
    text: 'Supports both trip QR and reusable vehicle QR credentials with instant revocation and plate verification.',
  },
  {
    icon: BarChart3,
    title: 'Live Analytics & Reconciliation',
    text: 'Interactive breakdown charts, sortable Sr. No. tables, insightful filters, and reconciled exports.',
  },
  {
    icon: MessageSquareWarning,
    title: 'Private Incident Case Desk',
    text: 'Driver grievances stay isolated from employers and route to authorised Revenue, RTO, or liaison officers.',
  },
  {
    icon: KeyRound,
    title: 'Dynamic RBAC & Governance',
    text: 'Create custom roles, toggle granular permissions live, and keep optional GPS/Finance disabled by default.',
  },
];

function formatNum(n: number): string {
  return n.toLocaleString('en-IN');
}

export function Landing({
  destination,
  actorName,
  actorRole,
  stats,
  listings,
}: {
  destination: string;
  actorName: string | null;
  actorRole: string | null;
  stats: LandingStats;
  listings: PublicListingRow[];
}) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setSlideIdx((i) => (i + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [playing]);

  const currentSlide = HERO_SLIDES[slideIdx]!;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <PublicHeader
          actorName={actorName}
          actorRole={actorRole}
          destination={destination}
        />

        <main className="flex-1">
          {/* Full-Bleed Vivid Hero Carousel (photos unobstructed on the right) */}
          <section className="relative overflow-hidden bg-[#0a1d26] text-white min-h-[540px] sm:min-h-[600px] lg:min-h-[640px] flex items-center">
            <AnimatePresence mode="wait">
              <motion.img
                key={currentSlide.image}
                src={currentSlide.image}
                alt={currentSlide.alt}
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 0.92, scale: 1.01 }}
                exit={{ opacity: 0, scale: 1.0 }}
                transition={{ duration: 0.8, ease: EASE }}
                className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-center"
              />
            </AnimatePresence>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07151c]/92 via-[#07151c]/55 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#07151c]/70 to-transparent"
            />

            <div className="relative z-10 w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-12">
              <div className="max-w-2xl">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={slideIdx}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-950/70 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 backdrop-blur-xs">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      {currentSlide.badge}
                    </span>

                    <h1 className="mt-5 text-3xl sm:text-5xl xl:text-6xl font-bold tracking-tight leading-[1.06] drop-shadow-sm">
                      {currentSlide.titleLine1}
                      <br />
                      <span className="text-emerald-400">{currentSlide.titleAccent}</span>
                    </h1>

                    <p className="mt-5 text-sm sm:text-base leading-relaxed text-slate-100 max-w-xl drop-shadow-xs">
                      {currentSlide.body}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href={destination}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
                  >
                    {actorName ? 'Go to workspace' : 'Open portal'}
                    <ArrowRight size={16} />
                  </Link>
                  <Link
                    href="/guide"
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/30 bg-black/30 px-5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-black/45"
                  >
                    Read field guide
                  </Link>
                </div>

                {/* Carousel Controls */}
                <div className="mt-8 flex flex-wrap items-center gap-2">
                  {HERO_SLIDES.map((s, idx) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      className={`h-8 rounded-full px-3.5 text-xs font-semibold transition border backdrop-blur-xs ${
                        idx === slideIdx
                          ? 'border-emerald-400 bg-emerald-600/80 text-white'
                          : 'border-white/25 bg-black/35 text-slate-100 hover:border-white/50 hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                  <div className="ml-auto sm:ml-2 inline-flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Previous slide"
                      onClick={() =>
                        setSlideIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                      }
                      className="inline-grid h-8 w-8 place-items-center rounded-full border border-white/30 bg-black/35 text-white backdrop-blur-xs hover:bg-black/55"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
                      onClick={() => setPlaying((p) => !p)}
                      className="inline-grid h-8 w-8 place-items-center rounded-full border border-white/30 bg-black/35 text-white backdrop-blur-xs hover:bg-black/55"
                    >
                      {playing ? <Pause size={13} /> : <Play size={13} />}
                    </button>
                    <button
                      type="button"
                      aria-label="Next slide"
                      onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
                      className="inline-grid h-8 w-8 place-items-center rounded-full border border-white/30 bg-black/35 text-white backdrop-blur-xs hover:bg-black/55"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-100/90">
                  <span className="inline-flex items-center gap-1.5">
                    <Globe size={14} className="text-emerald-400" />
                    English · हिन्दी · ଓଡ଼ିଆ
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 size={14} className="text-emerald-400" />
                    Asia/Kolkata (IST)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Lock size={14} className="text-emerald-400" />
                    DPDP Act 2023 &amp; TLS
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Live Operations KPI Snapshot Strip */}
          <section className="border-b border-slate-200 bg-white w-full px-4 py-8 sm:px-6 lg:px-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div className="flex items-center gap-2">
                <Activity size={16} className="text-emerald-700" />
                <p className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Live Corridor Snapshot · Odisha Pilot Ledger
                </p>
              </div>
              <Link
                href="/status"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                All services operational
                <ArrowRight size={12} />
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              <div className="kpi-card kpi-emerald p-4 sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                  Published Supply
                </p>
                <p className="mt-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-950">
                  {formatNum(stats.publishedTonnes)}
                  <span className="ml-1 text-xs font-semibold text-emerald-800">MT</span>
                </p>
                <p className="mt-1 text-[11px] text-emerald-900/80">
                  {stats.activeSites} active mine gates
                </p>
              </div>

              <div className="kpi-card kpi-blue p-4 sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-900">
                  Lifted &amp; Settled
                </p>
                <p className="mt-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-950">
                  {formatNum(stats.liftedTonnes)}
                  <span className="ml-1 text-xs font-semibold text-blue-800">MT</span>
                </p>
                <p className="mt-1 text-[11px] text-blue-900/80">
                  {stats.fulfillmentPct}% fulfillment rate
                </p>
              </div>

              <div className="kpi-card kpi-teal p-4 sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-teal-900">
                  Active Dispatches
                </p>
                <p className="mt-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-950">
                  {formatNum(stats.activeTrips)}
                </p>
                <p className="mt-1 text-[11px] text-teal-900/80">
                  QR passes &amp; gate holds
                </p>
              </div>

              <div className="kpi-card kpi-amber p-4 sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                  FCFS Queue
                </p>
                <p className="mt-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-950">
                  {formatNum(stats.pendingRequests)}
                </p>
                <p className="mt-1 text-[11px] text-amber-900/80">
                  Pending receipt review
                </p>
              </div>

              <div className="kpi-card kpi-slate p-4 sm:p-5 col-span-2 md:col-span-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Gate Turnaround
                </p>
                <p className="mt-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-950">
                  {stats.avgTurnaroundMin}
                  <span className="ml-1 text-xs font-semibold text-slate-600">min</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-600">
                  {stats.activeRoles} configured RBAC roles
                </p>
              </div>
            </div>
          </section>

          {/* Active Monthly Supply Windows Table */}
          <section className="w-full px-4 py-12 sm:px-6 lg:px-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Active supply windows
                </p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                  Published coal lifting schedules
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
                  Real-time snapshot of open lifting windows across participating sidings and
                  weighbridges. Sign in to submit FCFS requests or manage allocations.
                </p>
              </div>
              <Link
                href={actorName ? '/offers' : '/login'}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 shrink-0"
              >
                {actorName ? 'Open buyer offers' : 'Sign in to bid'}
                <ArrowRight size={14} />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Window ID</th>
                      <th className="px-5 py-3.5">Site / Siding</th>
                      <th className="px-5 py-3.5">Coal Grade</th>
                      <th className="px-5 py-3.5">Quota Policy</th>
                      <th className="px-5 py-3.5">Lifting Window (IST)</th>
                      <th className="px-5 py-3.5">Allocation Progress</th>
                      <th className="px-5 py-3.5 text-center">FCFS Queue</th>
                      <th className="px-5 py-3.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {listings.map((row) => {
                      const pct =
                        row.totalTonnes > 0
                          ? Math.min(100, Math.round((row.approvedTonnes / row.totalTonnes) * 100))
                          : 0;
                      const remaining = Math.max(0, row.totalTonnes - row.approvedTonnes);
                      return (
                        <tr key={`${row.id}-${row.siteCode}`} className="hover:bg-slate-50/70 transition">
                          <td className="px-5 py-4 font-mono font-bold text-slate-900">
                            {row.id}
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-950">{row.siteName}</p>
                            <p className="text-[11px] font-mono text-slate-400">{row.siteCode}</p>
                          </td>
                          <td className="px-5 py-4 text-slate-700 font-medium">{row.grade}</td>
                          <td className="px-5 py-4">
                            <span className="rounded-lg bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              {row.policyLabel}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                            {row.windowLabel}
                          </td>
                          <td className="px-5 py-4 min-w-[200px]">
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-mono font-semibold text-slate-900">
                                {formatNum(row.approvedTonnes)} / {formatNum(row.totalTonnes)} MT
                              </span>
                              <span className="font-mono text-emerald-700 font-bold">{pct}%</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <p className="mt-1 text-[10px] text-slate-500 font-mono">
                              {formatNum(remaining)} MT remaining
                            </p>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-50 border border-amber-200 px-2 font-mono text-[11px] font-bold text-amber-800">
                              {row.pendingRequests}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                              Open
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* 3-Step Workflow Section */}
          <section id="workflow" className="border-t border-slate-200 bg-white w-full px-4 py-14 sm:px-6 sm:py-16 lg:px-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  End-to-end operations
                </p>
                <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                  One ledger from supplier listing to final delivery
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Every tonne is tracked in integer kilograms across immutable PostgreSQL buckets,
                  gate holds, weighbridge slips, and destination receipts.
                </p>
              </div>
              <Link
                href="/workflow"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline shrink-0"
              >
                Explore all 6 stages <ArrowRight size={13} />
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {WORKFLOW_STEPS.map(({ num, icon: Icon, title, text, href, tone, iconCls }) => (
                <Link
                  key={num}
                  href={href}
                  className={`kpi-card ${tone} block p-5 sm:p-6`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`inline-grid h-10 w-10 place-items-center rounded-xl ${iconCls}`}>
                      <Icon size={20} />
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-500">{num}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{text}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
                    Explore workflow <ArrowRight size={13} />
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Capabilities Grid */}
          <section
            id="capabilities"
            className="border-y border-slate-200 bg-white w-full px-4 py-14 sm:px-6 sm:py-16 lg:px-10"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Platform capabilities
                </p>
                <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                  Built for operational fairness and audit precision
                </h2>
              </div>
              <Link
                href="/capabilities"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline shrink-0"
              >
                View full catalog <ArrowRight size={13} />
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {CAPABILITIES.map(({ icon: Icon, title, text }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-emerald-300 hover:bg-emerald-50/40"
                >
                  <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-800">
                    <Icon size={18} />
                  </span>
                  <h3 className="mt-3.5 text-sm font-bold text-slate-950">{title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Security & DPDP Strip */}
          <section id="security" className="w-full px-4 py-14 sm:px-6 lg:px-10">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  <ShieldCheck size={15} />
                  DPDP Act 2023 &amp; VAPT hardened
                </span>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
                  Strict PostgreSQL integrity, private grievances &amp; role isolation
                </h2>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1 text-xs font-medium text-emerald-950">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-700" /> TLS + HSTS + CSP
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-700" /> HttpOnly sessions
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Rate-limited auth
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Optional GPS/Finance off
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  href="/security"
                  className="inline-flex h-10 items-center rounded-xl border border-emerald-300 bg-white px-4 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100/60"
                >
                  Security controls
                </Link>
                <Link
                  href="/privacy"
                  className="inline-flex h-10 items-center rounded-xl border border-emerald-300 bg-white px-4 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100/60"
                >
                  Privacy notice
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
                >
                  Sign in to portal
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </section>
        </main>

        <PublicFooter />
      </div>
    </MotionConfig>
  );
}
