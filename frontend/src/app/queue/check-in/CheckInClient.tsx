'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import type { ActorSession } from '@/server/auth';

interface Opts {
  pools: Array<{ id: string; name: string }>;
  reportingPoints: Array<{ id: string; pool_id: string; name: string }>;
  vehicles: Array<{ id: string; plate_no: string; capacity_kg: string }>;
  drivers: Array<{ id: string; name: string }>;
  destinations: Array<{ id: string; name: string }>;
}

export function CheckInClient({ actor }: { actor: ActorSession }) {
  const router = useRouter();
  const [opts, setOpts] = useState<Opts>({ pools: [], reportingPoints: [], vehicles: [], drivers: [], destinations: [] });
  const [poolId, setPoolId] = useState('');
  const [pointId, setPointId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [d1, setD1] = useState('');
  const [d2, setD2] = useState('');
  const [d3, setD3] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/master-options')
      .then((r) => r.json())
      .then((d) => setOpts(d))
      .catch(() => setError('Unable to load master options.'));
  }, []);

  const filteredPoints = poolId ? opts.reportingPoints.filter((p) => p.pool_id === poolId) : opts.reportingPoints;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setReceipt(null);
    if (new Set([d1, d2, d3]).size !== 3 || !d1 || !d2 || !d3) {
      setError('Select 3 distinct destination preferences.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/v1/queue/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ poolId, pointId, vehicleId, driverId, destinationIds: [d1, d2, d3] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Check-in failed.');
      setReceipt(`Checked in! Immutable FIFO position: #${data.seq}`);
      setTimeout(() => router.push('/association/queue'), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      actor={actor}
      title="FIFO Truck Check-In"
      subtitle="Check in an available truck and driver with three distinct ranked destination preferences."
    >
      <form onSubmit={onSubmit} className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        {receipt && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{receipt}</div>}
        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</div>}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Queue Pool *</label>
            <select required value={poolId} onChange={(e) => { setPoolId(e.target.value); setPointId(''); }} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
              <option value="">Select pool…</option>
              {opts.pools.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Reporting Point *</label>
            <select required value={pointId} onChange={(e) => setPointId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
              <option value="">Select point…</option>
              {filteredPoints.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Vehicle *</label>
            <select required value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
              <option value="">Select vehicle…</option>
              {opts.vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate_no} ({(Number(v.capacity_kg) / 1000).toFixed(1)} t)</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Driver *</label>
            <select required value={driverId} onChange={(e) => setDriverId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
              <option value="">Select driver…</option>
              {opts.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-3">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Ranked Destination Preferences (Must Be Distinct)</p>
          {[
            { label: 'Rank 1 *', val: d1, set: setD1 },
            { label: 'Rank 2 *', val: d2, set: setD2 },
            { label: 'Rank 3 *', val: d3, set: setD3 },
          ].map((slot) => (
            <div key={slot.label}>
              <label className="mb-1 block text-xs font-semibold text-slate-700">{slot.label}</label>
              <select required value={slot.val} onChange={(e) => slot.set(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
                <option value="">Select destination…</option>
                {opts.destinations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          ))}
        </div>

        <button disabled={busy} type="submit" className="inline-flex h-11 items-center rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60">
          {busy ? 'Checking in…' : 'Confirm Presence & Join Queue'}
        </button>
      </form>
    </AppShell>
  );
}
