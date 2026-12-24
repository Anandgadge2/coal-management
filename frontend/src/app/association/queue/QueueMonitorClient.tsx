'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw, Play, Clock3, AlertCircle } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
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

  async function loadQueue() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/queue');
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load FIFO queue.');
      setItems(data.items ?? []);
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

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Seq</th>
              <th className="px-4 py-3">Vehicle</th>
              <th className="px-4 py-3">Driver</th>
              <th className="px-4 py-3">Point / Pool</th>
              <th className="px-4 py-3">Ranked Destinations</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Match Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  Loading FIFO queue…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  <Clock3 className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                  No trucks currently checked in to the FIFO pool.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold tabular-nums text-slate-900">#{row.seq}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{row.plate_no}</div>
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
                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                      {row.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {row.last_match_reason || 'Pending match tick'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
