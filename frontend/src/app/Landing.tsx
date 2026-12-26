'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, MotionConfig, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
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
    titleTop: 'FAIR',
    titleMid: 'ALLOCATION',
    titleAccent: 'PIT TO GATE',
    calloutTitle: 'MINING WITH PRECISION',
    body: 'Coordinate monthly supply windows, strict FCFS buyer queues, rolling or fixed quota buckets, multi-carrier nominations, QR gate passes, manual weighbridge slips, and private grievance routing in one auditable PostgreSQL ledger.',
  },
  {
    image: '/loading.webp',
    label: 'Allocation',
    alt: 'Excavator loading coal into heavy mining haul truck',
    titleTop: 'PLAN',
    titleMid: 'EVERY TONNE',
    titleAccent: 'WITH CONTROL',
    calloutTitle: '3-DAY QUOTA ENGINE',
    body: 'Publish lifting windows, approve buyer requests strictly in committed receipt order, and watch daily integer-kg quota buckets release and reconcile atomically.',
  },
  {
    image: '/pit.webp',
    label: 'Reconciliation',
    alt: 'Wide view of open-pit coal mining operations',
    titleTop: 'EVERY LIFT',
    titleMid: 'ACCOUNTED',
    titleAccent: 'IN REAL TIME',
    calloutTitle: 'AUDIT-READY SLIPS',
    body: 'Match tare and gross weighbridge slips against active gate holds, flag excess loads before exit, and confirm destination delivery with zero double counting.',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    icon: Boxes,
    title: 'Supply & FCFS Allocation',
    text: 'Publish monthly lifting windows, receive buyer requests in strict receipt order, and release daily quota buckets with zero rounding drift.',
    href: '/workflow#supply',
  },
  {
    num: '02',
    icon: Truck,
    title: 'Multi-Carrier Dispatch & QR',
    text: 'Nominate multiple transporters under one parent balance, schedule compliant trucks & drivers, and verify opaque QR passes at the gate.',
    href: '/workflow#dispatch',
  },
  {
    num: '03',
    icon: Scale,
    title: 'Manual Weights & Reports',
    text: 'Post tare/gross slips, auto-release unused holds, flag excess weight exceptions, and export reconciled CSV statements in IST.',
    href: '/workflow#weights',
  },
];

