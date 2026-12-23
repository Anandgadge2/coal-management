'use client';

import { Brand } from './Brand';
import {
  CalendarDays,
  BookOpen,
  House,
  PanelLeftOpen,
  PanelLeftClose,
  CircleUserRound,
  MapPin,
  RefreshCw,
  ArrowLeftRight,
  ChevronRight,
  Clock3,
  KeyRound,
  Globe,
  HelpCircle,
} from 'lucide-react';
import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Boxes,
  ListOrdered,
  ShoppingBag,
  Truck,
  QrCode,
  ShieldAlert,
  Scale,
  FileBarChart2,
  Settings,
  Menu,
  X,
  LogOut,
  MessageSquareWarning,
  Layers,
} from 'lucide-react';
import type { ActorSession } from '@/server/auth';
import type { Role } from '@/domain/types';
import { LOCALES, DEFAULT_LOCALE, isSupportedLocale, t, type Locale } from '@/i18n';
import { SpotlightTour } from './SpotlightTour';

interface NavItem {
  href: string;
  label: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  roles?: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Home', labelKey: 'nav.home', icon: House },
  {
    href: '/schedule',
    label: 'Lifting calendar',
    labelKey: 'nav.schedule',
    icon: CalendarDays,
    permission: 'schedule.view',
    roles: ['supplier_officer', 'buyer', 'administrator', 'supervisor'],
  },
  {
    href: '/supply',
    label: 'Supply',
    labelKey: 'nav.supply',
    icon: Boxes,
    permission: 'supply.view',
    roles: ['supplier_officer', 'administrator'],
  },
  {
    href: '/queue',
    label: 'Queue',
    labelKey: 'nav.queue',
    icon: ListOrdered,
    permission: 'queue.view',
    roles: ['supplier_officer', 'supervisor', 'administrator'],
  },
  {
    href: '/offers',
    label: 'Offers',
    labelKey: 'nav.offers',
    icon: ShoppingBag,
    permission: 'offers.view',
    roles: ['buyer'],
  },
  {
    href: '/fleet',
    label: 'Fleet',
    labelKey: 'nav.fleet',
    icon: Truck,
    permission: 'fleet.manage',
    roles: ['dispatcher'],
  },
  {
    href: '/driver',
    label: 'My Trip Pass',
    labelKey: 'nav.driver',
    icon: QrCode,
    permission: 'driver.pass',
    roles: ['driver'],
  },
  {
    href: '/incidents/new',
    label: 'Report Incident',
    labelKey: 'nav.incidents',
    icon: ShieldAlert,
    permission: 'incidents.report',
    roles: ['driver'],
  },
  {
    href: '/gate',
    label: 'Gate Check',
    labelKey: 'nav.gate',
    icon: Layers,
    permission: 'gate.admit',
    roles: ['gate_officer', 'supervisor'],
  },
  {
    href: '/weights',
    label: 'Weighbridge',
    labelKey: 'nav.weights',
    icon: Scale,
    permission: 'weights.settle',
    roles: ['weigh_operator', 'supervisor'],
  },
  {
    href: '/cases',
    label: 'Cases',
    labelKey: 'nav.cases',
    icon: MessageSquareWarning,
    permission: 'cases.view',
    roles: ['case_worker', 'driver'],
  },
  {
    href: '/reports',
    label: 'Reports',
    labelKey: 'nav.reports',
    icon: FileBarChart2,
    permission: 'reports.view',
    roles: ['supplier_officer', 'buyer', 'supervisor', 'administrator'],
  },
  {
    href: '/roles',
    label: 'Roles & RBAC',
    labelKey: 'nav.roles',
    icon: KeyRound,
    permission: 'roles.manage',
    roles: ['administrator'],
  },
  {
    href: '/settings',
    label: 'Settings',
    labelKey: 'nav.settings',
    icon: Settings,
    permission: 'settings.view',
    roles: ['administrator', 'supervisor', 'supplier_officer'],
  },
  { href: '/guide', label: 'Field guide', labelKey: 'nav.guide', icon: BookOpen },
  { href: '/profile', label: 'My profile', labelKey: 'nav.profile', icon: CircleUserRound },
];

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
  const [suppressHover, setSuppressHover] = useState(false);
  const [pinned, pin] = useState(false);
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [tourTrigger, setTourTrigger] = useState(0);
  React.useEffect(() => {
    try {
      pin(localStorage.getItem('coalflow-rail') === 'open');
      const savedLocale = localStorage.getItem('coalflow-locale');
      if (isSupportedLocale(savedLocale)) setLocale(savedLocale);
    } catch {}
  }, []);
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
  const drawer = React.useRef<HTMLDialogElement>(null);
  const [now, setNow] = useState('');
  const [busy, refresh] = React.useTransition();
  React.useEffect(() => {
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
    const timer = setInterval(update, 15000);
    return () => clearInterval(timer);
  }, []);

  const actorPerms = actor.membership.permissions ?? [];
  const isAdmin = actor.membership.role === 'administrator';

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (!item.permission && !item.roles?.length) return true;
    if (isAdmin && (item.href === '/roles' || item.href === '/settings' || item.href === '/supply' || item.href === '/queue' || item.href === '/reports' || item.href === '/schedule')) {
      return true;
    }
    if (item.permission && actorPerms.length > 0) {
      return actorPerms.includes(item.permission);
    }
    return !item.roles?.length || item.roles.includes(actor.membership.role);
  });

  async function handleLogout() {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const rail = (
    <div className="rail">
      <div className="railhead">
        <Link href="/" aria-label="CoalFlow home">
          <Brand />
        </Link>
        <button
          aria-label="Close navigation"
          className="lg:hidden"
          onClick={() => drawer.current?.close()}
        >
          <X />
        </button>
      </div>
      <div className="org">
        <MapPin className="lg:hidden" size={18} />{' '}
        <button
          className="railPin hidden lg:grid"
          aria-pressed={pinned}
          aria-label={pinned ? 'Collapse sidebar' : 'Pin sidebar'}
          title={pinned ? 'Collapse sidebar' : 'Pin sidebar'}
          onClick={() => {
            setSuppressHover(pinned);
            pin(!pinned);
            try {
              localStorage.setItem(
                'coalflow-rail',
                pinned ? 'compact' : 'open',
              );
            } catch {}
          }}
        >
          {pinned ? <PanelLeftClose size={19} /> : <PanelLeftOpen size={19} />}
        </button>
        <div>
          <strong>
            {actor.membership.siteName || actor.membership.orgName}
          </strong>
          <small>
            {actor.membership.siteName
              ? actor.membership.orgName
              : 'Organisation'}
          </small>
        </div>
      </div>
      <nav aria-label="Workspace navigation" data-tour="sidebar.nav">
        <p className="eyebrow">Workspace</p>
        {visibleNav.map(({ href, icon: Icon, label, labelKey }) => {
          const text = t(labelKey, locale) || label;
          return (
            <Link
              key={href}
              aria-label={text}
              href={href}
              prefetch={true}
              onMouseEnter={() => router.prefetch(href)}
              onFocus={() => router.prefetch(href)}
              onClick={() => drawer.current?.close()}
              aria-current={
                pathname === href || (href !== '/' && pathname.startsWith(href + '/'))
                  ? 'page'
                  : undefined
              }
            >
              <Icon className="size-5" />
              <span>{text}</span>
              <ChevronRight size={15} />
            </Link>
          );
        })}
      </nav>
      <footer>
        <div className="identity">
          <span className="initials">
            {actor.displayName
              .split(' ')
              .map((x) => x[0])
              .slice(0, 2)}
          </span>
          <div>
            <strong>{actor.displayName}</strong>
            <small>{actor.membership.roleName}</small>
          </div>
        </div>
        <div className="railActions flex gap-2">
          <button aria-label="Sign out" title="Sign out" onClick={handleLogout}>
            <LogOut size={17} />
          </button>
          <Link href="/login" className="flex-1">
            <ArrowLeftRight size={16} /> Switch role
          </Link>
        </div>
      </footer>
    </div>
  );

  return (
    <div className="workspace flex min-h-screen">
      <aside
        onMouseLeave={() => setSuppressHover(false)}
        onKeyDown={() => setSuppressHover(false)}
        className={
          'desktopNav hidden lg:block sticky top-0 h-screen shrink-0 ' +
          (pinned ? 'pinned' : suppressHover ? 'compact' : '')
        }
      >
        {rail}
      </aside>
      <dialog
        aria-label="Workspace menu"
        ref={drawer}
        className="mobileNav"
        onClick={(e) => {
          if (e.target === e.currentTarget) drawer.current?.close();
        }}
      >
        {rail}
      </dialog>
      <div className="flex-1 min-w-0">
        <div className="topbar">
          <button
            className="lg:hidden"
            aria-label="Open navigation"
            onClick={() => drawer.current?.showModal()}
          >
            <Menu />
          </button>
          <Link href="/" className="hidden sm:inline">
            CoalFlow
          </Link>
          <ChevronRight size={15} className="hidden sm:inline" />
          <strong className="truncate">{title}</strong>
          <span className="hidden md:inline-flex items-center rounded-full bg-[var(--tint)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-hover)] ml-2">
            {actor.membership.roleName}
          </span>
          <span className="ml-auto hidden sm:flex items-center gap-2">
            <Clock3 size={15} />
            {now} IST
          </span>
          <label
            data-tour="topbar.locale"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink)]"
          >
            <Globe size={14} className="text-[var(--muted)]" />
            <span className="sr-only">{t('language.label', locale)}</span>
            <select
              aria-label={t('language.label', locale)}
              value={locale}
              onChange={(e) => {
                const next = e.target.value;
                if (isSupportedLocale(next)) handleLocaleChange(next);
              }}
              className="bg-transparent outline-none"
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
            className="refresh"
            title={t('action.replayTour', locale)}
            aria-label={t('action.guidedTour', locale)}
            onClick={() => setTourTrigger((c) => c + 1)}
          >
            <HelpCircle size={17} />
          </button>
          <button
            data-tour="topbar.refresh"
            className="refresh"
            title={t('action.refresh', locale)}
            aria-label={t('action.refresh', locale)}
            disabled={busy}
            onClick={() => refresh(() => router.refresh())}
          >
            <RefreshCw className={busy ? 'animate-spin' : ''} size={17} />
          </button>
        </div>
        <main className="content">
          <header className="pageTitle" data-tour="page.header">
            <div>
              <h1>{title}</h1>
              {subtitle && <p>{subtitle}</p>}
            </div>
            {action}
          </header>
          {children}
        </main>
        <SpotlightTour locale={locale} externalTrigger={tourTrigger} />
      </div>
    </div>
  );
}
