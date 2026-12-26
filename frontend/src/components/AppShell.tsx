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
import { ThemeToggle } from './ThemeToggle';
import { usePortalSession } from './PortalSessionProvider';

export function AppShell({
  actor,
  title,
  subtitle,
  action,
  isSkeleton = false,
  children,
}: {
  actor: ActorSession;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  isSkeleton?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { pendingHref, setActor, setPendingHref, clearActor } = usePortalSession();
  const [search, setSearch] = useState('');
  const [pinned, setPinned] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [tourTrigger, setTourTrigger] = useState(0);
  const [now, setNow] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [busy, startRefresh] = React.useTransition();
  const navRef = useRef<HTMLElement>(null);

  // Register live actor in persistent portal session so loading boundaries keep the sidebar mounted
  useEffect(() => {
    if (!isSkeleton && actor?.userId) {
      setActor(actor);
    }
  }, [actor, isSkeleton, setActor]);

  // Clear pending nav indicator once pathname updates
  useEffect(() => {
    setSearch('');
    if (!isSkeleton) setPendingHref(null);
  }, [pathname, isSkeleton, setPendingHref]);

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
  const activePath = pendingHref || pathname;
  const { visibleNav, matches, current } = getNavigation(actor.membership, activePath, search, locale);
  const pageTitle = isSkeleton
    ? current
      ? t(current.labelKey, locale)
      : title
    : current?.href === pathname
      ? t(current.labelKey, locale)
      : title;

  // Idle-prefetch ALL visible sidebar routes so every single link opens like a native SPA
  useEffect(() => {
    if (isSkeleton) return;
    const hrefs = visibleNav.map((item) => item.href).filter((h) => h !== pathname);
    const timer = window.setTimeout(() => {
      for (const href of hrefs) {
        try {
          router.prefetch(href);
        } catch {}
      }
    }, 200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actor.membership.role, pathname, isSkeleton]);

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
      clearActor();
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
    const labelCls = `overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
      showLabels
        ? 'max-w-[190px] opacity-100 translate-x-0'
        : 'max-w-0 opacity-0 -translate-x-2 pointer-events-none'
    }`;

    return (
      <div className="flex h-full flex-col overflow-x-hidden">
        {/* Brand Header (links to role home, NOT marketing page) */}
        <div className="flex items-center justify-between px-[6px] pb-4">
          <Link
            href={roleHome}
            onClick={() => isMobileDrawer && setDrawerOpen(false)}
            className="flex items-center gap-2.5 min-w-0"
            aria-label="CoalFlow workspace"
          >
            <span className="inline-grid h-9 w-9 shrink-0 place-items-center bg-[#f59723] text-black">
              <Layers size={18} />
            </span>
            <span className={`flex flex-col leading-none ${labelCls}`}>
              <span className="text-[16px] font-bold uppercase tracking-[0.06em] text-white">
                CoalFlow
              </span>
              <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#f59723]">
                Mining Ledger
              </span>
            </span>
          </Link>
          {isMobileDrawer && (
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setDrawerOpen(false)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-white/15 bg-[#141414] text-neutral-300 hover:border-[#f59723] hover:text-[#f59723]"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Smoothly Collapsible Search Input */}
        <div
          className={`overflow-hidden transition-[max-height,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            showLabels ? 'max-h-12 opacity-100 mb-3' : 'max-h-0 opacity-0 mb-0 pointer-events-none'
          }`}
        >
          <label className="flex items-center gap-2 border border-white/15 bg-[#121212] px-3 text-neutral-400 focus-within:border-[#f59723]">
            <Search size={15} className="text-[#f59723] shrink-0" />
            <input
              type="search"
              tabIndex={showLabels ? 0 : -1}
              aria-label={t('nav.search', locale)}
              placeholder={t('nav.search', locale)}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-9 min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-neutral-500 outline-none"
            />
          </label>
        </div>

        <nav
          ref={isMobileDrawer ? undefined : navRef}
          aria-label="Workspace navigation"
          data-tour="sidebar.nav"
          className="flex-1 overflow-y-auto overflow-x-hidden space-y-1 pr-0.5"
        >
          {!items.length && (
            <p role="status" className="p-3 text-sm text-neutral-500 whitespace-nowrap">
              {t('nav.empty', locale)}
            </p>
          )}
          {items.map(({ href, icon: Icon, labelKey, group }, index) => {
            const text = t(labelKey, locale);
            const active = current?.href === href;
            const showGroup = group !== items[index - 1]?.group;
            return (
              <React.Fragment key={href}>
                {showGroup && (
                  <div
                    className={`overflow-hidden transition-[max-height,opacity,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      showLabels ? 'max-h-8 opacity-100 pt-4 pb-1' : 'max-h-0 opacity-0 pt-0 pb-0'
                    }`}
                  >
                    <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f59723] whitespace-nowrap">
                      {t(group, locale)}
                    </p>
                  </div>
                )}
                <Link
                  href={href}
                  prefetch={true}
                  title={!showLabels ? text : undefined}
                  aria-label={text}
                  onMouseEnter={() => router.prefetch(href)}
                  onFocus={() => router.prefetch(href)}
                  onClick={() => {
                    if (href !== pathname) setPendingHref(href);
                    if (isMobileDrawer) setDrawerOpen(false);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-10 py-2 items-center gap-3 px-[14px] text-[13px] font-medium transition-colors duration-200 ${
                    active
                      ? 'bg-[#f59723]/15 text-[#f59723] border-l-2 border-[#f59723] font-semibold'
                      : 'border-l-2 border-transparent text-neutral-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-[17px] w-[17px] shrink-0 transition-colors duration-200 ${
                      active ? 'text-[#f59723]' : 'text-neutral-400'
                    }`}
                  />
                  <span className={`leading-snug ${labelCls}`}>{text}</span>
                </Link>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Pinned Footer Profile & Sign Out */}
        <div className="mt-3 shrink-0 border-t border-white/10 pt-3.5 space-y-2.5 overflow-hidden">
          <div className="flex items-center gap-2.5 px-[6px]">
            <span className="inline-grid h-9 w-9 shrink-0 place-items-center bg-[#f59723]/15 border border-[#f59723]/40 text-[12px] font-bold text-[#f59723]">
              {initials}
            </span>
            <div className={`min-w-0 flex-1 ${labelCls}`}>
              <p className="truncate text-[13px] font-semibold text-white">
                {actor.displayName}
              </p>
              <p className="truncate text-[11px] text-neutral-400">
                {actor.membership.roleName}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={handleLogout}
            title={!showLabels ? (signingOut ? 'Signing out…' : t('action.signOut', locale)) : undefined}
            aria-label={t('action.signOut', locale)}
            className="signout-btn inline-flex h-9 w-full items-center justify-center gap-2 border px-2.5 text-xs font-bold uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-65 overflow-hidden cursor-pointer"
          >
            {signingOut ? (
              <Loader2 size={15} className="shrink-0 animate-spin" />
            ) : (
              <LogOut size={15} className="shrink-0" />
            )}
            <span className={labelCls}>
              {signingOut ? 'Signing out…' : t('action.signOut', locale)}
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="obsidian-app flex min-h-screen obsidian-texture text-neutral-100">
      {/* Desktop Sticky Sidebar with silky 60fps cubic-bezier width + label motion */}
      <aside
        onMouseEnter={() => !pinned && setHovered(true)}
        onMouseLeave={() => !pinned && setHovered(false)}
        className={`relative z-40 hidden lg:flex sticky top-0 h-screen shrink-0 flex-col border-r border-white/10 bg-[#0a0a0a] py-5 px-3 will-change-[width] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] no-print ${
          expanded ? 'w-[268px]' : 'w-[72px]'
        }`}
      >
        <button
          type="button"
          onClick={togglePin}
          aria-pressed={pinned}
          aria-label={pinned ? 'Collapse sidebar' : 'Expand sidebar'}
          title={pinned ? 'Collapse sidebar' : 'Expand sidebar'}
          className="absolute -right-3.5 top-7 z-40 hidden lg:inline-flex h-7 w-7 items-center justify-center border border-white/20 bg-[#141414] text-neutral-300 transition-colors hover:border-[#f59723] hover:text-[#f59723]"
        >
          <ChevronLeft
            size={14}
            className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              pinned ? 'rotate-0' : 'rotate-180'
            }`}
          />
        </button>
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile & Tablet Slide-over Drawer */}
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
          className="fixed inset-0 bg-black/75 backdrop-blur-xs"
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-white/10 bg-[#0a0a0a] px-4 py-5 shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebarBody(true)}
        </aside>
      </div>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Instant slim top progress bar while navigating between routes */}
        {(pendingHref || isSkeleton) && (
          <div
            aria-hidden="true"
            className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-[#f59723]/25 overflow-hidden"
          >
            <div className="h-full w-2/5 bg-[#f59723] animate-pulse" />
          </div>
        )}
        {/* Sticky Translucent Obsidian Top Header */}
        <header className="sticky top-0 z-30 flex min-h-[60px] flex-wrap items-center gap-2 border-b border-white/10 bg-[#080808]/95 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8 no-print">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-white/15 bg-[#141414] text-neutral-200 hover:border-[#f59723] hover:text-[#f59723] lg:hidden"
          >
            <Menu size={18} />
          </button>

          <Link
            href={roleHome}
            className="hidden sm:inline text-xs font-semibold uppercase tracking-wider text-neutral-400 hover:text-[#f59723]"
          >
            CoalFlow
          </Link>
          <ChevronRight size={14} className="hidden sm:inline text-neutral-600" />
          <strong className="min-w-0 truncate text-[14px] font-bold uppercase tracking-wide text-white">
            {pageTitle}
          </strong>

          <span className="hidden md:inline-flex items-center border border-[#f59723]/40 bg-[#f59723]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f59723]">
            {actor.membership.roleName}
          </span>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono text-neutral-400 tabular-nums">
              <Clock3 size={14} className="text-[#f59723]" />
              {now} IST
            </span>

            <label
              data-tour="topbar.locale"
              className="inline-flex h-9 items-center gap-1.5 border border-white/15 bg-[#121212] px-2.5 text-xs font-semibold text-neutral-200"
            >
              <Globe size={14} className="text-[#f59723]" />
              <span className="sr-only">{t('language.label', locale)}</span>
              <select
                aria-label={t('language.label', locale)}
                value={locale}
                onChange={(e) => {
                  const next = e.target.value;
                  if (isSupportedLocale(next)) handleLocaleChange(next);
                }}
                className="bg-transparent text-white outline-none cursor-pointer"
              >
                {LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code} className="bg-[#111111] text-white">
                    {loc.nativeLabel}
                  </option>
                ))}
              </select>
            </label>

            <ThemeToggle variant="icon" />

            <button
              type="button"
              data-tour="topbar.help"
              title={t('action.replayTour', locale)}
              aria-label={t('action.guidedTour', locale)}
              onClick={() => setTourTrigger((c) => c + 1)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-white/15 bg-[#121212] text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723]"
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
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-white/15 bg-[#121212] text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] disabled:opacity-50"
            >
              <RefreshCw size={16} className={busy ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        {/* Full-width Responsive Main Container */}
        <main
          className="w-full flex-1 space-y-4 sm:space-y-5 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 animate-page-enter"
        >
          <div
            data-tour="page.header"
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-4"
          >
            <div className="min-w-0">
              <h1 className="truncate text-xl sm:text-2xl font-bold uppercase tracking-tight text-white">
                {pageTitle}
              </h1>
              {subtitle && (
                <p className="mt-1 text-sm text-neutral-400">{subtitle}</p>
              )}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
          {children}
        </main>

        {!isSkeleton && <SpotlightTour locale={locale} externalTrigger={tourTrigger} />}
      </div>
    </div>
  );
}
