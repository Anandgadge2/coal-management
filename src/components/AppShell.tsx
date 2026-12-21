'use client';

import { Brand } from './Brand';
import {
  MapPin,
  RefreshCw,
  ArrowLeftRight,
  ChevronRight,
  Clock3,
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

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/supply',
    label: 'Supply',
    icon: Boxes,
    roles: ['supplier_officer', 'administrator'],
  },
  {
    href: '/queue',
    label: 'Queue',
    icon: ListOrdered,
    roles: ['supplier_officer', 'supervisor', 'administrator'],
  },
  {
    href: '/offers',
    label: 'Offers',
    icon: ShoppingBag,
    roles: ['buyer'],
  },
  {
    href: '/fleet',
    label: 'Fleet',
    icon: Truck,
    roles: ['dispatcher'],
  },
  {
    href: '/driver',
    label: 'My Trip Pass',
    icon: QrCode,
    roles: ['driver'],
  },
  {
    href: '/incidents/new',
    label: 'Report Incident',
    icon: ShieldAlert,
    roles: ['driver'],
  },
  {
    href: '/gate',
    label: 'Gate Check',
    icon: Layers,
    roles: ['gate_officer', 'supervisor'],
  },
  {
    href: '/weights',
    label: 'Weighbridge',
    icon: Scale,
    roles: ['weigh_operator', 'supervisor'],
  },
  {
    href: '/cases',
    label: 'Cases',
    icon: MessageSquareWarning,
    roles: ['case_worker', 'driver'],
  },
  {
    href: '/reports',
    label: 'Reports',
    icon: FileBarChart2,
    roles: ['supplier_officer', 'buyer', 'supervisor', 'administrator'],
  },
  {
    href: '/settings',
    label: 'Settings',
    icon: Settings,
    roles: ['administrator', 'supervisor', 'supplier_officer'],
  },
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

  const visibleNav = NAV_ITEMS.filter((item) =>
    item.roles.includes(actor.membership.role),
  );

  async function handleLogout() {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const rail = (
    <div className="rail">
      <div className="railhead">
        <Link href="/">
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
        <MapPin size={18} />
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
      <nav aria-label="Workspace navigation">
        <p className="eyebrow">Workspace</p>
        {visibleNav.map(({ href, icon: Icon, label }) => (
          <Link
            key={href}
            href={href}
            onClick={() => drawer.current?.close()}
            aria-current={
              pathname === href || pathname.startsWith(href + '/')
                ? 'page'
                : undefined
            }
          >
            <Icon className="size-5" />
            {label === 'Queue' ? 'Request queue' : label}
            <ChevronRight size={15} />
          </Link>
        ))}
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
            <small className="capitalize">
              {actor.membership.role.replaceAll('_', ' ')}
            </small>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/login" className="flex-1">
            <ArrowLeftRight size={16} /> Switch role
          </Link>
          <button aria-label="Sign out" onClick={handleLogout}>
            <LogOut size={17} />
          </button>
        </div>
      </footer>
    </div>
  );
  return (
    <div className="workspace flex min-h-screen">
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">
        {rail}
      </aside>
      <dialog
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
          <span className="hidden sm:inline">Workspace</span>
          <ChevronRight size={15} className="hidden sm:inline" />
          <strong>{title}</strong>
          <span className="ml-auto hidden sm:flex items-center gap-2">
            <Clock3 size={15} />
            {now} IST
          </span>
          <button
            className="refresh"
            title="Refresh workspace"
            aria-label="Refresh workspace"
            disabled={busy}
            onClick={() => refresh(() => router.refresh())}
          >
            <RefreshCw className={busy ? 'animate-spin' : ''} size={17} />
          </button>
        </div>
        <main className="content">
          <header className="pageTitle">
            <div>
              <h1>{title}</h1>
              {subtitle && <p>{subtitle}</p>}
            </div>
            {action}
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
