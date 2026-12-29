'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, RefreshCw, AlertCircle, Eye, Pencil, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { PaginationBar } from '@/components/PaginationBar';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import { formatShortId } from '@/domain/format';
import { StatusBadge } from '@/components/StatusBadge';
import type { ActorSession } from '@/server/auth';

interface BookingRow {
  id: string;
  reference: string;
  site_name: string;
  destination_name: string;
  association_name: string;
  requested_kg: string;
  assigned_kg: string;
  from_day: string;
  to_day: string;
  status: string;
  contact_ref: string;
  review_reason: string | null;
}

export function BookingDeskClient({ actor, title = 'Association Booking Desk' }: { actor: ActorSession; title?: string }) {
  const [items, setItems] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<BookingRow | null>(null);
  const [editTarget, setEditTarget] = useState<BookingRow | null>(null);
  const [editTonnes, setEditTonnes] = useState('');
  const [editFromDay, setEditFromDay] = useState('');
  const [editToDay, setEditToDay] = useState('');
  const [editContact, setEditContact] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  function openEdit(row: BookingRow) {
    setEditTarget(row);
    setEditTonnes((Number(row.requested_kg) / 1000).toString());
    setEditFromDay(String(row.from_day).slice(0, 10));
    setEditToDay(String(row.to_day).slice(0, 10));
    setEditContact(row.contact_ref || '');
    setEditNote(row.review_reason || '');
    setEditError(null);
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget || editBusy) return;
    const requestedKg = Math.round(Number(editTonnes) * 1000);
    if (!Number.isSafeInteger(requestedKg) || requestedKg <= 0) {
      setEditError('Enter a valid positive tonnage.');
      return;
    }
    setEditBusy(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/v1/transport-bookings/${editTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestedKg,
          fromDay: editFromDay,
          toDay: editToDay,
          contactRef: editContact,
          reviewReason: editNote,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEditError(data.message || 'Could not update booking.');
        return;
      }
      setEditTarget(null);
      await load();
    } catch {
      setEditError('Network error updating booking.');
    } finally {
      setEditBusy(false);
    }
  }

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/transport-bookings');
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load transport bookings.');
      setItems(data.items ?? []);
      setPage(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function decide(id: string, decision: 'open' | 'declined') {
    const reason = decision === 'declined' ? window.prompt('Enter reason for declining this booking:') : undefined;
    if (decision === 'declined' && !reason?.trim()) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/transport-bookings/${id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Decision failed.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  }

  const canReview = ['supervisor', 'administrator', 'supplier_officer'].includes(actor.membership.role);
  const startIdx = (page - 1) * pageSize;
  const pageItems = items.slice(startIdx, startIdx + pageSize);

  const statusTone = (status: string): 'success' | 'caution' | 'blocked' | 'neutral' => {
    if (status === 'completed' || status === 'open') return 'success';
    if (status === 'pending_review') return 'caution';
    if (status === 'declined') return 'blocked';
    return 'neutral';
  };

  return (
    <AppShell
      actor={actor}
      title={title}
      subtitle="Review buyer transport demand and open verified bookings for automated FIFO matching."
      action={
        <button
          type="button"
          onClick={load}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      }
    >
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-16 px-4 py-3 text-center">Sr. No.</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Requested</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Loading transport bookings…
                  </td>
                </tr>
              ) : pageItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No transport bookings found in your scope.
                  </td>
                </tr>
              ) : (
                pageItems.map((row, i) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center font-mono text-xs font-semibold text-slate-500 tabular-nums">
                      {startIdx + i + 1}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelected(row)}
                        className="font-mono font-bold text-[#f59723] hover:underline cursor-pointer text-left"
                        title="View booking details"
                      >
                        {row.reference}
                      </button>
                      <div className="text-xs text-slate-500">{row.association_name}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {row.site_name} → {row.destination_name}
                      </div>
                      <div className="text-xs text-slate-500">{row.contact_ref}</div>
                    </td>
                    <td className="px-4 py-3 tabular-nums font-semibold">
                      {(Number(row.requested_kg) / 1000).toFixed(3)} t
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {(Number(row.assigned_kg) / 1000).toFixed(3)} t
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {String(row.from_day).slice(0, 10)} → {String(row.to_day).slice(0, 10)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={row.status.replaceAll('_', ' ')}
                        tone={statusTone(row.status)}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelected(row)}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                        >
                          <Eye size={13} /> View
                        </button>
                        {canReview && row.status !== 'completed' && row.status !== 'cancelled' ? (
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                          >
                            <Pencil size={13} /> Edit
                          </button>
                        ) : null}
                        {canReview && row.status === 'pending_review' ? (
                          <>
                            <button
                              type="button"
                              disabled={busyId === row.id}
                              onClick={() => decide(row.id, 'open')}
                              className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <CheckCircle2 size={13} /> Open
                            </button>
                            <button
                              type="button"
                              disabled={busyId === row.id}
                              onClick={() => decide(row.id, 'declined')}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <XCircle size={13} /> Decline
                            </button>
                          </>
                        ) : null}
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
          totalItems={items.length}
          onPageChange={setPage}
          pageSizeOptions={[10, 25, 50]}
          onPageSizeChange={setPageSize}
        />
      </div>

      <RecordDetailModal
        open={selected !== null}
        title={selected?.reference ?? ''}
        subtitle={selected?.association_name}
        badge={
          selected ? (
            <StatusBadge
              label={selected.status.replaceAll('_', ' ')}
              tone={statusTone(selected.status)}
            />
          ) : undefined
        }
        onClose={() => setSelected(null)}
        fields={
          selected
            ? [
                { label: 'Booking ID', value: formatShortId(selected.id, 'BK'), mono: true },
                { label: 'Origin Site', value: selected.site_name },
                { label: 'Destination', value: selected.destination_name },
                {
                  label: 'Requested Quantity',
                  value: `${(Number(selected.requested_kg) / 1000).toFixed(3)} t`,
                  mono: true,
                },
                {
                  label: 'Assigned Quantity',
                  value: `${(Number(selected.assigned_kg) / 1000).toFixed(3)} t`,
                  mono: true,
                },
                { label: 'From Day', value: String(selected.from_day).slice(0, 10), mono: true },
                { label: 'To Day', value: String(selected.to_day).slice(0, 10), mono: true },
                { label: 'Contact Reference', value: selected.contact_ref, mono: true },
                { label: 'Association', value: selected.association_name },
                {
                  label: 'Review Note',
                  value: selected.review_reason || 'No review remarks recorded.',
                  fullWidth: true,
                },
              ]
            : []
        }
      />

      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => !editBusy && setEditTarget(null)}
        >
          <form
            onSubmit={submitEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[12px] border border-[var(--line)] bg-[var(--surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-6 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  Edit booking
                </p>
                <h3 className="mt-0.5 font-mono text-base font-bold text-[var(--ink)]">
                  {editTarget.reference}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Already assigned: {(Number(editTarget.assigned_kg) / 1000).toFixed(3)} t
                </p>
              </div>
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditTarget(null)}
                aria-label="Close dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              {editError && (
                <div className="rounded-[8px] border border-rose-500/35 bg-[var(--blocked-bg)] px-3 py-2 text-xs font-semibold text-[var(--blocked-fg)]">
                  {editError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">
                  Requested tonnage (t)
                </label>
                <input
                  type="number"
                  step="0.001"
                  min={(Number(editTarget.assigned_kg) / 1000).toString()}
                  value={editTonnes}
                  onChange={(e) => setEditTonnes(e.target.value)}
                  required
                  className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">From day</label>
                  <input
                    type="date"
                    value={editFromDay}
                    onChange={(e) => setEditFromDay(e.target.value)}
                    required
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">To day</label>
                  <input
                    type="date"
                    value={editToDay}
                    onChange={(e) => setEditToDay(e.target.value)}
                    required
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">
                  Contact reference
                </label>
                <input
                  type="text"
                  value={editContact}
                  onChange={(e) => setEditContact(e.target.value)}
                  required
                  className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">
                  Review note (optional)
                </label>
                <textarea
                  rows={2}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--line)] bg-[var(--surface-elevated)] px-6 py-4">
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditTarget(null)}
                className="h-10 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editBusy}
                className="h-10 rounded-[var(--radius-control)] bg-[var(--accent)] px-5 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
              >
                {editBusy ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
