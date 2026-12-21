'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StatusBadge } from '@/components/StatusBadge';
import { summarizeAllocation } from '@/domain/quota';
import { formatTonnes } from '@/domain/format';
import type {
  AllocationSummary,
  BucketInput,
  PolicyVersion,
} from '@/domain/types';

export function AllocationClient({
  allocationId,
  canNominate,
  startDay,
  endDay,
  policyVersion,
  summary,
  buckets,
  carriers,
  initialNominations,
}: {
  allocationId: string;
  canNominate: boolean;
  startDay: string;
  endDay: string;
  policyVersion: PolicyVersion;
  summary: AllocationSummary;
  buckets: BucketInput[];
  carriers: Array<{ id: string; name: string }>;
  initialNominations: Array<{
    id: string;
    carrierName: string;
    validFrom: string;
    validTo: string;
    active: boolean;
  }>;
}) {
  const labels = {
    approvedKg: 'Approved',
    heldKg: 'Held at gate',
    liftedKg: 'Lifted',
    expiredKg: 'Expired',
    futureKg: 'Future',
    freeKg: 'Free',
  };
  type Balance = keyof typeof labels;
  const [balance, choose] = useState<Balance | null>(null);
  const rows = balance
    ? buckets.filter(
        (b) => summarizeAllocation([b], summary.asOfDay)[balance] > 0,
      )
    : buckets;
  const router = useRouter();
  const [nominations, setNominations] = useState(initialNominations);
  const [carrierId, setCarrierId] = useState(carriers[0]?.id ?? '');
  const [validFrom, setValidFrom] = useState(startDay);
  const [validTo, setValidTo] = useState(endDay);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleNominate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/v1/allocations/${allocationId}/nominations`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': crypto.randomUUID(),
          },
          body: JSON.stringify({ carrierId, validFrom, validTo }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Nomination failed.');
        return;
      }
      const carrierName =
        carriers.find((c) => c.id === carrierId)?.name ?? 'Transporter';
      setNominations((prev) => [
        {
          id: data.nominationId,
          carrierName,
          validFrom,
          validTo,
          active: true,
        },
        ...prev,
      ]);
      setNotice(`Nominated ${carrierName} for ${validFrom} to ${validTo}.`);
      router.refresh();
    } catch {
      setError('Network error nominating transporter.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Deep ink hero: "How much can I lift today?" */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 hero-ink-panel rounded-[var(--radius)] p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#C7CADB]">
              How much can I lift today? ({summary.asOfDay} IST)
            </span>
            {summary.frozenByMidnightVisit ? (
              <StatusBadge
                label="Frozen · midnight visit open"
                tone="blocked"
              />
            ) : (
              <StatusBadge label={policyVersion} tone="accent" />
            )}
          </div>

          <div>
            <p className="text-[48px] sm:text-[52px] leading-[56px] font-semibold tabular-nums text-white">
              {formatTonnes(summary.freeKg)}
            </p>
            <p className="mt-2 text-xs text-[#C7CADB]">
              {summary.freeKg === 0
                ? 'Zero balance available today — check expired or held buckets below.'
                : `Available from active ${policyVersion === 'rolling_3d_v1' ? 'rolling 3-day' : 'fixed 3-day'} quota buckets.`}
            </p>
          </div>

          <div className="metrics">
            {(Object.keys(labels) as Balance[]).map((key) => (
              <button
                key={key}
                aria-pressed={balance === key}
                onClick={() => {
                  choose(key);
                  requestAnimationFrame(() =>
                    document.getElementById('quota')?.scrollIntoView(),
                  );
                }}
              >
                {labels[key]}
                <strong>{formatTonnes(summary[key])}</strong>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Transporter nomination
          </h2>
          {canNominate ? (
            <form onSubmit={handleNominate} className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="nom-carrier"
                  className="block text-xs font-medium text-[var(--ink)]"
                >
                  Transporter
                </label>
                <select
                  id="nom-carrier"
                  value={carrierId}
                  onChange={(e) => setCarrierId(e.target.value)}
                  className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
                >
                  {carriers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label
                    htmlFor="nom-from"
                    className="block text-xs font-medium text-[var(--ink)]"
                  >
                    Valid from
                  </label>
                  <input
                    id="nom-from"
                    type="date"
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className="w-full min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] px-2.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="nom-to"
                    className="block text-xs font-medium text-[var(--ink)]"
                  >
                    Valid to
                  </label>
                  <input
                    id="nom-to"
                    type="date"
                    value={validTo}
                    onChange={(e) => setValidTo(e.target.value)}
                    className="w-full min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] px-2.5 text-xs"
                  />
                </div>
              </div>
              {error ? (
                <p role="alert" className="text-xs text-[var(--blocked-fg)]">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p role="status" className="text-xs text-[#14532D]">
                  {notice}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {saving ? 'Nominating...' : 'Nominate transporter'}
              </button>
            </form>
          ) : (
            <p className="text-xs text-[var(--muted)]">
              Only the buyer organisation can nominate transporters against this
              allocation.
            </p>
          )}

          {nominations.length > 0 ? (
            <div className="border-t border-[var(--line-soft)] pt-3 space-y-2">
              <p className="text-xs font-medium text-[var(--muted)]">
                Active nominations
              </p>
              {nominations.map((n) => (
                <div
                  key={n.id}
                  className="text-xs flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-[var(--ink)] truncate">
                    {n.carrierName}
                  </span>
                  <span className="text-[var(--muted)] tabular-nums shrink-0">
                    {n.validFrom} → {n.validTo}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Daily Quota Buckets */}
      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 id="quota" className="text-base font-semibold text-[var(--ink)]">
            Daily quota buckets
          </h2>
          <span className="text-xs text-[var(--muted)]">
            Identity check: Approved = Future + Free + Held + Lifted + Expired
          </span>
        </div>
        {balance && (
          <div className="tools">
            {rows.length} days · {labels[balance]}{' '}
            <button className="underline" onClick={() => choose(null)}>
              Show all
            </button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--line-soft)] text-xs text-[var(--muted)] bg-[var(--canvas)]/60">
                <th className="py-3 px-4 font-medium">Service day</th>
                <th className="py-3 px-4 font-medium">Expires on</th>
                <th className="py-3 px-4 font-medium text-right">Released</th>
                <th className="py-3 px-4 font-medium text-right">Held</th>
                <th className="py-3 px-4 font-medium text-right">Lifted</th>
                <th className="py-3 px-4 font-medium text-right">
                  Free / Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line-soft)]">
              {rows.map((b) => {
                const residual =
                  b.releasedKg - b.heldKg - b.liftedKg - b.expiredKg;
                const isFuture = summary.asOfDay < b.serviceDay;
                const isExpired = summary.asOfDay >= b.expiresOn;
                return (
                  <tr
                    key={b.id}
                    className={
                      b.serviceDay === summary.asOfDay
                        ? 'bg-[var(--tint)]/35'
                        : ''
                    }
                  >
                    <td
                      data-label="Service day"
                      className="py-3 px-4 tabular-nums font-medium text-[var(--ink)]"
                    >
                      {b.serviceDay}
                      {b.serviceDay === summary.asOfDay ? ' (Today)' : ''}
                    </td>
                    <td
                      data-label="Expires on"
                      className="py-3 px-4 tabular-nums text-[var(--muted)]"
                    >
                      {b.expiresOn}
                    </td>
                    <td
                      data-label="Released"
                      className="py-3 px-4 tabular-nums text-right"
                    >
                      {formatTonnes(b.releasedKg)}
                    </td>
                    <td
                      data-label="Held"
                      className="py-3 px-4 tabular-nums text-right"
                    >
                      {formatTonnes(b.heldKg)}
                    </td>
                    <td
                      data-label="Lifted"
                      className="py-3 px-4 tabular-nums text-right"
                    >
                      {formatTonnes(b.liftedKg)}
                    </td>
                    <td
                      data-label="Free / Status"
                      className="py-3 px-4 tabular-nums text-right"
                    >
                      {isFuture ? (
                        <StatusBadge label="Future" tone="neutral" />
                      ) : isExpired ? (
                        <span className="text-xs text-[var(--blocked-fg)]">
                          {residual > 0
                            ? `${formatTonnes(residual)} expired at midnight`
                            : 'Expired'}
                        </span>
                      ) : (
                        <span className="font-semibold text-[var(--ink)]">
                          {formatTonnes(residual)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
