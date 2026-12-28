'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { usePortalSession } from '@/components/PortalSessionProvider';

const PUBLIC_PATHS = new Set([
  '/',
  '/login',
  '/workflow',
  '/capabilities',
  '/security',
  '/guide',
  '/support',
  '/terms',
  '/privacy',
  '/updates',
]);

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname);
}

/**
 * Smart Loading Boundary:
 * - On authenticated portal routes (when actor is cached in session), keeps the
 *   exact AppShell sidebar and top header mounted with a sleek content-only skeleton.
 * - On public marketing pages or before login, renders only a slim top amber bar
 *   and compact centered indicator (never a fake sidebar flash).
 */
export default function Loading() {
  const pathname = usePathname();
  const { actor, pendingHref } = usePortalSession();
  const targetPath = pendingHref || pathname;

  if (actor && !isPublicPath(targetPath)) {
    return (
      <AppShell
        actor={actor}
        title="Loading workspace…"
        subtitle="Fetching latest records from PostgreSQL."
        isSkeleton={true}
      >
        <div role="status" aria-label="Loading page content" className="space-y-5">
          {/* KPI Card Skeleton Row */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="kpi-card p-3.5 sm:p-5 space-y-2.5 animate-pulse"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="h-3 w-24 rounded-xs bg-neutral-500/20" />
                  <div className="h-8 w-8 rounded-lg bg-neutral-500/15" />
                </div>
                <div className="h-7 w-28 rounded-xs bg-neutral-500/25" />
                <div className="h-2.5 w-24 rounded-xs bg-neutral-500/20" />
              </div>
            ))}
          </div>

          {/* Filter / Toolbar Skeleton */}
          <div className="flex flex-wrap items-center justify-between gap-3 border border-neutral-500/20 bg-[#111111] p-4 animate-pulse">
            <div className="flex items-center gap-2">
              <div className="h-9 w-28 rounded-xs bg-neutral-500/20" />
              <div className="h-9 w-28 rounded-xs bg-neutral-500/20" />
            </div>
            <div className="h-9 w-48 rounded-xs bg-neutral-500/20" />
          </div>

          {/* Table Skeleton */}
          <div className="border border-neutral-500/20 bg-[#111111] overflow-hidden animate-pulse">
            <div className="h-10 border-b border-neutral-500/20 bg-neutral-500/10" />
            {[0, 1, 2, 3, 4, 5].map((row) => (
              <div
                key={row}
                className="flex items-center justify-between gap-4 border-b border-neutral-500/10 px-4 py-3.5"
              >
                <div className="h-3.5 w-1/4 rounded-xs bg-neutral-500/20" />
                <div className="h-3.5 w-1/5 rounded-xs bg-neutral-500/20" />
                <div className="h-3.5 w-1/6 rounded-xs bg-neutral-500/20" />
                <div className="h-3.5 w-16 rounded-xs bg-neutral-500/25" />
              </div>
            ))}
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading page"
      className="obsidian-app min-h-screen obsidian-texture text-neutral-100"
    >
      <div className="fixed inset-x-0 top-0 z-50 h-[3px] bg-[#f59723]/20 overflow-hidden">
        <div className="h-full w-2/5 bg-[#f59723] animate-pulse" />
      </div>

      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="flex items-center gap-3 border border-white/10 bg-[#111111] px-5 py-3.5 shadow-sm">
          <span
            aria-hidden="true"
            className="h-4 w-4 rounded-full border-2 border-[#f59723]/30 border-t-[#f59723] animate-spin"
          />
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-300">
            Loading…
          </span>
        </div>
      </div>
    </div>
  );
}
