'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Pause,
  Play,
  ChevronDown,
  Boxes,
  Truck,
  Scale,
  Menu,
  X,
  ListOrdered,
  ShieldCheck,
  MessageSquareWarning,
  KeyRound,
  MapPin,
  Clock3,
  CheckCircle2,
} from 'lucide-react';
import { Brand } from '@/components/Brand';
import { DEMO_PASSWORD } from '@/domain/rbac';

interface LandingStats {
  publishedTonnes: number;
  pendingRequests: number;
  activeTrips: number;
  activeRoles: number;
  activeSites: number;
}

const slides = [
  {
    image: '/haul.webp',
    label: 'Dispatch',
    alt: 'Loaded haul truck on a mine road',
    title: 'Coal logistics,',
    accent: 'from pit to gate.',
    body: 'Coordinate supply windows, FIFO buyer queues, digital truck passes, and weighbridge records in one shared workspace.',
    credit: 'Omid Roshan',
    source:
      'https://unsplash.com/photos/caterpillar-haul-truck-in-rocky-quarry-Evss0Whf5OI',
  },
  {
    image: '/loading.webp',
    label: 'Allocation',
    alt: 'Excavator loading a haul truck',
    title: 'Plan supply.',
    accent: 'Track demand.',
    body: 'Publish lifting windows, review buyer requests in strict receipt order, and watch daily quota buckets update atomically.',
    credit: 'Vladimir Patkachakov',
    source:
      'https://unsplash.com/photos/yellow-and-black-truck-on-road-near-mountain-during-daytime-Mx6Xmf_nbRk',
  },
  {
    image: '/pit.webp',
    label: 'Reconciliation',
    alt: 'Wide view of machinery working in an open mine',
    title: 'Every lift,',
    accent: 'accounted for.',
    body: 'Compare the net weight on each weighbridge slip against reserved holds and audit every kilogram on the lifting ledger.',
    credit: 'Tim Altmann',
    source:
      'https://unsplash.com/photos/a-large-open-pit-with-machinery-in-the-middle-of-it-bdrrcW3t2uM',
  },
];

const steps = [
  {
    icon: Boxes,
    title: 'Supply & allocation',
    text: 'Publish a listing or request coal. Track the receipt through FIFO review and daily quota bucket release.',
    anchor: 'supply',
  },
  {
    icon: Truck,
    title: 'Fleet & gate passes',
    text: 'Nominate carriers, assign vehicles and drivers, issue QR trip passes and verify them live at the gate.',
    anchor: 'dispatch',
  },
  {
    icon: Scale,
    title: 'Weighbridge & reports',
    text: 'Record net weight slips, settle reserved holds automatically, flag exceptions and export the reconciled ledger.',
    anchor: 'weights',
  },
];

const capabilities = [
  {
    icon: ListOrdered,
    title: 'Strict FIFO Request Queue',
    text: 'Lowest pending receipt is always decided first with shortfall guards and documented rejection reasons.',
  },
  {
    icon: Boxes,
    title: 'Rolling & Fixed Quota Engine',
    text: '3-day rolling or fixed block bucket expiry enforced in kg to eliminate rounding drift and double allocation.',
  },
  {
    icon: Truck,
    title: 'Carrier Nominations & Trips',
    text: 'Assign one active trip per truck, generate tamper-evident QR passes and revoke unused passes instantly.',
  },
  {
    icon: Scale,
    title: 'Weighbridge Settlement',
    text: 'Unique slip references per site, automatic hold release for under-lifts and exception alerts for excess.',
  },
  {
    icon: MessageSquareWarning,
    title: 'Private Incident Case Desk',
    text: 'Scoped strictly to reporting drivers and case workers with internal triage queues and event history.',
  },
  {
    icon: ShieldCheck,
    title: 'Dynamic Roles & Permissions',
    text: 'Create custom roles, toggle module permissions live and assign users without redeploying the portal.',
  },
];

const demoPersonas = [
  { role: 'Supplier Officer', email: 'supplier@coalflow.demo', note: 'Publish supply & decide FIFO queue' },
  { role: 'Buyer (Vedanta)', email: 'vedanta@coalflow.demo', note: 'Browse offers & nominate carriers' },
  { role: 'Dispatcher', email: 'dispatch@coalflow.demo', note: 'Assign trucks & issue QR passes' },
  { role: 'Gate Officer', email: 'gate@coalflow.demo', note: 'Verify passes & admit vehicles' },
  { role: 'Weigh Operator', email: 'weigh@coalflow.demo', note: 'Record slips & settle net weights' },
  { role: 'Administrator', email: 'admin@coalflow.demo', note: 'Manage dynamic roles & RBAC' },
];

