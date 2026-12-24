'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import type { ActorSession } from '@/server/auth';

interface AuditRow {
  id: string;
  action: string;
  record_type: string;
  record_id: string;
  actor_name: string | null;
  org_name: string | null;
  created_at: string;
}

export function AuditClient({ actor }: { actor: ActorSession }) {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function load(q = '') {
    const res = await fetch(`/api/v1/audit${q ? `?action=${encodeURIComponent(q)}` : ''}`).then((r) => r.json());
    if (res.code) setError(res.message);
    else setItems(res.items ?? []);
  }

  useEffect(() => {
    load().catch(() => setError('Unable to load audit log.'));
  }, []);

  return (
    <AppShell actor={actor} title="Audit History" subtitle="Immutable, redacted record of sensitive reads, approvals, and state changes.">
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      <div className="flex gap-2">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by action (e.g. auth.login)" className="h-10 w-72 rounded-xl border border-slate-200 bg-white px-3 text-sm" />
        <button onClick={() => load(filter)} className="h-10 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white">Filter</button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Record</th>
              <th className="px-4 py-3">Organisation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No audit records found.</td></tr>
            ) : items.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 text-xs tabular-nums">{new Date(r.created_at).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3">{r.actor_name || 'System'}</td>
                <td className="px-4 py-3 font-mono text-xs font-semibold">{r.action}</td>
                <td className="px-4 py-3 text-xs">{r.record_type}:{String(r.record_id).slice(0, 8)}</td>
                <td className="px-4 py-3 text-xs">{r.org_name || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
