'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  MapPin,
  Mail,
  ShieldCheck,
  Menu,
  X,
  Plus,
  ArrowRight,
  Globe,
  Phone,
  CheckCircle2,
  Sparkles,
  Lock,
  FileText,
  LifeBuoy,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

export interface PublicHeaderProps {
  actorName?: string | null;
  actorRole?: string | null;
  destination?: string;
}

const PRIMARY_NAV = [
  { href: '/', label: 'Home' },
  { href: '/workflow', label: 'Workflow' },
  { href: '/capabilities', label: 'Capabilities' },
  { href: '/security', label: 'Security' },
  { href: '/guide', label: 'Field guide' },
  { href: '/status', label: 'Status' },
] as const;

const PAGES_NAV = [
  {
    href: '/updates',
    label: 'Release notes',
    desc: 'Changelog & v3.0 milestones',
    icon: Sparkles,
  },
  {
    href: '/privacy',
    label: 'Privacy & DPDP',
    desc: 'DPDP Act 2023 compliance',
    icon: Lock,
  },
  {
    href: '/terms',
    label: 'Terms of service',
    desc: 'Operating rules & governance',
    icon: FileText,
  },
  {
    href: '/support',
    label: 'Support & desk',
    desc: '24×7 gate, ops & DPO desk',
    icon: LifeBuoy,
  },
] as const;

function CoalFlowHexMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M20 2 35.5 11v18L20 38 4.5 29V11L20 2Z"
        fill="#141414"
        stroke="#f59723"
        strokeWidth="2.2"
      />
      <path d="M20 8.5 30 14.2 20 20 10 14.2 20 8.5Z" fill="#f59723" />
      <path
        d="M10 19.5 20 25.3 30 19.5v4.2L20 29.5 10 23.7v-4.2Z"
        fill="#f5f5f5"
      />
      <path
        d="M10 26.8 20 32.6 30 26.8v2.6L20 35.2 10 29.4v-2.6Z"
        fill="#f59723"
        fillOpacity="0.85"
      />
    </svg>
  );
}

