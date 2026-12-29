'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Boxes,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { PaginationBar } from '@/components/PaginationBar';
import { RecordDetailModal } from '@/components/RecordDetailModal';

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
  const debouncedSearch = useDebouncedValue(search, 250);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [notice, setNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<SiteRow | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<SiteRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SiteRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return sites;
    return sites.filter((s) =>
      `${s.name} ${s.code} ${s.supplier_name}`.toLowerCase().includes(q),
    );
  }, [sites, debouncedSearch]);

  const totals = useMemo(
    () => ({
      sites: sites.length,
      listings: sites.reduce((n, s) => n + (Number(s.listing_count) || 0), 0),
      schedules: sites.reduce((n, s) => n + (Number(s.schedule_count) || 0), 0),
    }),
    [sites],
  );

  function openCreate() {
    setEditing(null);
    setName('');
    setCode('');
    setTimezone('Asia/Kolkata');
    setError(null);
    setShowModal(true);
  }

  function openEdit(site: SiteRow) {
    setEditing(site);
    setName(site.name);
    setCode(site.code);
    setTimezone(site.timezone || 'Asia/Kolkata');
    setError(null);
    setShowModal(true);
  }

  async function refreshSites() {
    const res = await fetch('/api/v1/sites').then((r) => r.json());
    if (Array.isArray(res.items)) setSites(res.items);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setPageError(null);
    setBusy(true);
    try {
      const url = editing ? `/api/v1/sites/${editing.id}` : '/api/v1/sites';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, code, timezone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || `Could not ${editing ? 'update' : 'create'} site.`);
        return;
      }
      setNotice(
        editing
          ? `Updated site "${data.item.name}" (${data.item.code}).`
          : `Created site "${data.item.name}" (${data.item.code}).`,
      );
      setShowModal(false);
      setEditing(null);
      setName('');
      setCode('');
      setTimezone('Asia/Kolkata');
      await refreshSites();
    } catch {
      setError('Network error saving site.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError(null);
    setNotice(null);
    setPageError(null);
    try {
      const res = await fetch(`/api/v1/sites/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.message || 'Could not delete site.');
        return;
      }
      setNotice(`Deleted site "${deleteTarget.name}" (${deleteTarget.code}).`);
      setDeleteTarget(null);
      await refreshSites();
    } catch {
      setDeleteError('Network error deleting site.');
    } finally {
      setDeleteBusy(false);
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
      {pageError && (
        <div
          role="alert"
          className="flex items-center gap-2 border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs font-semibold text-rose-300"
        >
          <AlertCircle size={16} className="shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      <KpiGrid columns={4}>
        <KpiCard
          tone="blue"
          label="Active Sites"
          value={totals.sites}
          subtext="Mines, sidings & gates"
          icon={<MapPin className="h-4 w-4" />}
        />
        <KpiCard
          tone="teal"
          label="Total Listings"
          value={totals.listings}
          subtext="Supply windows linked"
          icon={<Boxes className="h-4 w-4" />}
        />
        <KpiCard
          tone="emerald"
          label="Monthly Schedules"
          value={totals.schedules}
          subtext="Site-level plans"
          icon={<CalendarDays className="h-4 w-4" />}
        />
        <KpiCard
          tone="amber"
          label="Default Timezone"
          value="Asia/Kolkata"
          subtext="IST stamped cutoffs"
          icon={<Clock3 className="h-4 w-4" />}
        />
      </KpiGrid>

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
                onClick={openCreate}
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
                <th className="w-16 px-4 py-3.5 text-center">Sr. No.</th>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Site / Siding Name</th>
                <th className="px-5 py-3.5">Supplier Org</th>
                <th className="px-5 py-3.5 text-center">Listings</th>
                <th className="px-5 py-3.5 text-center">Schedules</th>
                <th className="px-5 py-3.5">Timezone</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-xs text-neutral-400">
                    No sites match your search. Click <strong>Add Site</strong> to create one.
                  </td>
                </tr>
              ) : (
                filtered.slice((page - 1) * pageSize, page * pageSize).map((s, idx) => (
                  <tr key={s.id} className="hover:bg-white/[0.03] transition">
                    <td className="px-4 py-4 text-center font-mono text-xs text-neutral-400 tabular-nums">
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => setSelected(s)}
                        title={`View details for ${s.code}`}
                        className="font-mono font-bold text-[#f59723] underline-offset-4 hover:underline cursor-pointer"
                      >
                        {s.code}
                      </button>
                    </td>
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
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setSelected(s)}
                          title="View details"
                          aria-label={`View details for ${s.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-300 transition hover:bg-white/10 hover:text-[#f59723] cursor-pointer"
                        >
                          <Eye size={15} />
                        </button>
                        {canCreate && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              title="Edit site"
                              aria-label={`Edit ${s.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-300 transition hover:bg-white/10 hover:text-[#f59723] cursor-pointer"
                            >
                              <Pencil size={15} />
                            </button>
                            {(s.listing_count ?? 0) === 0 && (s.schedule_count ?? 0) === 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(s);
                                }}
                                title="Delete site"
                                aria-label={`Delete ${s.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-rose-400 transition hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </>
                        )}
                        <Link
                          href="/supply/schedules"
                          title="View schedules"
                          aria-label={`View schedules for ${s.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#f59723] transition hover:bg-[#f59723]/15 hover:text-[#e0820f]"
                        >
                          <CalendarDays size={15} />
                        </Link>
                      </div>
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

      {/* Site Details Modal */}
      <RecordDetailModal
        open={selected !== null}
        title={selected?.code ?? ''}
        subtitle={selected?.name}
        onClose={() => setSelected(null)}
        href="/supply/schedules"
        hrefLabel="View Schedules"
        fields={
          selected
            ? [
                { label: 'Site ID', value: selected.id, mono: true, fullWidth: true },
                { label: 'Site Code', value: selected.code, mono: true },
                { label: 'Timezone', value: selected.timezone, mono: true },
                { label: 'Site / Siding Name', value: selected.name, fullWidth: true },
                { label: 'Supplier Organisation', value: selected.supplier_name, fullWidth: true },
                { label: 'Supply Listings', value: selected.listing_count, mono: true },
                { label: 'Monthly Schedules', value: selected.schedule_count, mono: true },
              ]
            : []
        }
      />

      {/* Add / Edit Site Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit site or siding' : 'Add new site or siding'}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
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
                  {editing ? 'Edit Site / Siding' : 'Add New Site / Siding'}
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

            <form onSubmit={handleSubmit} className="space-y-4">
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
                  {busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Site'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete site confirmation"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !deleteBusy && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md border border-rose-500/35 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-rose-400">
                  Confirm Deletion
                </p>
                <h3 className="mt-1 text-base font-bold text-white">
                  Delete {deleteTarget.name}?
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setDeleteTarget(null)}
                className="text-neutral-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-neutral-300">
              This will permanently remove site <strong className="font-mono text-white">{deleteTarget.code}</strong>.
              Sites with linked supply listings or monthly schedules cannot be deleted.
            </p>
            {deleteError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {deleteError}
              </div>
            )}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeleteTarget(null)}
                className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:border-white/35 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={confirmDelete}
                className="h-10 bg-rose-600 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
              >
                {deleteBusy ? 'Deleting…' : 'Delete Site'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
