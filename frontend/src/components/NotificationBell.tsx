'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, ChevronRight, Loader2, X } from 'lucide-react';

export interface NotificationItem {
  id: string;
  template_key?: string | null;
  title: string;
  summary: string;
  href: string | null;
  state: 'unread' | 'read' | string;
  read_at?: string | null;
  created_at: string;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return '';
  }
}

export function NotificationBell({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [markingAll, setMarkingAll] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = useMemo(
    () => items.filter((item) => item.state === 'unread').length,
    [items],
  );

  const visibleItems = useMemo(
    () => (filter === 'unread' ? items.filter((item) => item.state === 'unread') : items),
    [items, filter],
  );

  const loadNotifications = useCallback(
    async (silent = false) => {
      if (disabled) return;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/v1/notifications', { cache: 'no-store' });
        if (!res.ok) throw new Error('Unable to load notifications');
        const data = (await res.json()) as { items?: NotificationItem[] };
        setItems(Array.isArray(data.items) ? data.items : []);
        setHasLoaded(true);
      } catch {
        if (!silent) setError('Could not load notifications.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [disabled],
  );

  useEffect(() => {
    if (disabled) return;
    void loadNotifications(true);
    const onFocus = () => void loadNotifications(true);
    const timer = window.setInterval(() => void loadNotifications(true), 60000);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [disabled, loadNotifications]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  function toggleOpen() {
    if (disabled) return;
    const next = !open;
    setOpen(next);
    if (next) {
      void loadNotifications(hasLoaded);
    }
  }

  async function markOneRead(id: string) {
    const target = items.find((i) => i.id === id);
    if (!target || target.state === 'read') return;
    const readAt = new Date().toISOString();
    setItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, state: 'read', read_at: readAt } : row)),
    );
    try {
      const res = await fetch('/api/v1/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setItems((prev) =>
        prev.map((row) => (row.id === id ? { ...row, state: 'unread', read_at: null } : row)),
      );
    }
  }

  async function markAllRead() {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    const snapshot = items;
    const readAt = new Date().toISOString();
    setItems((prev) =>
      prev.map((row) =>
        row.state === 'unread' ? { ...row, state: 'read', read_at: readAt } : row,
      ),
    );
    try {
      const res = await fetch('/api/v1/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAll: true }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setItems(snapshot);
      setError('Could not mark notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  }

  function handleOpenNotification(item: NotificationItem) {
    if (item.state === 'unread') {
      void markOneRead(item.id);
    }
    setOpen(false);
    router.push(`/notifications/${encodeURIComponent(item.id)}`);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={
          unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Notifications"
        className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center border border-white/15 bg-[#121212] text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1.5 -top-1.5 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-[#f59723] px-1 text-[10px] font-extrabold leading-none text-black ring-2 ring-[#080808]"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Mobile backdrop for focused viewing */}
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[1px] sm:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-label="Notifications"
            className="fixed left-3 right-3 top-[68px] z-50 flex max-h-[calc(100dvh-84px)] flex-col overflow-hidden border border-white/15 bg-[#111111] shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[390px] sm:max-h-[520px]"
          >
            {/* Panel Header */}
            <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0a0a0a] px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <Bell size={15} className="shrink-0 text-[#f59723]" />
                <h2 className="truncate text-xs font-bold uppercase tracking-wider text-white">
                  Notifications
                </h2>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-700 border border-amber-200 tabular-nums">
                    {unreadCount} new
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={markingAll}
                    onClick={() => void markAllRead()}
                    className="inline-flex items-center gap-1 border border-white/15 bg-[#141414] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] disabled:opacity-50 cursor-pointer"
                  >
                    {markingAll ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <CheckCheck size={12} />
                    )}
                    <span>Mark all</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="inline-flex h-7 w-7 items-center justify-center border border-white/15 bg-[#141414] text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 border-b border-slate-200 bg-slate-50 px-3 py-2">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                  filter === 'all'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'text-slate-500 border border-transparent hover:text-slate-900'
                }`}
              >
                All ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                  filter === 'unread'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'text-slate-500 border border-transparent hover:text-slate-900'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            {/* List Body */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loading && !hasLoaded ? (
                <div className="flex items-center justify-center gap-2 p-8 text-xs text-slate-500">
                  <Loader2 size={16} className="animate-spin text-[#f59723]" />
                  <span>Loading notifications…</span>
                </div>
              ) : error ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-xs text-rose-700">{error}</p>
                  <button
                    type="button"
                    onClick={() => void loadNotifications(false)}
                    className="border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#f59723] cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : visibleItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 p-8 text-center">
                  <Bell size={24} className="text-slate-400" />
                  <p className="text-xs font-semibold text-slate-700">
                    {filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {filter === 'unread'
                      ? 'No unread operational alerts right now.'
                      : 'Operational alerts and updates will appear here.'}
                  </p>
                </div>
              ) : (
                visibleItems.map((item) => {
                  const isUnread = item.state === 'unread';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenNotification(item)}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 cursor-pointer"
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          isUnread ? 'bg-[#f59723]' : 'bg-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-[13px] leading-snug ${
                              isUnread
                                ? 'font-bold text-slate-950'
                                : 'font-semibold text-slate-700'
                            }`}
                          >
                            {item.title}
                          </p>
                          <span className="shrink-0 font-mono text-[10px] text-slate-500">
                            {formatRelativeTime(item.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-slate-500">
                          {item.summary}
                        </p>
                      </div>
                      <ChevronRight
                        size={14}
                        className="mt-1 shrink-0 text-slate-400"
                      />
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-white/10 bg-[#0a0a0a] px-4 py-2.5 flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
                Latest 50 alerts
              </span>
              <Link
                href="/notifications"
                onClick={() => setOpen(false)}
                className="text-[11px] font-bold uppercase tracking-wider text-[#f59723] hover:underline"
              >
                View all
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
