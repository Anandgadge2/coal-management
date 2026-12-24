'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import type { ActorSession } from '@/server/auth';

export function GateArrivalClient({ actor }: { actor: ActorSession }) {
  const [assignments, setAssignments] = useState<Array<{ id: string; booking_ref: string; plate_no: string; adjusted_deadline: string }>>([]);
  const [assignmentId, setAssignmentId] = useState('');
  const [gateId, setGateId] = useState('GATE-ENTRY-1');
  const [observedPlate, setObservedPlate] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/v1/master-options')
      .then((r) => r.json())
      .then((d) => setAssignments(d.assignments ?? []))
      .catch(() => setError('Unable to load active assignments.'));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      const res = await fetch('/api/v1/gate/arrivals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignmentId, gateId, observedPlate }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Arrival logging failed.');
      setResult(`Outcome: ${data.outcome.toUpperCase()} — Observed at ${new Date(data.observedAt).toLocaleTimeString('en-IN')} vs deadline ${new Date(data.adjustedDeadline).toLocaleTimeString('en-IN')}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log arrival.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      actor={actor}
      title="Mine Gate Arrival Log"
      subtitle="Stamp physical reporting time immediately against the adjusted 30-minute deadline."
    >
      <form onSubmit={onSubmit} className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        {result && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{result}</div>}
        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</div>}

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Active Assignment *</label>
          <select required value={assignmentId} onChange={(e) => {
            setAssignmentId(e.target.value);
            const found = assignments.find((a) => a.id === e.target.value);
            if (found) setObservedPlate(found.plate_no);
          }} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
            <option value="">Select assignment…</option>
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.plate_no} · {a.booking_ref} (Due {new Date(a.adjusted_deadline).toLocaleTimeString('en-IN')})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Gate ID *</label>
          <input required value={gateId} onChange={(e) => setGateId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Observed Vehicle Plate *</label>
          <input required value={observedPlate} onChange={(e) => setObservedPlate(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm uppercase" />
        </div>

        <button disabled={busy} type="submit" className="h-11 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? 'Recording…' : 'Record Physical Arrival'}
        </button>
      </form>
    </AppShell>
  );
}
