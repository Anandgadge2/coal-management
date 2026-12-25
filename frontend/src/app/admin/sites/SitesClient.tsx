'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Boxes,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { PaginationBar } from '@/components/PaginationBar';

export interface SiteRow {
  id: string;
  supplier_name: string;
  name: string;
  code: string;
  timezone: string;
  listing_count: number;
  schedule_count: number;
}

export function SitesClient({
  initialSites,
  canCreate,
}: {
  initialSites: SiteRow[];
  canCreate: boolean;
}) {
  const [sites, setSites] = useState<SiteRow[]>(initialSites);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [notice, setNotice] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sites;
    return sites.filter((s) =>
      `${s.name} ${s.code} ${s.supplier_name}`.toLowerCase().includes(q),
    );
  }, [sites, search]);

  const totals = useMemo(
    () => ({
      sites: sites.length,
      listings: sites.reduce((n, s) => n + (Number(s.listing_count) || 0), 0),
      schedules: sites.reduce((n, s) => n + (Number(s.schedule_count) || 0), 0),
    }),
    [sites],
  );

  async function refreshSites() {
    const res = await fetch('/api/v1/sites').then((r) => r.json());
    if (Array.isArray(res.items)) setSites(res.items);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/v1/sites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, code, timezone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not create site.');
        return;
      }
      setNotice(`Created site "${data.item.name}" (${data.item.code}).`);
      setShowModal(false);
      setName('');
      setCode('');
      setTimezone('Asia/Kolkata');
      await refreshSites();
    } catch {
      setError('Network error creating site.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300"
        >
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Active Sites
            </p>
            <MapPin size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {totals.sites}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Mines, sidings &amp; gates</p>
        </div>
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Total Listings
            </p>
            <Boxes size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#f59723]">
            {totals.listings}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Supply windows linked</p>
        </div>
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Monthly Schedules
            </p>
            <CalendarDays size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {totals.schedules}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Site-level plans</p>
        </div>
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Default Timezone
            </p>
            <Clock3 size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-lg font-bold text-[#f59723]">Asia/Kolkata</p>
          <p className="mt-1 text-[11px] text-neutral-500">IST stamped cutoffs</p>
        </div>
      </div>

      {/* Table Card */}
      <div className="border border-white/10 bg-[#111111] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-white">
              Registered Sites &amp; Sidings
            </h2>
            <span className="border border-[#f59723]/40 bg-[#f59723]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#f59723]">
              {filtered.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 border border-white/15 bg-[#0a0a0a] px-3 text-neutral-400 focus-within:border-[#f59723]">
              <Search size={14} className="text-[#f59723]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search site or code…"
                className="h-9 bg-transparent text-xs text-white placeholder:text-neutral-500 outline-none"
              />
            </label>
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setShowModal(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 bg-[#f59723] px-4 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f] cursor-pointer"
              >
                <Plus size={14} />
                Add Site
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0a0a0a] text-left text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              <tr>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Site / Siding Name</th>
                <th className="px-5 py-3.5">Supplier Org</th>
                <th className="px-5 py-3.5 text-center">Listings</th>
                <th className="px-5 py-3.5 text-center">Schedules</th>
                <th className="px-5 py-3.5">Timezone</th>
                <th className="px-5 py-3.5 text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-xs text-neutral-400">
                    No sites match your search. Click <strong>Add Site</strong> to create one.
                  </td>
                </tr>
              ) : (
                filtered.slice((page - 1) * pageSize, page * pageSize).map((s) => (
                  <tr key={s.id} className="hover:bg-white/[0.03] transition">
                    <td className="px-5 py-4 font-mono font-bold text-[#f59723]">{s.code}</td>
                    <td className="px-5 py-4 font-semibold text-white">{s.name}</td>
                    <td className="px-5 py-4 text-xs text-neutral-400">{s.supplier_name}</td>
                    <td className="px-5 py-4 text-center font-mono text-white">
                      {s.listing_count}
                    </td>
                    <td className="px-5 py-4 text-center font-mono text-white">
                      {s.schedule_count}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-neutral-400">{s.timezone}</td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <Link
                        href="/supply/schedules"
                        className="inline-flex h-8 items-center gap-1 border border-[#f59723]/40 bg-[#f59723]/10 px-3 text-[11px] font-bold uppercase tracking-wider text-[#f59723] hover:bg-[#f59723] hover:text-black"
                      >
                        Schedules <ArrowRight size={12} />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </div>

      {/* Add Site Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add new site or siding"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !busy && setShowModal(false)}
        >
          <div
            className="w-full max-w-md border border-white/15 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Site Master
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  Add New Site / Siding
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowModal(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {error && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Site / Siding Name
                </label>
                <input
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Hingula Open Cast Project"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Unique Site Code
                </label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. MCL-HIN-02"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono uppercase text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Timezone
                </label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowModal(false)}
                  className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:border-white/35 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Creating…' : 'Create Site'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
