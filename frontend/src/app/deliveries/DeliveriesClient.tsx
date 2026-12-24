'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import type { ActorSession } from '@/server/auth';

interface DeliveryRow {
  id: string;
  trip_code: string;
  plate_no: string;
  expected_kg: string;
  received_kg: string;
  state: string;
  discrepancy_reason: string | null;
  arrived_at: string;
}

export function DeliveriesClient({ actor }: { actor: ActorSession }) {
  const [items, setItems] = useState<DeliveryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/deliveries');
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load deliveries.');
      setItems(data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load deliveries.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function decide(id: string, action: 'accept' | 'dispute') {
    const reason = action === 'dispute' ? window.prompt('Enter shortage/discrepancy reason:') : undefined;
    if (action === 'dispute' && !reason?.trim()) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/deliveries/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, discrepancyReason: reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Action failed.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update delivery.');
    } finally {
      setBusyId(null);
    }
  }

  const canDecide = ['buyer', 'supervisor', 'administrator'].includes(actor.membership.role);

  return (
    <AppShell
      actor={actor}
      title="Incoming Deliveries & Disputes"
      subtitle="Independent destination confirmation. Short receipts open disputes without modifying posted mine lift."
      action={
        <button onClick={load} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      }
    >
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Trip</th>
              <th className="px-4 py-3">Vehicle</th>
              <th className="px-4 py-3">Expected</th>
              <th className="px-4 py-3">Received</th>
              <th className="px-4 py-3">State</th>
              <th className="px-4 py-3">Reason / Note</th>
              {canDecide && <th className="px-4 py-3 text-right">Confirm</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading deliveries…</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">No delivery arrivals awaiting confirmation.</td></tr>
            ) : items.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold">{r.trip_code}</td>
                <td className="px-4 py-3">{r.plate_no}</td>
                <td className="px-4 py-3 tabular-nums">{(Number(r.expected_kg) / 1000).toFixed(3)} t</td>
                <td className="px-4 py-3 tabular-nums">{(Number(r.received_kg) / 1000).toFixed(3)} t</td>
                <td className="px-4 py-3 capitalize">{r.state.replace('_', ' ')}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.discrepancy_reason || '—'}</td>
                {canDecide && (
                  <td className="px-4 py-3 text-right">
                    {r.state === 'awaiting_receipt' ? (
                      <div className="inline-flex gap-2">
                        <button disabled={busyId === r.id} onClick={() => decide(r.id, 'accept')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white">
                          <CheckCircle2 size={13} /> Accept
                        </button>
                        <button disabled={busyId === r.id} onClick={() => decide(r.id, 'dispute')} className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          <AlertTriangle size={13} /> Dispute
                        </button>
                      </div>
                    ) : <span className="text-xs text-slate-400">Closed</span>}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
