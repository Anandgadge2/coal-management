'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  Layers,
  Menu,
  X,
  Workflow,
  LayoutGrid,
  ShieldCheck,
  BookOpen,
  Activity,
  ChevronDown,
  Sparkles,
  FileText,
  Lock,
  LifeBuoy,
} from 'lucide-react';

export interface PublicHeaderProps {
  actorName?: string | null;
  actorRole?: string | null;
  destination?: string;
}

const PRIMARY_NAV = [
  { href: '/workflow', label: 'Workflow', icon: Workflow },
  { href: '/capabilities', label: 'Capabilities', icon: LayoutGrid },
  { href: '/security', label: 'Security', icon: ShieldCheck },
  { href: '/guide', label: 'Field guide', icon: BookOpen },
  { href: '/status', label: 'Status', icon: Activity, liveDot: true },
] as const;

const MORE_NAV = [
  {
    href: '/updates',
    label: 'Release notes',
    desc: 'Changelog & v3.0 milestones',
    icon: Sparkles,
  },
  {
    href: '/privacy',
    label: 'Privacy & DPDP',
    desc: 'DPDP Act 2023 compliance & rights',
    icon: Lock,
  },
  {
    href: '/terms',
    label: 'Terms of service',
    desc: 'Pilot rules & ledger governance',
    icon: FileText,
  },
  {
    href: '/support',
    label: 'Support & desk',
    desc: '24×7 gate, ops & DPO contact',
    icon: LifeBuoy,
  },
] as const;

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
    const onScroll = () => setScrolled(window.scrollY > 8);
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

  const isMoreActive = MORE_NAV.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-white/95 backdrop-blur-lg transition-all duration-200 ${
        scrolled
          ? 'border-slate-200/90 shadow-[0_6px_24px_-16px_rgba(15,23,42,0.22)]'
          : 'border-slate-200/70'
      }`}
    >
      <div className="flex h-[68px] w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        {/* Brand Lockup */}
        <Link
          href="/"
          prefetch={true}
          className="group inline-flex items-center gap-2.5 shrink-0"
        >
          <span className="inline-grid h-9 w-9 place-items-center rounded-xl bg-emerald-700 text-white shadow-xs ring-1 ring-emerald-800/15 transition group-hover:bg-emerald-800">
            <Layers size={18} />
          </span>
          <span className="flex flex-col leading-none">
            <span className="flex items-center gap-1.5">
              <span className="text-[17px] font-bold tracking-tight text-slate-950">
                CoalFlow
              </span>
              <span className="hidden sm:inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide text-emerald-800">
                v3.0
              </span>
            </span>
            <span className="mt-0.5 text-[10px] font-medium tracking-wide text-slate-500">
              Coal Logistics Ledger
            </span>
          </span>
        </Link>

        {/* Centered Pill Navigation Bar */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 rounded-2xl border border-slate-200/80 bg-slate-100/75 p-1"
        >
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const showDot = 'liveDot' in item && item.liveDot;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-emerald-800 shadow-xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-950'
                }`}
              >
                <Icon
                  size={13}
                  className={active ? 'text-emerald-700' : 'text-slate-400'}
                />
                <span>{item.label}</span>
                {showDot ? (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"
                  />
                ) : null}
              </Link>
            );
          })}

          {/* Dropdown Menu */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              onClick={() => setMoreOpen((v) => !v)}
              className={`inline-flex h-8 items-center gap-1 rounded-xl px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                moreOpen || isMoreActive
                  ? 'bg-white text-emerald-800 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:bg-white/60 hover:text-slate-950'
              }`}
            >
              <span>Resources</span>
              <ChevronDown
                size={13}
                className={`transition-transform duration-150 ${
                  moreOpen ? 'rotate-180 text-emerald-700' : 'text-slate-400'
                }`}
              />
            </button>

            {moreOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+10px)] w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10"
              >
                <p className="px-3 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Docs &amp; Governance
                </p>
                {MORE_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={true}
                      role="menuitem"
                      onClick={() => setMoreOpen(false)}
                      className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition ${
                        active
                          ? 'bg-emerald-50 text-emerald-900'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                          active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-slate-950">
                          {item.label}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {item.desc}
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        </nav>

        {/* Right Actions */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          {actorName ? (
            <Link
              href={destination}
              prefetch={true}
              className="group inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
            >
              <span>Open {actorRole || 'workspace'}</span>
              <ArrowRight
                size={14}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          ) : (
            <>
              <Link
                href="/support"
                prefetch={true}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                <LifeBuoy size={14} className="text-slate-500" />
                Support
              </Link>
              <Link
                href="/login"
                prefetch={true}
                className="group inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
              >
                <span>Sign in</span>
                <ArrowRight
                  size={14}
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 lg:hidden"
        >
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 space-y-4 lg:hidden shadow-lg">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Platform
            </p>
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                    active
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon
                    size={16}
                    className={active ? 'text-emerald-700' : 'text-slate-400'}
                  />
                  <span>{item.label}</span>
                  {'liveDot' in item && item.liveDot ? (
                    <span className="ml-auto h-2 w-2 rounded-full bg-emerald-500" />
                  ) : null}
                </Link>
              );
            })}
          </div>

          <div className="space-y-1 border-t border-slate-100 pt-3">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Resources
            </p>
            {MORE_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold ${
                    active
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon
                    size={15}
                    className={active ? 'text-emerald-700' : 'text-slate-400'}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <Link
            href={destination}
            prefetch={true}
            onClick={() => setMenuOpen(false)}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white shadow-xs"
          >
            {actorName ? `Open ${actorRole || 'workspace'}` : 'Sign in to portal'}
            <ArrowRight size={15} />
          </Link>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  const year = 2026;

  return (
    <footer className="border-t border-slate-800 bg-slate-900 text-slate-300">
      <div className="w-full px-4 py-12 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand column */}
          <div className="space-y-3">
            <Link href="/" prefetch={true} className="inline-flex items-center gap-2.5">
              <span className="inline-grid h-9 w-9 place-items-center rounded-xl bg-emerald-600 text-white">
                <Layers size={18} />
              </span>
              <span className="text-lg font-bold tracking-tight text-white">CoalFlow</span>
            </Link>
            <p className="text-xs leading-relaxed text-slate-400 max-w-xs">
              Enterprise coal allocation, daily integer-kg quota ledger, dual-mode QR gate
              verification, manual weighbridge settlement, and private driver grievance routing.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Operational · IST
              </span>
              <span className="text-[11px] font-mono text-slate-400">PostgreSQL Ledger</span>
            </div>
          </div>

          {/* Platform links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Platform</h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/" prefetch={true} className="transition hover:text-emerald-400">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/workflow" prefetch={true} className="transition hover:text-emerald-400">
                  Operations workflow
                </Link>
              </li>
              <li>
                <Link href="/capabilities" prefetch={true} className="transition hover:text-emerald-400">
                  Platform capabilities
                </Link>
              </li>
              <li>
                <Link href="/guide" prefetch={true} className="transition hover:text-emerald-400">
                  Field guide
                </Link>
              </li>
              <li>
                <Link href="/updates" prefetch={true} className="transition hover:text-emerald-400">
                  Release notes
                </Link>
              </li>
            </ul>
          </div>

          {/* Role Portals */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Role Portals
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/login" prefetch={true} className="transition hover:text-emerald-400">
                  Portal sign in
                </Link>
              </li>
              <li>
                <Link href="/supply" prefetch={true} className="transition hover:text-emerald-400">
                  Supply &amp; FCFS queue
                </Link>
              </li>
              <li>
                <Link href="/offers" prefetch={true} className="transition hover:text-emerald-400">
                  Buyer offers &amp; requests
                </Link>
              </li>
              <li>
                <Link href="/analytics" prefetch={true} className="transition hover:text-emerald-400">
                  Analytics &amp; insights
                </Link>
              </li>
              <li>
                <Link href="/reports" prefetch={true} className="transition hover:text-emerald-400">
                  Reports &amp; reconciliation
                </Link>
              </li>
            </ul>
          </div>

          {/* Compliance & Support */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Compliance &amp; Support
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/security" prefetch={true} className="transition hover:text-emerald-400">
                  Security &amp; VAPT controls
                </Link>
              </li>
              <li>
                <Link href="/privacy" prefetch={true} className="transition hover:text-emerald-400">
                  DPDP Act 2023 privacy notice
                </Link>
              </li>
              <li>
                <Link href="/terms" prefetch={true} className="transition hover:text-emerald-400">
                  Terms of service
                </Link>
              </li>
              <li>
                <Link href="/status" prefetch={true} className="transition hover:text-emerald-400">
                  System status &amp; health
                </Link>
              </li>
              <li>
                <Link href="/support" prefetch={true} className="transition hover:text-emerald-400">
                  Support &amp; grievance desk
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800 pt-6 text-[11px] text-slate-400">
          <p>© {year} CoalFlow Operations Platform. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Languages: EN · हिन्दी · ଓଡ଼ିଆ</span>
            <span className="hidden sm:inline text-slate-700">|</span>
            <span className="font-mono text-slate-400">CoalFlow v3.0 · IST</span>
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
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <PublicHeader actorName={actorName} actorRole={actorRole} destination={destination} />
      <main className="flex-1 w-full">
        <section className="border-b border-slate-200 bg-white">
          <div className="w-full px-4 py-10 sm:px-6 sm:py-12 lg:px-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                {eyebrow}
              </p>
              <h1 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-slate-950">
                {title}
              </h1>
              <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-600">
                {subtitle}
              </p>
            </div>
            {action ? <div className="shrink-0 flex flex-wrap gap-2.5">{action}</div> : null}
          </div>
        </section>
        <div className="w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 animate-page-enter">
          {children}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
