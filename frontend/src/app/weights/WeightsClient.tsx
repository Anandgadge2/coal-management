'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { QuantityField } from '@/components/QuantityField';
import { StatusBadge } from '@/components/StatusBadge';
import { formatTonnes, parseTonnesToKg } from '@/domain/format';

interface VisitRow {
  id: string;
  gateId: string;
  admittedAt: string;
  admittedSiteDay: string;
  reservedKg: number;
  slipRef: string | null;
  netKg: number | null;
  postedAt: string | null;
  exceptionReason: string | null;
  plate: string;
  buyerName: string;
}

export function WeightsClient({ initialVisits }: { initialVisits: VisitRow[] }) {
  const router = useRouter();
  const [visits, setVisits] = useState(initialVisits);
  const [selectedId, setSelectedId] = useState(
    initialVisits.find((v) => !v.postedAt)?.id ?? initialVisits[0]?.id ?? '',
  );
  const [slipRef, setSlipRef] = useState('');
  const [netTonnes, setNetTonnes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selected = visits.find((v) => v.id === selectedId) ?? null;
  const parsedNet = netTonnes.trim() ? parseTonnesToKg(netTonnes) : null;
  const returningKg =
    selected && parsedNet && parsedNet.ok
      ? Math.max(0, selected.reservedKg - parsedNet.kg)
      : null;
  const isExcess =
    selected && parsedNet && parsedNet.ok ? parsedNet.kg > selected.reservedKg : false;

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !parsedNet || !parsedNet.ok) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/visits/${selected.id}/weight`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ slipRef, netKg: parsedNet.kg }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not post weight.');
        return;
      }
      setVisits((prev) =>
        prev.map((v) =>
          v.id === selected.id
            ? {
                ...v,
                slipRef: data.slipRef,
                netKg: data.liftedKg,
                postedAt: new Date().toISOString(),
              }
            : v,
        ),
      );
      setNotice(
        `Posted slip ${data.slipRef}: lifted ${formatTonnes(data.liftedKg)}, returned ${formatTonnes(data.releasedHoldKg)} to free quota.`,
      );
      setSlipRef('');
      setNetTonnes('');
      router.refresh();
    } catch {
      setError('Network error posting weight.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">Admitted trucks</h2>
          <span className="text-xs text-[var(--muted)]">{visits.length} visits</span>
        </div>

        {visits.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--muted)]">
            No admitted trucks yet. Admit a vehicle at the gate first.
          </div>
        ) : (
          <div className="divide-y divide-[var(--line-soft)]">
            {visits.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setSelectedId(v.id);
                  setError(null);
                  setNotice(null);
                }}
                className={`w-full text-left p-5 flex items-center justify-between gap-4 hover:bg-[var(--canvas)] ${
                  v.id === selectedId ? 'bg-[var(--tint)]/40' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tracking-wide text-[var(--ink)]">{v.plate}</span>
                    <StatusBadge
                      label={
                        v.postedAt
                          ? 'Completed'
                          : v.exceptionReason
                            ? 'Exception'
                            : 'Awaiting slip'
                      }
                      tone={
                        v.postedAt ? 'success' : v.exceptionReason ? 'blocked' : 'caution'
                      }
                    />
                  </div>
                  <p className="text-xs text-[var(--muted)]">
                    {v.buyerName} · {v.gateId} · {v.admittedSiteDay}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums text-[var(--ink)]">
                    {formatTonnes(v.reservedKg)}
                  </p>
                  <p className="text-xs text-[var(--muted)]">reserved</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="lg:col-span-5">
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[var(--ink)]">Post weighbridge slip</h2>
          {!selected ? (
            <p className="text-sm text-[var(--muted)]">Select an admitted truck on the left.</p>
          ) : selected.postedAt ? (
            <div className="rounded-[12px] bg-[var(--canvas)] p-4 text-sm space-y-1">
              <p className="font-semibold text-[var(--ink)]">
                {selected.plate} · Slip {selected.slipRef}
              </p>
              <p className="text-xs text-[var(--muted)]">
                Lifted: {formatTonnes(selected.netKg ?? 0)} (posted)
              </p>
            </div>
          ) : (
            <form onSubmit={handlePost} className="space-y-4">
              <div className="rounded-[12px] bg-[var(--canvas)] p-4 text-xs space-y-1">
                <p className="font-semibold text-sm text-[var(--ink)]">{selected.plate}</p>
                <p className="text-[var(--muted)]">
                  Reserved hold: <strong>{formatTonnes(selected.reservedKg)}</strong>
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="wb-slip" className="block text-xs font-medium text-[var(--ink)]">
                  Weighbridge slip reference *
                </label>
                <input
                  id="wb-slip"
                  type="text"
                  required
                  value={slipRef}
                  onChange={(e) => setSlipRef(e.target.value)}
                  placeholder="e.g. WB-2026-0842"
                  className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
                />
              </div>

              <QuantityField
                label="Net coal weight"
                value={netTonnes}
                onChange={setNetTonnes}
                required
              />

              {parsedNet && parsedNet.ok ? (
                <dl className="rounded-[12px] border border-[var(--line-soft)] bg-[var(--canvas)] p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <dt className="text-[var(--muted)]">Reserved hold</dt>
                    <dd className="tabular-nums font-medium">{formatTonnes(selected.reservedKg)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--muted)]">Actual net</dt>
                    <dd className="tabular-nums font-medium">{formatTonnes(parsedNet.kg)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-[var(--line-soft)] pt-1.5">
                    <dt className="text-[var(--muted)]">
                      {isExcess ? 'Excess over hold' : 'Returning to free quota'}
                    </dt>
                    <dd
                      className={`tabular-nums font-semibold ${
                        isExcess ? 'text-[var(--blocked-fg)]' : 'text-[#14532D]'
                      }`}
                    >
                      {isExcess
                        ? `+${formatTonnes(parsedNet.kg - selected.reservedKg)} (exception)`
                        : formatTonnes(returningKg ?? 0)}
                    </dd>
                  </div>
                </dl>
              ) : null}

              {error ? (
                <p role="alert" className="rounded-[var(--radius-control)] bg-[var(--blocked-bg)] px-3 py-2 text-xs font-medium text-[var(--blocked-fg)]">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p role="status" className="rounded-[var(--radius-control)] bg-[#DCFCE7] px-3 py-2 text-xs font-medium text-[#14532D]">
                  {notice}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={saving || !parsedNet || !parsedNet.ok || !slipRef.trim()}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {saving ? 'Posting...' : 'Confirm & post weight'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
