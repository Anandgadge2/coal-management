'use client';

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import {
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Globe,
  HelpCircle,
  BookOpen,
  Settings,
  User,
  Menu,
  X,
  LogOut,
  Layers,
  Loader2,
} from 'lucide-react';
import type { ActorSession } from '@/server/auth';
import { getNavigation } from './navigation';
import { LOCALES, DEFAULT_LOCALE, isSupportedLocale, t, type Locale } from '@/i18n';
import { ThemeToggle } from './ThemeToggle';
import { NotificationBell } from './NotificationBell';
import { usePortalSession } from './PortalSessionProvider';

const SpotlightTour = dynamic(
  () => import('./SpotlightTour').then((m) => m.SpotlightTour),
  { ssr: false },
);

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
  const {
    pendingHref,
    railPinned: pinned,
    setActor,
    setPendingHref,
    setRailPinned,
    clearActor,
  } = usePortalSession();
  const [search, setSearch] = useState('');
  const [hovered, setHovered] = useState(false);
  const [railReady, setRailReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [tourTrigger, setTourTrigger] = useState(0);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [busy, startRefresh] = React.useTransition();
  const navRef = useRef<HTMLElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Register live actor in persistent portal session so loading boundaries keep the sidebar mounted
  useEffect(() => {
    if (!isSkeleton && actor?.userId) {
      setActor(actor);
    }
  }, [actor, isSkeleton, setActor]);

  // Clear pending nav indicator once pathname updates
  useEffect(() => {
    setSearch('');
    setProfileMenuOpen(false);
    if (!isSkeleton) setPendingHref(null);
  }, [pathname, isSkeleton, setPendingHref]);

  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem('coalflow-locale');
      if (isSupportedLocale(savedLocale)) setLocale(savedLocale);
    } catch {}
    // Enable width transitions only after initial mount so route changes never flicker
    const raf = requestAnimationFrame(() => setRailReady(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Close profile dropdown on outside click or Escape
  useEffect(() => {
    if (!profileMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [profileMenuOpen]);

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
    setRailPinned(next);
    setHovered(false);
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
  const { visibleNav, matches, current } = React.useMemo(
    () => getNavigation(actor.membership, activePath, search, locale),
    [actor.membership, activePath, search, locale],
  );
  const pageTitle = isSkeleton
    ? current
      ? t(current.labelKey, locale)
      : title
    : current?.href === pathname
      ? t(current.labelKey, locale)
      : title;

  // Idle-prefetch ALL visible sidebar routes without blocking first paint
  useEffect(() => {
    if (isSkeleton) return;
    const hrefs = visibleNav.map((item) => item.href).filter((h) => h !== pathname);
    const run = () => {
      for (const href of hrefs) {
        try {
          router.prefetch(href);
        } catch {}
      }
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(run, { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(run, 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actor.membership.role, pathname, isSkeleton]);

  // Restore sidebar scroll position immediately before paint so clicking a tab
  // never resets or visibly scrolls the sidebar back to the top.
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || search) return;
    try {
      const saved = sessionStorage.getItem('coalflow-sidebar-scroll');
      if (saved !== null) {
        const prevBehavior = nav.style.scrollBehavior;
        nav.style.scrollBehavior = 'auto';
        nav.scrollTop = Number(saved) || 0;
        nav.style.scrollBehavior = prevBehavior;
      }
    } catch {}
  }, [pathname, search]);

  function handleNavScroll(e: React.UIEvent<HTMLElement>) {
    try {
      sessionStorage.setItem('coalflow-sidebar-scroll', String(e.currentTarget.scrollTop));
    } catch {}
  }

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
          onScroll={isMobileDrawer ? undefined : handleNavScroll}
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
                    if (!pinned) setHovered(false);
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
        className={`app-sidebar relative z-[65] hidden lg:flex sticky top-0 h-screen shrink-0 flex-col border-r border-white/10 bg-[#0a0a0a] py-5 px-3 will-change-[width] no-print ${
          railReady ? 'transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]' : ''
        } ${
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
        className={`fixed inset-0 z-[70] lg:hidden no-print transition-opacity duration-250 ease-out ${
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
        <header className="sticky top-0 z-[60] flex min-h-[60px] flex-wrap items-center gap-2 border-b border-white/10 bg-[#080808]/95 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8 no-print">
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
            <button
              type="button"
              data-tour="topbar.refresh"
              title={t('action.refresh', locale)}
              aria-label={t('action.refresh', locale)}
              disabled={busy}
              onClick={() => startRefresh(() => router.refresh())}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-white/15 bg-[#121212] text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={16} className={busy ? 'animate-spin' : ''} />
            </button>

            <NotificationBell disabled={isSkeleton} />

            <ThemeToggle variant="icon" />

            {/* Profile Name & Dropdown Tray */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                aria-label="Open profile menu"
                className="inline-flex h-9 items-center gap-2 border border-white/15 bg-[#121212] pl-1.5 pr-2.5 text-xs font-semibold text-white transition hover:border-[#f59723] cursor-pointer"
              >
                <span className="inline-grid h-6 w-6 shrink-0 place-items-center bg-[#f59723]/15 border border-[#f59723]/40 text-[10px] font-bold text-[#f59723]">
                  {initials}
                </span>
                <span className="hidden sm:inline max-w-[150px] truncate">
                  {actor.displayName}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-neutral-400 transition-transform duration-200 ${
                    profileMenuOpen ? 'rotate-180 text-[#f59723]' : ''
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <>
                  {/* Mobile backdrop for clean focused menu */}
                  <div
                    className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[1px] sm:hidden"
                    onClick={() => setProfileMenuOpen(false)}
                    aria-hidden="true"
                  />

                  <div
                    role="menu"
                    aria-label="Profile menu"
                    className="fixed left-3 right-3 top-[68px] z-50 overflow-hidden border border-white/15 bg-[#111111] shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[300px]"
                  >
                    {/* User Identity Header */}
                    <div className="flex items-start justify-between gap-2 border-b border-white/10 bg-[#0a0a0a] px-4 py-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">
                          {actor.displayName}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-neutral-400">
                          {actor.email}
                        </p>
                        <span className="mt-2 inline-flex items-center border border-[#f59723]/35 bg-[#f59723]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f59723]">
                          {actor.membership.roleName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setProfileMenuOpen(false)}
                        aria-label="Close profile menu"
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-white/15 bg-[#141414] text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] sm:hidden cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    {/* Primary Menu Links */}
                    <div className="py-1.5">
                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-xs font-medium text-neutral-200 transition hover:bg-white/[0.06] hover:text-white"
                      >
                        <User size={15} className="shrink-0 text-neutral-400" />
                        <span>Profile</span>
                      </Link>

                      <Link
                        href="/settings"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-xs font-medium text-neutral-200 transition hover:bg-white/[0.06] hover:text-white"
                      >
                        <Settings size={15} className="shrink-0 text-neutral-400" />
                        <span>Settings</span>
                      </Link>

                      <Link
                        href="/guide"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-xs font-medium text-neutral-200 transition hover:bg-white/[0.06] hover:text-white"
                      >
                        <BookOpen size={15} className="shrink-0 text-neutral-400" />
                        <span>Guide instructions</span>
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        data-tour="topbar.help"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setTourTrigger((c) => c + 1);
                        }}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-medium text-neutral-200 transition hover:bg-white/[0.06] hover:text-white cursor-pointer"
                      >
                        <HelpCircle size={15} className="shrink-0 text-neutral-400" />
                        <span>{t('action.replayTour', locale)}</span>
                      </button>
                    </div>

                    {/* Language Switcher */}
                    <div className="border-t border-white/10 px-4 py-3">
                      <label
                        data-tour="topbar.locale"
                        className="flex items-center justify-between gap-3 text-xs text-neutral-400"
                      >
                        <span className="inline-flex items-center gap-2.5 font-medium">
                          <Globe size={15} className="shrink-0 text-[#f59723]" />
                          {t('language.label', locale)}
                        </span>
                        <select
                          aria-label={t('language.label', locale)}
                          value={locale}
                          onChange={(e) => {
                            const next = e.target.value;
                            if (isSupportedLocale(next)) handleLocaleChange(next);
                          }}
                          className="border border-white/15 bg-[#141414] px-2.5 py-1.5 text-xs font-semibold text-white outline-none focus:border-[#f59723] cursor-pointer"
                        >
                          {LOCALES.map((loc) => (
                            <option key={loc.code} value={loc.code} className="bg-[#111111] text-white">
                              {loc.nativeLabel}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Sign Out */}
                    <div className="border-t border-white/10 p-2">
                      <button
                        type="button"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void handleLogout();
                        }}
                        className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs font-bold uppercase tracking-wider text-rose-500 transition hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-50 cursor-pointer"
                      >
                        {signingOut ? (
                          <Loader2 size={15} className="shrink-0 animate-spin" />
                        ) : (
                          <LogOut size={15} className="shrink-0" />
                        )}
                        <span>{signingOut ? 'Signing out…' : t('action.signOut', locale)}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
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
