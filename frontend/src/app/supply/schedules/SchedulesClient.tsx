'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import type { ActorSession } from '@/server/auth';

interface ScheduleRow {
  id: string;
  site_name: string;
  grade_code: string;
  month: string;
  scheduled_kg: string;
  auction_kg: string;
  status: string;
}

export function SchedulesClient({ actor }: { actor: ActorSession }) {
  const [items, setItems] = useState<ScheduleRow[]>([]);
  const [sites, setSites] = useState<Array<{ id: string; name: string }>>([]);
  const [siteId, setSiteId] = useState('');
  const [gradeCode, setGradeCode] = useState('G10');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [tonnes, setTonnes] = useState('5000');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canWrite = ['supplier_officer', 'supervisor', 'administrator'].includes(actor.membership.role);

  async function load() {
    const [sRes, oRes] = await Promise.all([
      fetch('/api/v1/schedules').then((r) => r.json()),
      fetch('/api/v1/master-options').then((r) => r.json()),
    ]);
    setItems(sRes.items ?? []);
    setSites(oRes.sites ?? []);
  }

  useEffect(() => {
    load().catch(() => setError('Unable to load monthly schedules.'));
  }, []);

  async function createSchedule(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteId, gradeCode, month, scheduledKg: Math.round(Number(tonnes) * 1000) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create schedule.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save schedule.');
    } finally {
      setBusy(false);
    }
  }

  async function addAward(scheduleId: string) {
    const awardRef = window.prompt('E-auction award reference (unique):');
    if (!awardRef?.trim()) return;
    const awardTonnes = window.prompt('Incremental e-auction quantity (tonnes):', '500');
    if (!awardTonnes || Number(awardTonnes) <= 0) return;
    const res = await fetch(`/api/v1/schedules/${scheduleId}/awards`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ awardRef, kg: Math.round(Number(awardTonnes) * 1000), incremental: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.message || 'Failed to add e-auction award.');
      return;
    }
    await load();
  }

  return (
    <AppShell
      actor={actor}
      title="Monthly Supply Schedules"
      subtitle="Site-level monthly coal schedules and incremental e-auction awards."
    >
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      {canWrite && (
        <form onSubmit={createSchedule} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
          <select required value={siteId} onChange={(e) => setSiteId(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm">
            <option value="">Select site…</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input required value={gradeCode} onChange={(e) => setGradeCode(e.target.value)} placeholder="Grade (e.g. G10)" className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
          <input required type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
          <input required type="number" min="1" step="0.001" value={tonnes} onChange={(e) => setTonnes(e.target.value)} placeholder="Tonnes" className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
          <button disabled={busy} type="submit" className="h-10 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? 'Saving…' : 'Publish Schedule'}
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Month</th>
              <th className="px-4 py-3">Site</th>
              <th className="px-4 py-3">Grade</th>
              <th className="px-4 py-3">Scheduled</th>
              <th className="px-4 py-3">E-Auction</th>
              <th className="px-4 py-3">Status</th>
              {canWrite && <th className="px-4 py-3 text-right">Awards</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">No monthly schedules published yet.</td></tr>
            ) : items.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold tabular-nums">{r.month}</td>
                <td className="px-4 py-3">{r.site_name}</td>
                <td className="px-4 py-3">{r.grade_code}</td>
                <td className="px-4 py-3 tabular-nums">{(Number(r.scheduled_kg) / 1000).toFixed(3)} t</td>
                <td className="px-4 py-3 tabular-nums">{(Number(r.auction_kg) / 1000).toFixed(3)} t</td>
                <td className="px-4 py-3 capitalize">{r.status}</td>
                {canWrite && (
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => addAward(r.id)} className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                      + Add E-Auction
                    </button>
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