export function Landing({
  destination,
  actorName,
  actorRole,
  stats,
}: {
  destination: string;
  actorName?: string | null;
  actorRole?: string | null;
  stats: LandingStats;
}) {
  const [index, select] = useState(0);
  const [paused, pause] = useState(true);
  const [menu, open] = useState(false);
  const start = useRef<number | null>(null);
  const slide = slides[index]!;
  const isSignedIn = destination !== '/login';
  const enter = isSignedIn ? 'Open workspace' : 'Sign in';

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => pause(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      if (!document.hidden) select((n) => (n + 1) % slides.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [paused]);

  function show(n: number) {
    pause(true);
    select((n + slides.length) % slides.length);
  }

  return (
    <div
      className="landing"
      onKeyDown={(e) => {
        if (e.key === 'Escape') open(false);
      }}
    >
      <header>
        <Link href="/" aria-label="CoalFlow home">
          <Brand />
        </Link>
        <nav className={menu ? 'expanded' : ''} onClick={() => open(false)}>
          <a href="#overview">Home</a>
          <a href="#modules">Modules</a>
          <a href="#workflow">How it works</a>
          <a href="#demo">Demo access</a>
          <Link href="/guide">Field guide</Link>
        </nav>
        <Link className="amber" href={destination}>
          {enter} <ArrowUpRight size={17} />
        </Link>
        <button
          className="navSwitch"
          aria-label="Toggle navigation"
          aria-expanded={menu}
          onClick={() => open(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>

      <main>
        {/* Hero Carousel */}
        <section
          id="overview"
          className="showcase"
          aria-label="CoalFlow operations"
          aria-roledescription="carousel"
          onTouchStart={(e) => (start.current = e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            const x = e.changedTouches[0]?.clientX;
            if (
              start.current != null &&
              x != null &&
              Math.abs(x - start.current) > 60
            )
              show(index + (x < start.current ? 1 : -1));
            start.current = null;
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') show(index + 1);
            if (e.key === 'ArrowLeft') show(index - 1);
          }}
        >
          {slides.map((s, i) => (
            <div
              className={'scene ' + (i === index ? 'current' : '')}
              key={s.image}
              aria-hidden={i !== index}
            >
              <Image
                src={s.image}
                alt={s.alt}
                fill
                sizes="100vw"
                preload={i === 0}
              />
            </div>
          ))}
          <div className="copy" aria-live={paused ? 'polite' : 'off'}>
            <div key={slide.label}>
              <p className="eyebrow">
                {actorName
                  ? `Signed in as ${actorName} · ${actorRole}`
                  : 'Talcher Lingaraj Siding · Coal Operations Platform'}
              </p>
              <h1>
                {slide.title}
                <br />
                <span>{slide.accent}</span>
              </h1>
              <p>{slide.body}</p>
            </div>
            <div className="homeActions">
              <Link href={destination} className="amber">
                {isSignedIn ? 'Return to workspace' : 'Enter portal'}
                <ArrowRight size={18} />
              </Link>
              <Link href="/login">
                Demo credentials <KeyRound size={15} />
              </Link>
              <a href="#workflow">
                How it works <ChevronDown size={16} />
              </a>
            </div>
          </div>
          <div className="deck">
            <div className="arrows">
              <button aria-label="Previous slide" onClick={() => show(index - 1)}>
                <ArrowLeft />
              </button>
              <button aria-label="Next slide" onClick={() => show(index + 1)}>
                <ArrowRight />
              </button>
              <button
                aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
                onClick={() => pause(!paused)}
              >
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
              <span>0{index + 1} / 03</span>
            </div>
            <div className="thumbs">
              {slides.map((s, i) => (
                <button
                  key={s.label}
                  aria-pressed={i === index}
                  aria-label={'Show ' + s.label}
                  onClick={() => show(i)}
                >
                  <Image src={s.image} alt="" width={96} height={56} />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Live Operational Metrics Strip */}
        <section className="bg-[#0c2530] border-t border-white/10 text-white">
          <div className="max-w-[1680px] mx-auto px-[6vw] py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9eb8c2] font-semibold">
                Published supply
              </p>
              <p className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--gold)]">
                {stats.publishedTonnes.toLocaleString('en-IN')} t
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9eb8c2] font-semibold">
                Pending FIFO queue
              </p>
              <p className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums">
                {stats.pendingRequests} request{stats.pendingRequests === 1 ? '' : 's'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9eb8c2] font-semibold">
                Active trips & passes
              </p>
              <p className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums">
                {stats.activeTrips} trip{stats.activeTrips === 1 ? '' : 's'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9eb8c2] font-semibold">
                Configured RBAC roles
              </p>
              <p className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums">
                {stats.activeRoles} roles · {stats.activeSites} site
              </p>
            </div>
          </div>
        </section>

        {/* Platform Modules */}
        <section id="modules" className="max-w-[1680px] mx-auto px-[6vw] pt-16 pb-6">
          <p className="eyebrow text-[var(--accent)] flex items-center gap-3">
            <span className="inline-block w-8 h-[2px] bg-current" />
            Platform modules
          </p>
          <h2 className="text-[clamp(28px,2.8vw,46px)] font-extrabold tracking-[-0.045em] text-[var(--ink)] mt-2 mb-8">
            Built for realistic pit-to-gate operations
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {capabilities.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="rounded-[16px] border border-[var(--line)] bg-white p-6 shadow-[var(--shadow)] flex flex-col gap-3"
              >
                <span className="tile">
                  <Icon size={20} />
                </span>
                <h3 className="text-lg font-extrabold tracking-[-0.025em] text-[var(--ink)]">
                  {title}
                </h3>
                <p className="text-sm text-[var(--muted)] leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="workflow">
          <p className="eyebrow">How it works</p>
          <h2>Follow a shipment</h2>
          <div className="stepGrid">
            {steps.map(({ icon: Icon, title, text, anchor }, i) => (
              <a key={anchor} href={'/guide#' + anchor}>
                <div>
                  <Icon size={26} />
                  <span>0{i + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
                <strong>
                  View steps <ArrowRight size={16} />
                </strong>
              </a>
            ))}
          </div>
        </section>

        {/* Demo Credentials Access Band */}
        <section id="demo" className="max-w-[1680px] mx-auto px-[6vw] pb-20">
          <div className="rounded-[20px] border border-[var(--line)] bg-white p-6 sm:p-10 shadow-[var(--shadow)]">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[var(--line-soft)]">
              <div>
                <p className="eyebrow text-[var(--accent)] flex items-center gap-3">
                  <span className="inline-block w-8 h-[2px] bg-current" />
                  Pilot demo access
                </p>
                <h2 className="text-[clamp(26px,2.5vw,40px)] font-extrabold tracking-[-0.04em] text-[var(--ink)] mt-2">
                  Explore every role with realistic data
                </h2>
                <p className="mt-2 text-sm text-[var(--muted)] max-w-2xl">
                  All pilot accounts share the demo password{' '}
                  <code className="rounded bg-[var(--tint)] px-2 py-0.5 font-mono font-semibold text-[var(--accent-hover)]">
                    {DEMO_PASSWORD}
                  </code>
                  . Sign in directly from the login page to test supply listings, FIFO approvals,
                  QR trip passes, weighbridge settlement, and dynamic RBAC.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/login" className="primary">
                  Go to login page <ArrowRight size={16} />
                </Link>
                <Link href="/guide" className="secondary">
                  Read field guide
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">
              {demoPersonas.map((p) => (
                <Link
                  key={p.email}
                  href="/login"
                  className="rounded-[12px] border border-[var(--line-soft)] bg-[var(--canvas)]/60 hover:bg-[var(--tint)]/45 hover:border-[var(--accent)]/50 p-4 transition flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm font-bold text-[var(--ink)]">{p.role}</strong>
                    <CheckCircle2 size={15} className="text-[var(--accent)]" />
                  </div>
                  <code className="text-xs font-mono text-[var(--muted)]">{p.email}</code>
                  <p className="text-xs text-[var(--muted)] mt-1">{p.note}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="flex flex-col gap-1">
          <Brand />
          <small className="flex items-center gap-3 text-[#b5cbd3] mt-1">
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} /> Talcher Lingaraj Siding (MCL-TAL-01)
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock3 size={12} /> Asia/Kolkata (IST)
            </span>
          </small>
        </div>
        <small>
          Photography from Unsplash ·{' '}
          {slides.map((s) => (
            <a key={s.credit} href={s.source}>
              {s.credit}
            </a>
          ))}
        </small>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/login" className="underline text-[#e1ecee] hover:text-[var(--gold)]">
            Sign in
          </Link>
          <Link href="/guide" className="underline text-[#e1ecee] hover:text-[var(--gold)]">
            Field guide
          </Link>
          <a href="#overview" className="hover:text-[var(--gold)]">
            Back to top ↑
          </a>
        </div>
      </footer>
    </div>
  );
}
