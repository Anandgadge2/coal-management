'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import type { ActorSession } from '@/server/auth';

interface DestRow {
  id: string;
  name: string;
  buyer_name: string;
  address: string;
  district_code: string | null;
  active: boolean;
}

export function DestinationsClient({ actor }: { actor: ActorSession }) {
  const [items, setItems] = useState<DestRow[]>([]);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [districtCode, setDistrictCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canCreate = ['buyer', 'supervisor', 'administrator'].includes(actor.membership.role);

  async function load() {
    const res = await fetch('/api/v1/destinations').then((r) => r.json());
    setItems(res.items ?? []);
  }

  useEffect(() => {
    load().catch(() => setError('Unable to load destinations.'));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/destinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, address, districtCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to save destination.');
      setName('');
      setAddress('');
      setDistrictCode('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell actor={actor} title="Delivery Destinations" subtitle="Buyer-controlled power plants and unloading yards.">
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      {canCreate && (
        <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Plant / destination name" className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
          <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Full address" className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
          <input value={districtCode} onChange={(e) => setDistrictCode(e.target.value)} placeholder="District code (e.g. OD-ANGUL)" className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase" />
          <button disabled={busy} type="submit" className="h-10 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? 'Saving…' : 'Add Destination'}
          </button>
        </form>
      )}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Buyer</th>
              <th className="px-4 py-3">Address</th>
              <th className="px-4 py-3">District</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No destinations added yet.</td></tr>
            ) : items.map((d) => (
              <tr key={d.id}>
                <td className="px-4 py-3 font-semibold">{d.name}</td>
                <td className="px-4 py-3">{d.buyer_name}</td>
                <td className="px-4 py-3 text-xs">{d.address}</td>
                <td className="px-4 py-3 text-xs">{d.district_code || '—'}</td>
                <td className="px-4 py-3">{d.active ? 'Active' : 'Inactive'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
