'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw, Play, Clock3, AlertCircle, Eye } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { PaginationBar } from '@/components/PaginationBar';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import { formatShortId } from '@/domain/format';
import { StatusBadge } from '@/components/StatusBadge';
import type { ActorSession } from '@/server/auth';

interface QueueRow {
  id: string;
  pool_name: string;
  point_name: string;
  seq: string;
  reported_at: string;
  status: string;
  plate_no: string;
  capacity_kg: string;
  driver_name: string;
  last_match_reason: string | null;
  preferences: Array<{ rank: number; destinationName: string }>;
}

export function QueueMonitorClient({ actor }: { actor: ActorSession }) {
  const [items, setItems] = useState<QueueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<QueueRow | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  async function loadQueue() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/queue');
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load FIFO queue.');
      setItems(data.items ?? []);
      setPage(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load queue.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQueue();
  }, []);

  async function runMatch() {
    setMatching(true);
    setStatusMsg(null);
    setError(null);
    try {
      const res = await fetch('/api/v1/internal/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Match run failed.');
      setStatusMsg(`Inspected ${data.inspected}: ${data.matchedCount} matched, ${data.skippedCount} waiting.`);
      await loadQueue();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Match failed.');
    } finally {
      setMatching(false);
    }
  }

  const canMatch = ['supervisor', 'administrator'].includes(actor.membership.role);
  const startIdx = (page - 1) * pageSize;
  const pageItems = items.slice(startIdx, startIdx + pageSize);

  const statusTone = (status: string): 'success' | 'caution' | 'blocked' | 'neutral' => {
    if (status === 'assigned' || status === 'matched') return 'success';
    if (status === 'waiting') return 'caution';
    if (status === 'cancelled' || status === 'expired') return 'blocked';
    return 'neutral';
  };

  return (
    <AppShell
      actor={actor}
      title="FIFO Queue Monitor"
      subtitle="Immutable sequence ordering at Association reporting points. Earlier skipped trucks keep their position."
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadQueue}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          {canMatch && (
            <button
              type="button"
              disabled={matching}
              onClick={runMatch}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              <Play size={15} />
              {matching ? 'Matching…' : 'Run FIFO Match'}
            </button>
          )}
        </div>
      }
    >
      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          {statusMsg}
        </div>
      )}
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
                <th className="px-4 py-3">Seq</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Driver</th>
                <th className="px-4 py-3">Point / Pool</th>
                <th className="px-4 py-3">Ranked Destinations</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Match Reason</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    Loading FIFO queue…
                  </td>
                </tr>
              ) : pageItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    <Clock3 className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                    No trucks currently checked in to the FIFO pool.
                  </td>
                </tr>
              ) : (
                pageItems.map((row, i) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center font-mono text-xs font-semibold text-slate-500 tabular-nums">
                      {startIdx + i + 1}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold tabular-nums">
                      <button
                        type="button"
                        onClick={() => setSelected(row)}
                        className="text-[#f59723] hover:underline cursor-pointer"
                        title="View queue entry details"
                      >
                        #{row.seq}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelected(row)}
                        className="font-semibold text-slate-900 hover:text-[#f59723] hover:underline cursor-pointer text-left"
                      >
                        {row.plate_no}
                      </button>
                      <div className="text-xs text-slate-500">
                        {(Number(row.capacity_kg) / 1000).toFixed(3)} t
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.driver_name}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{row.point_name}</div>
                      <div className="text-xs text-slate-500">{row.pool_name}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {row.preferences.map((p) => (
                        <div key={p.rank}>
                          {p.rank}. {p.destinationName}
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={row.status} tone={statusTone(row.status)} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.last_match_reason || 'Pending match tick'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(row)}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                      >
                        <Eye size={13} /> View
                      </button>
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
        title={selected ? `Queue #${selected.seq} · ${selected.plate_no}` : ''}
        subtitle={selected ? `${selected.point_name} · ${selected.pool_name}` : undefined}
        badge={
          selected ? (
            <StatusBadge label={selected.status} tone={statusTone(selected.status)} />
          ) : undefined
        }
        onClose={() => setSelected(null)}
        fields={
          selected
            ? [
                { label: 'Queue Entry ID', value: formatShortId(selected.id, 'QE'), mono: true },
                { label: 'Sequence Number', value: `#${selected.seq}`, mono: true },
                { label: 'Vehicle Plate', value: selected.plate_no, mono: true },
                {
                  label: 'Capacity',
                  value: `${(Number(selected.capacity_kg) / 1000).toFixed(3)} t`,
                  mono: true,
                },
                { label: 'Driver', value: selected.driver_name },
                { label: 'Reporting Point', value: selected.point_name },
                { label: 'FIFO Pool', value: selected.pool_name },
                {
                  label: 'Reported At',
                  value: new Date(selected.reported_at).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  }),
                  mono: true,
                  fullWidth: true,
                },
                {
                  label: 'Ranked Destinations',
                  value:
                    selected.preferences.length > 0
                      ? selected.preferences.map((p) => `${p.rank}. ${p.destinationName}`).join(' · ')
                      : 'None specified',
                  fullWidth: true,
                },
                {
                  label: 'Match Reason',
                  value: selected.last_match_reason || 'Pending match tick',
                  fullWidth: true,
                },
              ]
            : []
        }
      />
    </AppShell>
  );
}
