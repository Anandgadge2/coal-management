'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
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
  const [items, setItems] = useState<ExRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch('/api/v1/exceptions').then((r) => r.json());
    if (res.code) setError(res.message);
    else setItems(res.items ?? []);
  }

  useEffect(() => {
    load().catch(() => setError('Unable to load exceptions.'));
  }, []);

  async function resolve(id: string) {
    const note = window.prompt('Enter supervisor resolution note:');
    if (!note?.trim()) return;
    const res = await fetch('/api/v1/exceptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, note }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.message || 'Resolution failed.');
    else await load();
  }

  const canResolve = ['supervisor', 'administrator'].includes(actor.membership.role);

  return (
    <AppShell actor={actor} title="Expiry & Operational Exceptions" subtitle="Supervisor review queue for excess weights, holds, and cutoff exceptions.">
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Trip</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">State</th>
              <th className="px-4 py-3">Opened</th>
              {canResolve && <th className="px-4 py-3 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No open operational exceptions.</td></tr>
            ) : items.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold">{r.trip_code || 'Allocation'}</td>
                <td className="px-4 py-3">{r.kind}</td>
                <td className="px-4 py-3 text-xs">{r.reason}</td>
                <td className="px-4 py-3 capitalize">{r.state}</td>
                <td className="px-4 py-3 text-xs">{new Date(r.created_at).toLocaleString('en-IN')}</td>
                {canResolve && (
                  <td className="px-4 py-3 text-right">
                    {r.state !== 'resolved' ? (
                      <button onClick={() => resolve(r.id)} className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">Resolve</button>
                    ) : <span className="text-xs text-slate-400">Resolved</span>}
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