export function PublicHeader({
  actorName = null,
  actorRole = null,
  destination = '/login',
}: PublicHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    setMoreOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  const isPagesActive = PAGES_NAV.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* Slim Top Utility Bar matching industrial reference */}
      <div className="hidden md:block bg-[#050505] border-b border-white/10 text-neutral-300">
        <div className="flex h-11 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-10 text-[11px]">
          <div className="flex items-center gap-7">
            <div className="flex items-center gap-2">
              <MapPin size={13} className="text-[#f59723] shrink-0" />
              <div className="leading-tight">
                <p className="font-semibold text-white">Talcher &amp; Angul, Odisha</p>
                <p className="text-[10px] text-neutral-400">Asia/Kolkata (IST)</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Mail size={13} className="text-[#f59723] shrink-0" />
              <div className="leading-tight">
                <p className="font-semibold text-white">ops-support@coalflow.demo</p>
                <p className="text-[10px] text-neutral-400">24×7 Gate &amp; Ops Desk</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck size={13} className="text-[#f59723] shrink-0" />
              <div className="leading-tight">
                <p className="font-semibold text-white">DPDP Act 2023</p>
                <p className="text-[10px] text-neutral-400">Auditable Coal Logistics Ledger</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-neutral-400">
            <span className="inline-flex items-center gap-1.5">
              <Globe size={12} className="text-[#f59723]" />
              EN · हिन्दी · ଓଡ଼ିଆ
            </span>
            <Link
              href="/status"
              prefetch={true}
              className="inline-flex items-center gap-1.5 text-neutral-300 hover:text-[#f59723] transition"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#f59723] animate-pulse" />
              System Online
            </Link>
          </div>
        </div>
      </div>

      {/* Main Obsidian Navigation Bar */}
      <div
        className={`w-full border-b transition-colors duration-200 backdrop-blur-md ${
          scrolled
            ? 'bg-[#080808]/98 border-white/15'
            : 'bg-[#0a0a0a]/92 border-white/10'
        }`}
      >
        <div className="flex h-[68px] w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          {/* Brand Lockup */}
          <Link href="/" prefetch={true} className="inline-flex items-center gap-2.5 shrink-0">
            <CoalFlowHexMark size={34} />
            <span className="flex flex-col leading-none">
              <span className="text-[18px] font-bold tracking-[0.06em] uppercase text-white">
                CoalFlow
              </span>
              <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#f59723]">
                Mining &amp; Logistics
              </span>
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 text-[13px] font-medium"
          >
            {PRIMARY_NAV.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  className={`relative py-1 transition-colors whitespace-nowrap ${
                    active
                      ? 'text-[#f59723] font-semibold'
                      : 'text-neutral-200 hover:text-[#f59723]'
                  }`}
                >
                  {item.label}
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[2px] h-[2px] bg-[#f59723]"
                    />
                  ) : null}
                </Link>
              );
            })}

            {/* Pages + Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                onClick={() => setMoreOpen((v) => !v)}
                className={`inline-flex items-center gap-1 py-1 transition-colors whitespace-nowrap ${
                  moreOpen || isPagesActive
                    ? 'text-[#f59723] font-semibold'
                    : 'text-neutral-200 hover:text-[#f59723]'
                }`}
              >
                <span>Pages</span>
                <Plus
                  size={13}
                  className={`text-[#f59723] transition-transform duration-150 ${
                    moreOpen ? 'rotate-45' : ''
                  }`}
                />
              </button>

              {moreOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+14px)] w-72 border border-white/15 bg-[#101010] p-2 shadow-2xl shadow-black/70"
                >
                  <p className="px-3 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                    Docs &amp; Governance
                  </p>
                  {PAGES_NAV.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={true}
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className={`flex items-start gap-3 px-3 py-2.5 transition ${
                          active
                            ? 'bg-[#f59723]/15 text-[#f59723]'
                            : 'text-neutral-200 hover:bg-white/5'
                        }`}
                      >
                        <Icon size={15} className="mt-0.5 text-[#f59723] shrink-0" />
                        <span className="min-w-0">
                          <span className="block text-xs font-bold uppercase tracking-wide text-white">
                            {item.label}
                          </span>
                          <span className="block text-[11px] text-neutral-400">
                            {item.desc}
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <Link
              href="/support"
              prefetch={true}
              className={`py-1 transition-colors whitespace-nowrap ${
                pathname === '/support'
                  ? 'text-[#f59723] font-semibold'
                  : 'text-neutral-200 hover:text-[#f59723]'
              }`}
            >
              Contact
            </Link>
          </nav>

          {/* Right Action CTA + Theme Toggle */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <ThemeToggle variant="icon" />
            <Link
              href={actorName ? destination : '/login'}
              prefetch={true}
              className="hidden sm:inline-flex group h-10 items-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
            >
              <span>{actorName ? `Open ${actorRole || 'Portal'}` : 'Sign In'}</span>
              <ArrowRight
                size={14}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </Link>

            {/* Mobile Toggle */}
            <button
              type="button"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center border border-white/20 bg-[#141414] text-white lg:hidden"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="border-t border-white/10 bg-[#0b0b0b] px-4 py-4 space-y-4 lg:hidden">
            <div className="space-y-1">
              {PRIMARY_NAV.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={() => setMenuOpen(false)}
                    className={`block px-3 py-2.5 text-sm font-semibold uppercase tracking-wide ${
                      active
                        ? 'bg-[#f59723]/15 text-[#f59723] border-l-2 border-[#f59723]'
                        : 'text-neutral-200 hover:bg-white/5'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="space-y-1 border-t border-white/10 pt-3">
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                Pages
              </p>
              {PAGES_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 text-xs font-semibold text-neutral-300 hover:text-[#f59723]"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <Link
              href={actorName ? destination : '/login'}
              prefetch={true}
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-11 w-full items-center justify-center gap-2 bg-[#f59723] px-4 text-xs font-bold uppercase tracking-wider text-black"
            >
              {actorName ? `Open ${actorRole || 'Portal'}` : 'Sign In'}
              <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}

export function PublicFooter() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) return;
    setSubscribed(true);
    setEmail('');
  }

  return (
    <footer className="border-t border-white/10 bg-[#050505] text-neutral-400">
      <div className="w-full px-4 py-12 sm:px-6 lg:px-10">
        {/* Top Row: Brand + Newsletter CTA matching industrial reference */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-white/10 pb-10">
          <Link href="/" prefetch={true} className="inline-flex items-center gap-3 shrink-0">
            <CoalFlowHexMark size={40} />
            <span className="flex flex-col leading-none">
              <span className="text-xl font-bold tracking-[0.06em] uppercase text-white">
                CoalFlow
              </span>
              <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.22em] text-[#f59723]">
                Mining &amp; Logistics
              </span>
            </span>
          </Link>

          <div className="w-full lg:max-w-lg">
            <p className="text-sm font-bold text-white mb-2.5">
              Stay Informed, Subscribe Today!
            </p>
            {subscribed ? (
              <div className="flex items-center gap-2 border border-[#f59723]/40 bg-[#f59723]/10 px-4 py-2.5 text-xs font-semibold text-[#f59723]">
                <CheckCircle2 size={15} />
                <span>Subscribed to CoalFlow operational &amp; release updates.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-0">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your Email"
                  aria-label="Email address for updates"
                  className="h-11 flex-1 border border-white/15 bg-[#111111] px-4 text-xs text-white placeholder:text-neutral-500 focus:border-[#f59723] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-11 bg-[#f59723] px-6 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f] shrink-0"
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </div>

        {/* 4-Column Navigation Grid */}
        <div className="grid grid-cols-1 gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
              About CoalFlow
            </h3>
            <p className="text-xs leading-relaxed text-neutral-400 max-w-xs">
              Enterprise multi-supplier coal allocation, daily integer-kg quota ledger,
              dual-mode QR gate passes, manual weighbridge settlement, and private driver
              grievance routing.
            </p>
            <p className="text-[11px] font-mono text-[#f59723]">
              PostgreSQL · Asia/Kolkata (IST)
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
              Quick Links
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/" prefetch={true} className="transition hover:text-[#f59723]">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/workflow" prefetch={true} className="transition hover:text-[#f59723]">
                  Operations Workflow
                </Link>
              </li>
              <li>
                <Link href="/capabilities" prefetch={true} className="transition hover:text-[#f59723]">
                  Platform Capabilities
                </Link>
              </li>
              <li>
                <Link href="/guide" prefetch={true} className="transition hover:text-[#f59723]">
                  Field Guide
                </Link>
              </li>
              <li>
                <Link href="/updates" prefetch={true} className="transition hover:text-[#f59723]">
                  Release Notes
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
              Role Portals
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/login" prefetch={true} className="transition hover:text-[#f59723]">
                  Portal Sign In
                </Link>
              </li>
              <li>
                <Link href="/supply" prefetch={true} className="transition hover:text-[#f59723]">
                  Supply &amp; FCFS Queue
                </Link>
              </li>
              <li>
                <Link href="/offers" prefetch={true} className="transition hover:text-[#f59723]">
                  Buyer Offers &amp; Requests
                </Link>
              </li>
              <li>
                <Link href="/analytics" prefetch={true} className="transition hover:text-[#f59723]">
                  Analytics &amp; Insights
                </Link>
              </li>
              <li>
                <Link href="/reports" prefetch={true} className="transition hover:text-[#f59723]">
                  Reports &amp; Reconciliation
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
              Address &amp; Compliance
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs">
              <li className="flex items-start gap-2">
                <MapPin size={14} className="mt-0.5 text-[#f59723] shrink-0" />
                <span>Talcher Lingaraj Siding, Angul District, Odisha, India</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail size={14} className="text-[#f59723] shrink-0" />
                <Link href="/support" prefetch={true} className="hover:text-[#f59723]">
                  ops-support@coalflow.demo
                </Link>
              </li>
              <li className="flex items-center gap-2">
                <Phone size={14} className="text-[#f59723] shrink-0" />
                <span className="font-mono">+91 674-555-0142</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/10 pt-6 text-[11px] text-neutral-500">
          <p>CoalFlow, 2026 © All Rights Reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/terms" prefetch={true} className="hover:text-[#f59723]">
              Terms &amp; Conditions
            </Link>
            <span className="text-white/15">|</span>
            <Link href="/privacy" prefetch={true} className="hover:text-[#f59723]">
              Privacy Policy
            </Link>
            <span className="text-white/15">|</span>
            <Link href="/security" prefetch={true} className="hover:text-[#f59723]">
              Security
            </Link>
            <span className="text-white/15">|</span>
            <Link href="/status" prefetch={true} className="hover:text-[#f59723]">
              Status
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PublicPageShell({
  actorName,
  actorRole,
  destination,
  eyebrow,
  title,
  subtitle,
  action,
  children,
}: {
  actorName?: string | null;
  actorRole?: string | null;
  destination?: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col obsidian-texture text-neutral-100">
      <PublicHeader actorName={actorName} actorRole={actorRole} destination={destination} />
      <main className="flex-1 w-full">
        {/* Industrial Photo Subpage Hero Banner matching reference screenshot 3 */}
        <section className="relative overflow-hidden border-b border-white/10 bg-[#050505]">
          <img
            src="/loading.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-black/75 to-[#070707]"
          />
          <div className="relative z-10 w-full px-4 py-14 sm:px-6 sm:py-16 lg:px-10 text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f59723]">
              {eyebrow}
            </p>
            <h1 className="mt-2 text-3xl sm:text-5xl font-bold uppercase tracking-tight text-white">
              {title}
            </h1>
            <p className="mt-3 text-xs font-medium text-neutral-300">
              <Link href="/" prefetch={true} className="text-[#f59723] hover:underline">
                Home
              </Link>{' '}
              <span className="mx-1.5 text-neutral-500">–</span>
              <span>{eyebrow}</span>
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-neutral-300">
              {subtitle}
            </p>
            {action ? (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {action}
              </div>
            ) : null}
          </div>
        </section>

        <div className="w-full px-4 py-10 sm:px-6 sm:py-12 lg:px-10 animate-page-enter">
          {children}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
