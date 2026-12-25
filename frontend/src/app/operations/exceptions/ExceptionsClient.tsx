'use client';

import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Info,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { PaginationBar } from '@/components/PaginationBar';
import type { ActorSession } from '@/server/auth';

interface ExRow {
  id: string;
  trip_code: string | null;
  kind: string;
  reason: string;
  state: string;
  created_at: string;
}

export function ExceptionsClient({ actor }: { actor: ActorSession }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [showGuide, setShowGuide] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Modal state (replaces window.prompt)
  const [target, setTarget] = useState<ExRow | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const canResolve = ['supervisor', 'administrator'].includes(
    actor.membership.role,
  );

  const { data: items = [], isLoading: loading } = useQuery<ExRow[]>({
    queryKey: ['exceptions'],
    queryFn: async () => {
      const res = await fetch('/api/v1/exceptions').then((r) => r.json());
      if (res.code) throw new Error(res.message || 'Unable to load exceptions.');
      return res.items ?? [];
    },
  });

  async function load() {
    await queryClient.invalidateQueries({ queryKey: ['exceptions'] });
  }

  async function submitResolve(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    const trimmed = note.trim();
    if (!trimmed) {
      setModalError('Enter a clear supervisor resolution note for the audit log.');
      return;
    }
    setBusy(true);
    setModalError(null);
    try {
      const res = await fetch('/api/v1/exceptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: target.id, note: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.message || 'Resolution failed.');
        return;
      }
      setNotice(`Exception for ${target.trip_code || 'Allocation'} marked as resolved.`);
      setTarget(null);
      setNote('');
      await load();
    } catch {
      setModalError('Network error resolving exception.');
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      if (stateFilter && r.state !== stateFilter) return false;
      if (!q) return true;
      return `${r.trip_code ?? ''} ${r.kind} ${r.reason} ${r.state}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, search, stateFilter]);

  const counts = useMemo(() => {
    const open = items.filter((r) => r.state === 'open' || r.state === 'in_review').length;
    const resolved = items.filter((r) => r.state === 'resolved').length;
    const excess = items.filter((r) => r.kind.toLowerCase().includes('excess')).length;
    return { total: items.length, open, resolved, excess };
  }, [items]);

  return (
    <AppShell
      actor={actor}
      title="Operational Exceptions"
      subtitle="Supervisor review queue for excess weighbridge loads, expired holds, and cutoff exceptions."
    >
      {showGuide && (
        <div className="flex items-start justify-between gap-4 border border-[#f59723]/35 bg-[#f59723]/10 px-4 py-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Info size={16} className="mt-0.5 shrink-0 text-[#f59723]" />
            <p className="leading-relaxed text-neutral-200">
              <strong className="font-bold text-white">Review policy:</strong>{' '}
              Exceptions lock a vehicle or allocation until a Supervisor or Administrator records
              an audited resolution note explaining the corrective action.
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss guide"
            onClick={() => setShowGuide(false)}
            className="text-neutral-400 hover:text-white shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs font-semibold text-rose-300">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Total Logged
            </p>
            <ShieldAlert size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {counts.total}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">All exception records</p>
        </div>
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Open / Pending
            </p>
            <Clock3 size={16} className="text-rose-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#f59723]">
            {counts.open}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Awaiting sign-off</p>
        </div>
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Resolved
            </p>
            <CheckCircle2 size={16} className="text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {counts.resolved}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Closed with audit note</p>
        </div>
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Excess Weight
            </p>
            <AlertTriangle size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#f59723]">
            {counts.excess}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Over tolerance flags</p>
        </div>
      </div>

      {/* Filterable Table */}
      <div className="border border-white/10 bg-[#111111] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-white">
              Exception Queue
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
                placeholder="Search trip or reason…"
                className="h-9 bg-transparent text-xs text-white placeholder:text-neutral-500 outline-none"
              />
            </label>
            <select
              aria-label="Filter state"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 border border-white/15 bg-[#0a0a0a] px-3 text-xs text-white focus:border-[#f59723] focus:outline-none"
            >
              <option value="">All states</option>
              <option value="open">Open</option>
              <option value="in_review">In review</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0a0a0a] text-left text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              <tr>
                <th className="px-5 py-3.5">Trip / Scope</th>
                <th className="px-5 py-3.5">Type</th>
                <th className="px-5 py-3.5">Reason</th>
                <th className="px-5 py-3.5">State</th>
                <th className="px-5 py-3.5">Opened (IST)</th>
                {canResolve && <th className="px-5 py-3.5 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {loading ? (
                <tr>
                  <td colSpan={canResolve ? 6 : 5} className="px-5 py-10 text-center text-xs text-neutral-400">
                    Loading exceptions…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={canResolve ? 6 : 5} className="px-5 py-12 text-center text-xs text-neutral-400">
                    No operational exceptions match your filter.
                  </td>
                </tr>
              ) : (
                filtered.slice((page - 1) * pageSize, page * pageSize).map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.03] transition">
                    <td className="px-5 py-4 font-mono font-bold text-[#f59723]">
                      {r.trip_code || 'Allocation'}
                    </td>
                    <td className="px-5 py-4">
                      <span className="border border-white/15 bg-black/40 px-2 py-0.5 text-xs font-medium text-neutral-200 capitalize">
                        {r.kind.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-neutral-300 max-w-md">{r.reason}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          r.state === 'resolved'
                            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            r.state === 'resolved' ? 'bg-emerald-400' : 'bg-rose-400'
                          }`}
                        />
                        {r.state.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-neutral-400 whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    {canResolve && (
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        {r.state !== 'resolved' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setTarget(r);
                              setNote('');
                              setModalError(null);
                            }}
                            className="inline-flex h-8 items-center bg-[#f59723] px-3.5 text-[11px] font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f] cursor-pointer"
                          >
                            Resolve
                          </button>
                        ) : (
                          <span className="text-xs font-mono text-neutral-500">Closed</span>
                        )}
                      </td>
                    )}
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

      {/* Resolve Exception Modal */}
      {target && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Resolve operational exception"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !busy && setTarget(null)}
        >
          <div
            className="w-full max-w-md border border-white/15 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Supervisor Sign-Off
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  Resolve Exception · {target.trip_code || 'Allocation'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setTarget(null)}
                className="text-neutral-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="border border-white/10 bg-[#0a0a0a] p-3 text-xs text-neutral-300">
              <strong className="text-white block mb-1 uppercase text-[10px] tracking-wider">
                Reported Reason
              </strong>
              {target.reason}
            </div>

            {modalError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {modalError}
              </div>
            )}

            <form onSubmit={submitResolve} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Resolution Note (Audited)
                </label>
                <textarea
                  required
                  autoFocus
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Describe the verification performed and corrective action taken…"
                  className="w-full border border-white/15 bg-[#0a0a0a] p-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setTarget(null)}
                  className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:border-white/35 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Saving…' : 'Confirm Resolution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
