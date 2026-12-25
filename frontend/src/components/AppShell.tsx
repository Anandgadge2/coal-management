'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Globe,
  HelpCircle,
  Menu,
  X,
  LogOut,
  Layers,
  Loader2,
} from 'lucide-react';
import type { ActorSession } from '@/server/auth';
import { getNavigation } from './navigation';
import { LOCALES, DEFAULT_LOCALE, isSupportedLocale, t, type Locale } from '@/i18n';
import { SpotlightTour } from './SpotlightTour';

export function AppShell({
  actor,
  title,
  subtitle,
  action,
  children,
}: {
  actor: ActorSession;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [pinned, setPinned] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [tourTrigger, setTourTrigger] = useState(0);
  const [now, setNow] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const [busy, startRefresh] = React.useTransition();
  const navRef = useRef<HTMLElement>(null);

  // Clear pending nav indicator once pathname updates
  useEffect(() => {
    setSearch('');
    setNavigatingTo(null);
  }, [pathname]);

  useEffect(() => {
    try {
      const savedRail = localStorage.getItem('coalflow-rail');
      if (savedRail === 'compact') setPinned(false);
      else setPinned(true);
      const savedLocale = localStorage.getItem('coalflow-locale');
      if (isSupportedLocale(savedLocale)) setLocale(savedLocale);
    } catch {}
  }, []);

  useEffect(() => {
    const update = () =>
      setNow(
        new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date()),
      );
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, []);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  function togglePin() {
    const next = !pinned;
    setPinned(next);
    setHovered(false);
    try {
      localStorage.setItem('coalflow-rail', next ? 'open' : 'compact');
    } catch {}
  }

  function handleLocaleChange(next: Locale) {
    setLocale(next);
    try {
      localStorage.setItem('coalflow-locale', next);
    } catch {}
    fetch('/api/v1/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ surface: 'web', locale: next }),
    }).catch(() => {});
  }

  const roleHome = actor.membership.homePath || '/supply';
  const { visibleNav, matches, current } = getNavigation(actor.membership, pathname, search, locale);
  const pageTitle = current?.href === pathname ? t(current.labelKey, locale) : title;

  useEffect(() => {
    if (search) return;
    const selected = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    selected?.scrollIntoView({ block: 'nearest' });
  }, [pathname, search, pinned]);

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST' });
      try {
        sessionStorage.removeItem('coalflow-tour-active');
      } catch {}
      router.push('/login');
    } catch {
      setSigningOut(false);
    }
  }

  const expanded = pinned || hovered;
  const initials = actor.displayName
    .split(' ')
    .map((x) => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const showLabels = isMobileDrawer || expanded;
    const items = showLabels ? matches : visibleNav;
    return (
      <div className="flex h-full flex-col">
        {/* Brand Header (links to role home, NOT marketing page) */}
        <div
          className={`flex items-center ${showLabels ? 'justify-between px-1' : 'justify-center'} pb-4`}
        >
          <Link
            href={roleHome}
            onClick={() => isMobileDrawer && setDrawerOpen(false)}
            className="flex items-center gap-2.5 min-w-0"
            aria-label="CoalFlow workspace"
          >
            <span className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--accent)] text-white shadow-xs">
              <Layers size={18} />
            </span>
            {showLabels && (
              <span className="truncate text-[18px] font-bold tracking-tight text-slate-900">
                CoalFlow
              </span>
            )}
          </Link>
          {isMobileDrawer && (
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setDrawerOpen(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {showLabels && (
          <label className="mb-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-500 focus-within:border-[var(--accent)]">
            <Search size={16} />
            <input
              type="search"
              aria-label={t('nav.search', locale)}
              placeholder={t('nav.search', locale)}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none"
            />
          </label>
        )}
        <nav
          ref={isMobileDrawer ? undefined : navRef}
          aria-label="Workspace navigation"
          data-tour="sidebar.nav"
          className="flex-1 overflow-y-auto space-y-1 pr-0.5"
        >
          {!items.length && <p role="status" className="p-3 text-sm text-slate-500">{t('nav.empty', locale)}</p>}
          {items.map(({ href, icon: Icon, labelKey, group }, index) => {
            const text = t(labelKey, locale);
            const active = current?.href === href;
            return (
              <React.Fragment key={href}>
                {showLabels && group !== items[index - 1]?.group && (
                  <p className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {t(group, locale)}
                  </p>
                )}
                <Link
                  href={href}
                  prefetch={true}
                  title={!showLabels ? text : undefined}
                  aria-label={text}
                  onMouseEnter={() => router.prefetch(href)}
                  onFocus={() => router.prefetch(href)}
                  onClick={() => {
                    if (href !== pathname) setNavigatingTo(href);
                    if (isMobileDrawer) setDrawerOpen(false);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-10 py-2 items-center rounded-xl text-[13px] font-semibold transition-colors ${
                    showLabels ? 'gap-2.5 px-3' : 'justify-center px-0'
                  } ${
                    active
                      ? 'bg-[var(--tint)] text-[var(--accent-hover)] ring-1 ring-[#a7f3d0]'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  {showLabels && <span className="leading-snug break-words">{text}</span>}
                </Link>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Pinned Footer Profile & Sign Out */}
        <div className="mt-3 shrink-0 border-t border-slate-200 pt-3.5 space-y-2.5">
          <div className={`flex items-center ${showLabels ? 'gap-2.5 px-1' : 'justify-center'}`}>
            <span className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--tint)] text-[12px] font-bold text-[var(--accent-hover)] ring-1 ring-[#a7f3d0]">
              {initials}
            </span>
            {showLabels && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-slate-900">
                  {actor.displayName}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {actor.membership.roleName}
                </p>
              </div>
            )}
          </div>

          {showLabels ? (
            <button
              type="button"
              disabled={signingOut}
              onClick={handleLogout}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {signingOut ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />}
              <span>{signingOut ? 'Signing out…' : t('action.signOut', locale)}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={signingOut}
              onClick={handleLogout}
              title={signingOut ? 'Signing out…' : t('action.signOut', locale)}
              aria-label={t('action.signOut', locale)}
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 disabled:opacity-65"
            >
              {signingOut ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {/* Desktop Sticky Sidebar (smooth cubic-bezier expand/collapse) */}
      <aside
        onMouseEnter={() => !pinned && setHovered(true)}
        onMouseLeave={() => !pinned && setHovered(false)}
        className={`relative z-40 hidden lg:flex sticky top-0 h-screen shrink-0 flex-col border-r border-slate-200 bg-white py-5 transition-[width,padding,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] no-print ${
          expanded ? 'w-[268px] px-4' : 'w-[76px] px-2.5'
        }`}
      >
        <button
          type="button"
          onClick={togglePin}
          aria-pressed={pinned}
          aria-label={pinned ? 'Collapse sidebar' : 'Expand sidebar'}
          title={pinned ? 'Collapse sidebar' : 'Expand sidebar'}
          className="absolute -right-3.5 top-7 z-40 hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-slate-900"
        >
          {pinned ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
        </button>
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile & Tablet Slide-over Drawer (smooth slide transition) */}
      <div
        inert={!drawerOpen}
        aria-hidden={!drawerOpen}
        className={`fixed inset-0 z-50 lg:hidden no-print transition-opacity duration-250 ease-out ${
          drawerOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        role="dialog"
        aria-modal={drawerOpen || undefined}
      >
        <div
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white px-4 py-5 shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebarBody(true)}
        </aside>
      </div>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Instant slim top progress bar while navigating between routes */}
        {navigatingTo && (
          <div
            aria-hidden="true"
            className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-[var(--accent)]/20 overflow-hidden"
          >
            <div className="h-full w-1/3 bg-[var(--accent)] animate-pulse" />
          </div>
        )}
        {/* Sticky Translucent Top Header */}
        <header className="sticky top-0 z-30 flex min-h-[60px] flex-wrap items-center gap-2 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8 no-print">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 lg:hidden"
          >
            <Menu size={18} />
          </button>

          <Link
            href={roleHome}
            className="hidden sm:inline text-xs font-semibold text-slate-500 hover:text-[var(--accent)]"
          >
            CoalFlow
          </Link>
          <ChevronRight size={14} className="hidden sm:inline text-slate-400" />
          <strong className="min-w-0 truncate text-[15px] font-bold tracking-tight text-slate-900">
            {pageTitle}
          </strong>

          <span className="hidden md:inline-flex items-center rounded-full border border-[#a7f3d0] bg-[var(--tint)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--accent-hover)]">
            {actor.membership.roleName}
          </span>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 tabular-nums">
              <Clock3 size={14} />
              {now} IST
            </span>

            <label
              data-tour="topbar.locale"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs"
            >
              <Globe size={14} className="text-slate-500" />
              <span className="sr-only">{t('language.label', locale)}</span>
              <select
                aria-label={t('language.label', locale)}
                value={locale}
                onChange={(e) => {
                  const next = e.target.value;
                  if (isSupportedLocale(next)) handleLocaleChange(next);
                }}
                className="bg-transparent outline-none cursor-pointer"
              >
                {LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.nativeLabel}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              data-tour="topbar.help"
              title={t('action.replayTour', locale)}
              aria-label={t('action.guidedTour', locale)}
              onClick={() => setTourTrigger((c) => c + 1)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100"
            >
              <HelpCircle size={16} />
            </button>

            <button
              type="button"
              data-tour="topbar.refresh"
              title={t('action.refresh', locale)}
              aria-label={t('action.refresh', locale)}
              disabled={busy}
              onClick={() => startRefresh(() => router.refresh())}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <RefreshCw size={16} className={busy ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        {/* Full-width Responsive Main Container (balanced gutters, zero wasted side margins) */}
        <main
          className="w-full flex-1 space-y-4 sm:space-y-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8 animate-page-enter"
        >
          <div
            data-tour="page.header"
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <h1 className="truncate text-lg sm:text-2xl font-bold tracking-tight text-slate-950">
                {pageTitle}
              </h1>
              {subtitle && (
                <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>
              )}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
          {children}
        </main>

        <SpotlightTour locale={locale} externalTrigger={tourTrigger} />
      </div>
    </div>
  );
}
