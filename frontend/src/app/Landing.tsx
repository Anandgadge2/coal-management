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
  Menu,
  X,
  CheckCircle2,
  Globe,
  Lock,
} from 'lucide-react';

interface LandingStats {
  publishedTonnes: number;
  pendingRequests: number;
  activeTrips: number;
  activeRoles: number;
  activeSites: number;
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
    href: '/guide#supply',
    tone: 'kpi-blue',
    iconCls: 'bg-blue-200/70 text-blue-800',
  },
  {
    num: '02',
    icon: Truck,
    title: 'Multi-carrier dispatch & QR',
    text: 'Nominate multiple transporters under one parent balance, schedule compliant trucks & drivers, and verify opaque QR passes at the gate.',
    href: '/guide#dispatch',
    tone: 'kpi-teal',
    iconCls: 'bg-teal-200/70 text-teal-800',
  },
  {
    num: '03',
    icon: Scale,
    title: 'Manual weights & reports',
    text: 'Post tare/gross slips, auto-release unused holds, flag excess weight exceptions, and export reconciled CSV statements in IST.',
    href: '/guide#weights',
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
}: {
  destination: string;
  actorName: string | null;
  actorRole: string | null;
  stats: LandingStats;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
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
        {/* Sticky Translucent Navbar */}
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="inline-grid h-9 w-9 place-items-center rounded-xl bg-emerald-700 text-white shadow-xs">
                <Layers size={18} />
              </span>
              <span className="text-lg font-bold tracking-tight text-slate-950">CoalFlow</span>
            </Link>

            <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
              <a href="#workflow" className="transition hover:text-emerald-700">
                Workflow
              </a>
              <a href="#capabilities" className="transition hover:text-emerald-700">
                Capabilities
              </a>
              <a href="#security" className="transition hover:text-emerald-700">
                Security &amp; DPDP
              </a>
              <Link href="/guide" className="transition hover:text-emerald-700">
                Field guide
              </Link>
            </nav>

            <div className="hidden sm:flex items-center gap-2.5">
              {actorName ? (
                <Link
                  href={destination}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
                >
                  Open {actorRole || 'workspace'}
                  <ArrowRight size={14} />
                </Link>
              ) : (
                <>
                  <Link
                    href="/guide"
                    className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Docs
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
                  >
                    Sign in
                    <ArrowRight size={14} />
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              aria-label="Toggle menu"
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 sm:hidden"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>

          {menuOpen && (
            <div className="border-t border-slate-200 bg-white px-4 py-3 space-y-2 sm:hidden">
              <a
                href="#workflow"
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Workflow
              </a>
              <a
                href="#capabilities"
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Capabilities
              </a>
              <Link
                href="/guide"
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Field guide
              </Link>
              <Link
                href={destination}
                onClick={() => setMenuOpen(false)}
                className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white"
              >
                {actorName ? 'Open workspace' : 'Sign in'}
                <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </header>

        <main className="flex-1">
          {/* Full-Bleed Relatable Hero Carousel */}
          <section className="relative overflow-hidden bg-[#0a1d26] text-white">
            <AnimatePresence mode="wait">
              <motion.img
                key={currentSlide.image}
                src={currentSlide.image}
                alt={currentSlide.alt}
                initial={{ opacity: 0, scale: 1.07 }}
                animate={{ opacity: 0.56, scale: 1.02 }}
                exit={{ opacity: 0, scale: 1.0 }}
                transition={{ duration: 0.9, ease: EASE }}
                className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-center"
              />
            </AnimatePresence>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07151c]/95 via-[#0a1d26]/78 to-[#07151c]/45"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07151c]/90 via-transparent to-[#07151c]/45"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-emerald-600/25 blur-3xl"
            />

            <div className="relative z-10 w-full px-4 py-16 sm:px-6 sm:py-22 lg:px-10 lg:py-26">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-7 max-w-2xl">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={slideIdx}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.35, ease: EASE }}
                    >
                      <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-950/60 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        {currentSlide.badge}
                      </span>

                      <h1 className="mt-5 text-3xl sm:text-5xl xl:text-6xl font-bold tracking-tight leading-[1.06]">
                        {currentSlide.titleLine1}
                        <br />
                        <span className="text-emerald-400">{currentSlide.titleAccent}</span>
                      </h1>

                      <p className="mt-5 text-sm sm:text-base leading-relaxed text-slate-200 max-w-xl">
                        {currentSlide.body}
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <Link
                      href={destination}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
                    >
                      {actorName ? 'Go to workspace' : 'Launch pilot portal'}
                      <ArrowRight size={16} />
                    </Link>
                    <Link
                      href="/guide"
                      className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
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
                        className={`h-8 rounded-full px-3.5 text-xs font-semibold transition border ${
                          idx === slideIdx
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                            : 'border-white/15 bg-black/25 text-slate-300 hover:border-white/35 hover:text-white'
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
                        className="inline-grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-black/25 text-white hover:bg-white/15"
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
                        onClick={() => setPlaying((p) => !p)}
                        className="inline-grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-black/25 text-white hover:bg-white/15"
                      >
                        {playing ? <Pause size={13} /> : <Play size={13} />}
                      </button>
                      <button
                        type="button"
                        aria-label="Next slide"
                        onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
                        className="inline-grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-black/25 text-white hover:bg-white/15"
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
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

                {/* Live Snapshot KPI Panel (Solid High-Contrast Cards) */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.12, ease: EASE }}
                  className="lg:col-span-5 grid grid-cols-2 gap-3 sm:gap-4"
                >
                  <div className="rounded-2xl border border-emerald-400/25 bg-emerald-950/75 p-4 sm:p-5 backdrop-blur-md">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      Published supply
                    </p>
                    <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                      {formatNum(stats.publishedTonnes)} t
                    </p>
                    <p className="mt-1 text-[11px] text-emerald-200/80">
                      {stats.activeSites} active site{stats.activeSites === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/15 bg-slate-900/75 p-4 sm:p-5 backdrop-blur-md">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      Pending queue
                    </p>
                    <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                      {formatNum(stats.pendingRequests)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-300">Strict FCFS order</p>
                  </div>
                  <div className="rounded-2xl border border-white/15 bg-slate-900/75 p-4 sm:p-5 backdrop-blur-md">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      Active trips
                    </p>
                    <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                      {formatNum(stats.activeTrips)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-300">QR pass verified</p>
                  </div>
                  <div className="rounded-2xl border border-white/15 bg-slate-900/75 p-4 sm:p-5 backdrop-blur-md">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                      RBAC roles
                    </p>
                    <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                      {formatNum(stats.activeRoles)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-300">Scoped permissions</p>
                  </div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* 3-Step Workflow Section */}
          <section id="workflow" className="w-full px-4 py-14 sm:px-6 sm:py-18 lg:px-10">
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
            className="border-y border-slate-200 bg-white w-full px-4 py-14 sm:px-6 sm:py-18 lg:px-10"
          >
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Platform capabilities
              </p>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                Built for operational fairness and audit precision
              </h2>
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
          <section id="security" className="w-full px-4 py-14 sm:px-6 sm:py-16 lg:px-10">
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

        {/* Proper Executive 4-Column Footer */}
        <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
          <div className="w-full px-4 py-12 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {/* Brand column */}
              <div className="space-y-3">
                <Link href="/" className="inline-flex items-center gap-2.5">
                  <span className="inline-grid h-9 w-9 place-items-center rounded-xl bg-emerald-600 text-white">
                    <Layers size={18} />
                  </span>
                  <span className="text-lg font-bold tracking-tight text-white">CoalFlow</span>
                </Link>
                <p className="text-xs leading-relaxed text-slate-400 max-w-xs">
                  Enterprise coal allocation, daily quota ledger, QR gate verification, manual
                  weighbridge settlement, and private driver grievance management.
                </p>
                <p className="text-[11px] font-mono text-emerald-400">
                  PostgreSQL · Asia/Kolkata (IST)
                </p>
              </div>

              {/* Platform links */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">Platform</h3>
                <ul className="mt-3 space-y-2 text-xs">
                  <li>
                    <Link href="/login" className="transition hover:text-emerald-400">
                      Sign in
                    </Link>
                  </li>
                  <li>
                    <a href="#workflow" className="transition hover:text-emerald-400">
                      Operations workflow
                    </a>
                  </li>
                  <li>
                    <a href="#capabilities" className="transition hover:text-emerald-400">
                      Capabilities
                    </a>
                  </li>
                  <li>
                    <Link href="/guide" className="transition hover:text-emerald-400">
                      Field guide
                    </Link>
                  </li>
                </ul>
              </div>

              {/* Workspaces */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">Workspaces</h3>
                <ul className="mt-3 space-y-2 text-xs">
                  <li>
                    <Link href="/supply" className="transition hover:text-emerald-400">
                      Supply &amp; FCFS queue
                    </Link>
                  </li>
                  <li>
                    <Link href="/offers" className="transition hover:text-emerald-400">
                      Buyer offers
                    </Link>
                  </li>
                  <li>
                    <Link href="/analytics" className="transition hover:text-emerald-400">
                      Analytics &amp; insights
                    </Link>
                  </li>
                  <li>
                    <Link href="/reports" className="transition hover:text-emerald-400">
                      Reports &amp; reconciliation
                    </Link>
                  </li>
                </ul>
              </div>

              {/* Compliance & Support */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Compliance &amp; Governance
                </h3>
                <ul className="mt-3 space-y-2 text-xs">
                  <li>
                    <Link href="/privacy" className="transition hover:text-emerald-400">
                      DPDP Act 2023 notice
                    </Link>
                  </li>
                  <li>
                    <a href="#security" className="transition hover:text-emerald-400">
                      Security &amp; VAPT controls
                    </a>
                  </li>
                  <li>
                    <Link href="/settings" className="transition hover:text-emerald-400">
                      Governance settings
                    </Link>
                  </li>
                  <li>
                    <span className="text-slate-400">Languages: EN · हिन्दी · ଓଡ଼ିଆ</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800 pt-6 text-[11px] text-slate-400">
              <p>© {new Date().getFullYear()} CoalFlow Operations Platform. All rights reserved.</p>
              <p className="font-mono">CoalFlow v3.0 · Pilot Environment</p>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
