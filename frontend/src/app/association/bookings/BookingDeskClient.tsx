'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, RefreshCw, AlertCircle } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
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

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/transport-bookings');
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load transport bookings.');
      setItems(data.items ?? []);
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

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Route</th>
              <th className="px-4 py-3">Requested</th>
              <th className="px-4 py-3">Assigned</th>
              <th className="px-4 py-3">Window</th>
              <th className="px-4 py-3">Status</th>
              {canReview && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  Loading transport bookings…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  No transport bookings found in your scope.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{row.reference}</div>
                    <div className="text-xs text-slate-500">{row.association_name}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.site_name} → {row.destination_name}</div>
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
                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                      {row.status.replace('_', ' ')}
                    </span>
                  </td>
                  {canReview && (
                    <td className="px-4 py-3 text-right">
                      {row.status === 'pending_review' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => decide(row.id, 'open')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 size={13} /> Open
                          </button>
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => decide(row.id, 'declined')}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <XCircle size={13} /> Decline
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Reviewed</span>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