const CAPABILITIES = [
  {
    icon: ListOrdered,
    title: 'Strict FCFS Request Queue',
    text: 'Committed receipt order enforced under PostgreSQL transaction locks — no skipping or silent partial grants.',
    pct: 100,
  },
  {
    icon: Layers,
    title: 'Rolling & Fixed 3-Day Windows',
    text: 'Integer kg arithmetic across eligible service days with side-by-side policy previews before activation.',
    pct: 96,
  },
  {
    icon: Truck,
    title: 'Dual-Mode QR Passes',
    text: 'Supports both trip QR and reusable vehicle QR credentials with instant revocation and plate verification.',
    pct: 98,
  },
  {
    icon: BarChart3,
    title: 'Live Analytics & Reconciliation',
    text: 'Interactive breakdown charts, sortable Sr. No. tables, insightful filters, and reconciled exports.',
    pct: 94,
  },
  {
    icon: MessageSquareWarning,
    title: 'Private Incident Case Desk',
    text: 'Driver grievances stay isolated from employers and route to authorised Revenue, RTO, or liaison officers.',
    pct: 100,
  },
  {
    icon: KeyRound,
    title: 'Dynamic RBAC & Governance',
    text: 'Create custom roles, toggle granular permissions live, and keep optional GPS/Finance disabled by default.',
    pct: 95,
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
      <div className="min-h-screen flex flex-col obsidian-texture text-neutral-100">
        <PublicHeader
          actorName={actorName}
          actorRole={actorRole}
          destination={destination}
        />

        <main className="flex-1">
          {/* Full-Bleed Industrial Hero Carousel matching MINEX reference */}
          <section className="relative overflow-hidden bg-[#050505] text-white min-h-[560px] sm:min-h-[620px] lg:min-h-[660px] flex items-center border-b border-white/10">
            <AnimatePresence mode="wait">
              <motion.img
                key={currentSlide.image}
                src={currentSlide.image}
                alt={currentSlide.alt}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 0.72, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.75, ease: EASE }}
                className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-center"
              />
            </AnimatePresence>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050505]/92 via-[#050505]/55 to-[#050505]/35"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#070707] to-transparent"
            />

            <div className="relative z-10 w-full px-4 py-16 sm:px-6 sm:py-20 lg:px-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-10">
                {/* Left Stacked Uppercase Hero Headline */}
                <div className="max-w-2xl">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={slideIdx}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.35, ease: EASE }}
                    >
                      <h1 className="text-4xl sm:text-6xl xl:text-7xl font-bold uppercase tracking-tight leading-[0.98]">
                        <span className="text-[#f59723]">{currentSlide.titleTop}</span>
                        <br />
                        <span className="text-white">{currentSlide.titleMid}</span>
                        <br />
                        <span className="text-[#f59723]">{currentSlide.titleAccent}</span>
                      </h1>

                      <p className="mt-5 text-sm sm:text-base leading-relaxed text-neutral-300 max-w-xl">
                        {currentSlide.body}
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <Link
                      href={actorName ? destination : '/login'}
                      prefetch={true}
                      className="inline-flex h-11 items-center gap-2 border border-[#f59723] bg-[#f59723] px-6 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
                    >
                      {actorName ? 'Go to Workspace' : 'Open Portal'}
                      <ArrowRight size={15} />
                    </Link>
                    <Link
                      href="/guide"
                      prefetch={true}
                      className="inline-flex h-11 items-center gap-2 border border-white/35 bg-black/40 px-6 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#f59723] hover:text-[#f59723]"
                    >
                      Discover More
                    </Link>
                  </div>

                  {/* Carousel Controls */}
                  <div className="mt-8 flex flex-wrap items-center gap-2">
                    {HERO_SLIDES.map((s, idx) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setSlideIdx(idx)}
                        className={`h-8 px-3.5 text-[11px] font-bold uppercase tracking-wider transition border ${
                          idx === slideIdx
                            ? 'border-[#f59723] bg-[#f59723] text-black'
                            : 'border-white/25 bg-black/45 text-neutral-200 hover:border-[#f59723] hover:text-[#f59723]'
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
                        className="inline-grid h-8 w-8 place-items-center border border-white/25 bg-black/45 text-white hover:border-[#f59723] hover:text-[#f59723]"
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
                        onClick={() => setPlaying((p) => !p)}
                        className="inline-grid h-8 w-8 place-items-center border border-white/25 bg-black/45 text-white hover:border-[#f59723] hover:text-[#f59723]"
                      >
                        {playing ? <Pause size={13} /> : <Play size={13} />}
                      </button>
                      <button
                        type="button"
                        aria-label="Next slide"
                        onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
                        className="inline-grid h-8 w-8 place-items-center border border-white/25 bg-black/45 text-white hover:border-[#f59723] hover:text-[#f59723]"
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Precision Callout */}
                <div className="hidden lg:block max-w-xs border-l-2 border-[#f59723] pl-5 py-2 bg-black/40 backdrop-blur-xs">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f59723]">
                    {currentSlide.calloutTitle}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-300">
                    Integer-kg PostgreSQL ledger across every siding, weighbridge slip, and
                    gate pass in Asia/Kolkata (IST).
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    <span className="inline-flex items-center gap-1">
                      <Globe size={11} className="text-[#f59723]" /> EN · HI · OR
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Lock size={11} className="text-[#f59723]" /> DPDP 2023
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Corridor Snapshot KPI Row (matching 12B+ / 99.9% amber reference metrics) */}
          <section className="border-b border-white/10 bg-[#0b0b0b] w-full px-4 py-10 sm:px-6 lg:px-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div className="flex items-center gap-2">
                <Activity size={15} className="text-[#f59723]" />
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f59723]">
                  Live Corridor Snapshot · Odisha Ledger
                </p>
              </div>
              <Link
                href="/security"
                prefetch={true}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-300 hover:text-[#f59723]"
              >
                <span className="h-2 w-2 rounded-full bg-[#f59723] animate-pulse" />
                DPDP &amp; Ledger Active
                <ArrowRight size={12} />
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="kpi-card p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  Published Supply
                </p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#f59723]">
                  {formatNum(stats.publishedTonnes)}
                  <span className="ml-1 text-xs font-semibold text-neutral-300">MT</span>
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {stats.activeSites} active mine gates
                </p>
              </div>

              <div className="kpi-card p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  Lifted &amp; Settled
                </p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                  {formatNum(stats.liftedTonnes)}
                  <span className="ml-1 text-xs font-semibold text-[#f59723]">MT</span>
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {stats.fulfillmentPct}% fulfillment rate
                </p>
              </div>

              <div className="kpi-card p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  Active Dispatches
                </p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#f59723]">
                  {formatNum(stats.activeTrips)}
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  QR passes &amp; gate holds
                </p>
              </div>

              <div className="kpi-card p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  FCFS Queue
                </p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                  {formatNum(stats.pendingRequests)}
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  Pending receipt review
                </p>
              </div>

              <div className="kpi-card p-5 col-span-2 md:col-span-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  Gate Turnaround
                </p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#f59723]">
                  {stats.avgTurnaroundMin}
                  <span className="ml-1 text-xs font-semibold text-neutral-300">min</span>
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {stats.activeRoles} configured RBAC roles
                </p>
              </div>
            </div>
          </section>

          {/* Active Monthly Supply Windows Table */}
          <section className="w-full px-4 py-14 sm:px-6 lg:px-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f59723]">
                  Active Supply Windows
                </p>
                <h2 className="mt-1.5 text-2xl sm:text-4xl font-bold uppercase tracking-tight text-white">
                  Published Coal <span className="text-[#f59723]">Lifting Schedules</span>
                </h2>
                <p className="mt-2 text-sm text-neutral-400 max-w-2xl">
                  Real-time snapshot of open lifting windows across participating sidings and
                  weighbridges. Sign in to submit FCFS requests or manage allocations.
                </p>
              </div>
              <Link
                href={actorName ? '/offers' : '/login'}
                prefetch={true}
                className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] shrink-0"
              >
                {actorName ? 'Open Buyer Offers' : 'Sign In to Bid'}
                <ArrowRight size={14} />
              </Link>
            </div>

            <div className="border border-white/10 bg-[#111111] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0a0a0a] border-b border-white/10 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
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
                  <tbody className="divide-y divide-white/8">
                    {listings.map((row) => {
                      const pct =
                        row.totalTonnes > 0
                          ? Math.min(100, Math.round((row.approvedTonnes / row.totalTonnes) * 100))
                          : 0;
                      const remaining = Math.max(0, row.totalTonnes - row.approvedTonnes);
                      return (
                        <tr
                          key={`${row.id}-${row.siteCode}`}
                          className="hover:bg-white/[0.03] transition"
                        >
                          <td className="px-5 py-4 font-mono font-bold text-[#f59723]">
                            {row.id}
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-semibold text-white">{row.siteName}</p>
                            <p className="text-[11px] font-mono text-neutral-500">{row.siteCode}</p>
                          </td>
                          <td className="px-5 py-4 text-neutral-300 font-medium">{row.grade}</td>
                          <td className="px-5 py-4">
                            <span className="border border-white/15 bg-black/50 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-200">
                              {row.policyLabel}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-neutral-400 whitespace-nowrap">
                            {row.windowLabel}
                          </td>
                          <td className="px-5 py-4 min-w-[200px]">
                            <div className="flex items-center justify-between text-[11px] mb-1.5">
                              <span className="font-mono font-semibold text-white">
                                {formatNum(row.approvedTonnes)} / {formatNum(row.totalTonnes)} MT
                              </span>
                              <span className="font-mono text-[#f59723] font-bold">{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-[#f59723]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <p className="mt-1 text-[10px] text-neutral-500 font-mono">
                              {formatNum(remaining)} MT remaining
                            </p>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className="inline-flex h-6 min-w-6 items-center justify-center border border-[#f59723]/40 bg-[#f59723]/10 px-2 font-mono text-[11px] font-bold text-[#f59723]">
                              {row.pendingRequests}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <span className="inline-flex items-center gap-1.5 border border-[#f59723]/40 bg-[#f59723]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f59723]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#f59723]" />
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

          {/* 3-Step Workflow Section matching dark bordered cards with amber arrow */}
          <section
            id="workflow"
            className="border-t border-white/10 bg-[#0b0b0b] w-full px-4 py-16 sm:px-6 lg:px-10"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f59723]">
                  End-to-End Operations
                </p>
                <h2 className="mt-1.5 text-2xl sm:text-4xl font-bold uppercase tracking-tight text-white">
                  Powering <span className="text-[#f59723]">Pit-to-Gate</span> Logistics
                </h2>
                <p className="mt-2 text-sm text-neutral-400">
                  Every tonne is tracked in integer kilograms across immutable PostgreSQL buckets,
                  gate holds, weighbridge slips, and destination receipts.
                </p>
              </div>
              <Link
                href="/workflow"
                prefetch={true}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#f59723] hover:underline shrink-0"
              >
                Explore All 6 Stages <ArrowRight size={13} />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
              {WORKFLOW_STEPS.map(({ num, icon: Icon, title, text, href }) => (
                <Link
                  key={num}
                  href={href}
                  prefetch={true}
                  className="group kpi-card flex flex-col justify-between p-6 min-h-[220px]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-grid h-10 w-10 place-items-center border border-[#f59723]/30 bg-[#f59723]/10 text-[#f59723]">
                        <Icon size={20} />
                      </span>
                      <span className="font-mono text-xs font-bold text-[#f59723]">{num}</span>
                    </div>
                    <h3 className="mt-5 text-base font-bold uppercase tracking-wide text-white group-hover:text-[#f59723] transition">
                      {title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-neutral-400">{text}</p>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-300 group-hover:text-[#f59723]">
                      Explore Stage
                    </span>
                    <ArrowUpRight
                      size={16}
                      className="text-[#f59723] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Full-Width Mid-Page Industrial CTA Banner matching reference */}
          <section className="relative overflow-hidden border-y border-white/10 bg-[#050505]">
            <img
              src="/pit.webp"
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-center opacity-65"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-black/40"
            />
            <div className="relative z-10 px-4 py-16 sm:px-6 sm:py-20 text-center max-w-3xl mx-auto">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#f59723]">
                Enterprise Dispatch Ledger
              </p>
              <h2 className="mt-2 text-2xl sm:text-4xl font-bold uppercase tracking-tight text-white">
                Experience Industry-Leading Coal Logistics Today!
              </h2>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/support"
                  prefetch={true}
                  className="inline-flex h-11 items-center border border-white/40 bg-black/40 px-7 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#f59723] hover:bg-[#f59723] hover:text-black"
                >
                  Contact Us
                </Link>
                <Link
                  href="/login"
                  prefetch={true}
                  className="inline-flex h-11 items-center gap-2 bg-[#f59723] px-7 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
                >
                  Open Portal <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </section>

          {/* Capabilities Section with Thin Amber Progress Bars */}
          <section
            id="capabilities"
            className="w-full px-4 py-16 sm:px-6 lg:px-10"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f59723]">
                  Platform Capabilities
                </p>
                <h2 className="mt-1.5 text-2xl sm:text-4xl font-bold uppercase tracking-tight text-white">
                  Reliable <span className="text-[#f59723]">Coal Ledger</span> Solutions
                </h2>
              </div>
              <Link
                href="/capabilities"
                prefetch={true}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#f59723] hover:underline shrink-0"
              >
                View Full Catalog <ArrowRight size={13} />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {CAPABILITIES.map(({ icon: Icon, title, text, pct }) => (
                <div
                  key={title}
                  className="border border-white/10 bg-[#111111] p-6 transition hover:border-[#f59723]/55"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-grid h-10 w-10 place-items-center border border-[#f59723]/30 bg-[#f59723]/10 text-[#f59723]">
                      <Icon size={18} />
                    </span>
                    <span className="font-mono text-xs font-bold text-[#f59723]">{pct}%</span>
                  </div>
                  <h3 className="mt-4 text-sm font-bold uppercase tracking-wide text-white">
                    {title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-400">{text}</p>
                  <div className="mt-4 h-[3px] w-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-[#f59723]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Security & DPDP Strip */}
          <section id="security" className="w-full px-4 pb-16 sm:px-6 lg:px-10">
            <div className="border border-[#f59723]/35 bg-[#111111] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-2xl space-y-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#f59723]">
                  <ShieldCheck size={15} />
                  DPDP Act 2023 &amp; VAPT Hardened
                </span>
                <h2 className="text-xl sm:text-2xl font-bold uppercase tracking-tight text-white">
                  Strict PostgreSQL Integrity, Private Grievances &amp; Role Isolation
                </h2>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1 text-xs font-medium text-neutral-300">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-[#f59723]" /> TLS + HSTS + CSP
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-[#f59723]" /> HttpOnly Sessions
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-[#f59723]" /> Rate-Limited Auth
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-[#f59723]" /> Optional GPS/Finance Off
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  href="/security"
                  prefetch={true}
                  className="inline-flex h-10 items-center border border-white/25 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#f59723] hover:text-[#f59723]"
                >
                  Security Controls
                </Link>
                <Link
                  href="/privacy"
                  prefetch={true}
                  className="inline-flex h-10 items-center border border-white/25 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#f59723] hover:text-[#f59723]"
                >
                  Privacy Notice
                </Link>
                <Link
                  href="/login"
                  prefetch={true}
                  className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
                >
                  Sign In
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
