'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import type { ActorSession } from '@/server/auth';

interface Opts {
  allocations: Array<{ id: string; approved_kg: string; site_name: string }>;
  associations: Array<{ id: string; name: string }>;
  destinations: Array<{ id: string; name: string }>;
}

export function TransportNewClient({ actor }: { actor: ActorSession }) {
  const router = useRouter();
  const [opts, setOpts] = useState<Opts>({ allocations: [], associations: [], destinations: [] });
  const [allocationId, setAllocationId] = useState('');
  const [associationOrgId, setAssociationOrgId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [tonnes, setTonnes] = useState('100');
  const [payloadTonnes, setPayloadTonnes] = useState('25');
  const [fromDay, setFromDay] = useState(new Date().toISOString().slice(0, 10));
  const [toDay, setToDay] = useState(new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10));
  const [contactRef, setContactRef] = useState('');
  const [instructions, setInstructions] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/master-options')
      .then((r) => r.json())
      .then((d) => setOpts(d))
      .catch(() => setError('Unable to load master options.'));
  }, []);

  const totalKg = Math.round(Number(tonnes || 0) * 1000);
  const payloadKg = Math.round(Number(payloadTonnes || 25) * 1000);
  const estTrips = totalKg > 0 && payloadKg > 0 ? Math.ceil(totalKg / payloadKg) : 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/transport-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          allocationId,
          associationOrgId,
          destinationId,
          requestedKg: totalKg,
          preferredPayloadKg: payloadKg,
          fromDay,
          toDay,
          contactRef,
          instructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create booking.');
      router.push('/transport/bookings');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit booking.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      actor={actor}
      title="Book Transport"
      subtitle="Submit transport demand against an approved allocation for Association review and FIFO matching."
    >
      <form onSubmit={onSubmit} className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Approved Allocation *</label>
          <select required value={allocationId} onChange={(e) => setAllocationId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
            <option value="">Select allocation…</option>
            {opts.allocations.map((a) => (
              <option key={a.id} value={a.id}>
                {a.site_name} — {(Number(a.approved_kg) / 1000).toFixed(3)} t
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Association *</label>
            <select required value={associationOrgId} onChange={(e) => setAssociationOrgId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
              <option value="">Select association…</option>
              {opts.associations.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Destination *</label>
            <select required value={destinationId} onChange={(e) => setDestinationId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
              <option value="">Select destination…</option>
              {opts.destinations.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Requested Tonnes *</label>
            <input required type="number" step="0.001" min="0.001" value={tonnes} onChange={(e) => setTonnes(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Preferred Payload (t)</label>
            <input type="number" step="0.001" min="1" value={payloadTonnes} onChange={(e) => setPayloadTonnes(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          </div>
        </div>

        <div className="rounded-xl bg-indigo-50 px-4 py-2.5 text-sm font-medium text-indigo-900">
          Estimated trips: <strong>{estTrips}</strong> ({totalKg.toLocaleString('en-IN')} kg total)
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">From Date *</label>
            <input required type="date" value={fromDay} onChange={(e) => setFromDay(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">To Date *</label>
            <input required type="date" value={toDay} onChange={(e) => setToDay(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Contact Reference *</label>
          <input required value={contactRef} onChange={(e) => setContactRef(e.target.value)} placeholder="+91 98XXXXXXXX or site coordinator" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Instructions</label>
          <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={3} className="w-full rounded-xl border border-slate-200 p-3 text-sm" />
        </div>

        <button disabled={busy} type="submit" className="inline-flex h-11 items-center rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60">
          {busy ? 'Submitting…' : 'Submit Transport Booking'}
        </button>
      </form>
    </AppShell>
  );
}
