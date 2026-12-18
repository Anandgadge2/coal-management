'use client';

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
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) =>
    item.roles.includes(actor.membership.role),
  );

  async function handleLogout() {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const railContent = (
    <div className="flex h-full flex-col justify-between bg-[var(--surface)] border-r border-[var(--line)]">
      <div>
        <div className="flex items-center justify-between px-5 py-5 border-b border-[var(--line-soft)]">
          <Link href="/" className="flex items-center gap-2.5 text-[var(--ink)] font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--accent)] text-white text-xs font-bold">
              CF
            </span>
            <span className="text-[15px]">CoalFlow</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[8px] text-[var(--muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="p-3 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== '/' && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-[var(--radius-control)] px-3 min-h-[40px] text-sm font-medium transition-opacity ${
                  active
                    ? 'bg-[var(--tint)] text-[var(--accent)]'
                    : 'text-[var(--muted)] hover:bg-[var(--canvas)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[var(--line-soft)] p-4 space-y-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[var(--ink)]">
            {actor.displayName}
          </p>
          <p className="truncate text-[11px] text-[var(--muted)]">
            {actor.membership.role.replace('_', ' ')}
          </p>
          <p className="truncate text-[11px] text-[var(--muted)]">
            {actor.membership.orgName}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="flex-1 min-h-[36px] inline-flex items-center justify-center rounded-[var(--radius-control)] border border-[var(--line)] px-2.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--canvas)]"
          >
            Switch role
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-[var(--radius-control)] border border-[var(--line)] text-[var(--muted)] hover:bg-[var(--canvas)] hover:text-[var(--ink)]"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--canvas)] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[212px] shrink-0 sticky top-0 h-screen">
        {railContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[248px] max-w-[85vw] h-full">{railContent}</div>
          <div
            className="flex-1 bg-[#191B2D]/40"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      ) : null}

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile header bar */}
        <div className="lg:hidden flex items-center justify-between bg-[var(--surface)] border-b border-[var(--line)] px-4 py-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-[8px] text-[var(--ink)]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-[var(--ink)]">CoalFlow</span>
          <Link
            href="/login"
            className="text-xs font-medium text-[var(--accent)] min-h-[44px] flex items-center px-1"
          >
            {actor.membership.role.replace('_', ' ')}
          </Link>
        </div>

        <main className="flex-1 w-full max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <header className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-[28px] leading-[34px] font-semibold tracking-tight text-[var(--ink)]">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>
              ) : null}
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
          </header>

          {children}
        </main>
      </div>
    </div>
  );
}
