'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import type { ActorSession } from '@/server/auth';

interface DelayRow {
  id: string;
  booking_ref: string;
  plate_no: string;
  type: string;
  starts_at: string;
  ends_at: string;
  reason: string;
  state: string;
  adjusted_deadline: string;
}

export function DelaysClient({ actor }: { actor: ActorSession }) {
  const [items, setItems] = useState<DelayRow[]>([]);
  const [assignments, setAssignments] = useState<Array<{ id: string; booking_ref: string; plate_no: string }>>([]);
  const [assignmentId, setAssignmentId] = useState('');
  const [type, setType] = useState<'traffic' | 'system_outage' | 'gate_block'>('traffic');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canDecide = ['supervisor', 'administrator'].includes(actor.membership.role);

  async function load() {
    const [dRes, oRes] = await Promise.all([
      fetch('/api/v1/delays').then((r) => r.json()),
      fetch('/api/v1/master-options').then((r) => r.json()),
    ]);
    setItems(dRes.items ?? []);
    setAssignments(oRes.assignments ?? []);
  }

  useEffect(() => {
    load().catch(() => setError('Unable to load delay exceptions.'));
  }, []);

  async function submitDelay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/assignments/${assignmentId}/delays`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(), reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to submit delay.');
      setReason('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed.');
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, decision: 'approved' | 'rejected') {
    const res = await fetch(`/api/v1/delays/${id}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.message || 'Decision failed.');
      return;
    }
    await load();
  }

  return (
    <AppShell
      actor={actor}
      title="Delay Exceptions"
      subtitle="Submit traffic or outage intervals. Overlapping approved delays are merged without double counting."
    >
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <form onSubmit={submitDelay} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
        <select required value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">Select assignment…</option>
          {assignments.map((a) => <option key={a.id} value={a.id}>{a.plate_no} · {a.booking_ref}</option>)}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value as 'traffic' | 'system_outage' | 'gate_block')} className="h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="traffic">Traffic delay</option>
          <option value="system_outage">System outage</option>
          <option value="gate_block">Gate block</option>
        </select>
        <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason / evidence note" className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
        <input required type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
        <input required type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
        <button disabled={busy} type="submit" className="h-10 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? 'Submitting…' : 'Submit Delay Request'}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Vehicle / Booking</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Interval</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Status</th>
              {canDecide && <th className="px-4 py-3 text-right">Review</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No delay exceptions submitted yet.</td></tr>
            ) : items.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-medium">{r.plate_no} · {r.booking_ref}</td>
                <td className="px-4 py-3 capitalize">{r.type.replace('_', ' ')}</td>
                <td className="px-4 py-3 text-xs">{new Date(r.starts_at).toLocaleTimeString('en-IN')} – {new Date(r.ends_at).toLocaleTimeString('en-IN')}</td>
                <td className="px-4 py-3 text-xs">{r.reason}</td>
                <td className="px-4 py-3 capitalize">{r.state}</td>
                {canDecide && (
                  <td className="px-4 py-3 text-right">
                    {r.state === 'pending' ? (
                      <div className="inline-flex gap-2">
                        <button onClick={() => decide(r.id, 'approved')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white">Approve</button>
                        <button onClick={() => decide(r.id, 'rejected')} className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 border border-rose-200">Reject</button>
                      </div>
                    ) : <span className="text-xs text-slate-400">Reviewed</span>}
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
