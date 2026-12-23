'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { formatTonnesFixed } from '@/domain/format';

interface LiftingRow {
  allocationId: string;
  buyerName: string;
  siteName: string;
  serviceDay: string;
  releasedKg: number;
  heldKg: number;
  liftedKg: number;
  expiredKg: number;
  freeKg: number;
}

interface GateRow {
  id: string;
  plate: string;
  admittedSiteDay: string;
  reservedKg: number;
  slipRef: string | null;
  netKg: number | null;
  postedAt: string | null;
  exceptionReason: string | null;
}

export function ReportsClient({
  isBuyer,
  asOf,
  isReconciled,
  liftingRows,
  gateRows,
}: {
  isBuyer: boolean;
  asOf: string;
  isReconciled: boolean;
  liftingRows: LiftingRow[];
  gateRows: GateRow[];
}) {
  const [tab, setTab] = useState<'lifting' | 'gate'>('lifting');
  const [fromDay, setFromDay] = useState('');
  const [toDay, setToDay] = useState('');

  const [plate, search] = useState('');
  const visits = gateRows.filter((g) =>
    (g.plate + ' ' + (g.slipRef ?? ''))
      .toLowerCase()
      .includes(plate.trim().toLowerCase()),
  );
  const filteredLifting = liftingRows.filter((r) => {
    if (fromDay && r.serviceDay < fromDay) return false;
    if (toDay && r.serviceDay > toDay) return false;
    return true;
  });

  const totals = filteredLifting.reduce(
    (acc, r) => ({
      releasedKg: acc.releasedKg + r.releasedKg,
      heldKg: acc.heldKg + r.heldKg,
      liftedKg: acc.liftedKg + r.liftedKg,
      expiredKg: acc.expiredKg + r.expiredKg,
      freeKg: acc.freeKg + r.freeKg,
    }),
    { releasedKg: 0, heldKg: 0, liftedKg: 0, expiredKg: 0, freeKg: 0 },
  );

  const metrics = {
    releasedKg: 'Released',
    heldKg: 'Held',
    liftedKg: 'Lifted',
    expiredKg: 'Expired',
    freeKg: 'Closing free',
  };
  type Metric = keyof typeof metrics;
  const [metric, pick] = useState<Metric | null>(null);
  const records = metric
    ? filteredLifting.filter((row) => row[metric] !== 0)
    : filteredLifting;
  const csvUrl = `/api/v1/reports/lifting?format=csv${fromDay ? `&from=${fromDay}` : ''}${toDay ? `&to=${toDay}` : ''}`;

  return (
    <div className="space-y-6">
      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[var(--ink)]">
              Ledger reconciliation
            </span>
            <StatusBadge
              label={isReconciled ? 'Matched' : 'Discrepancy'}
              tone={isReconciled ? 'success' : 'blocked'}
            />
          </div>
          <p className="text-xs text-[var(--muted)]">
            Snapshot as of{' '}
            {new Date(asOf).toLocaleString('en-IN', {
              timeZone: 'Asia/Kolkata',
            })}{' '}
            IST
          </p>
        </div>

        <a
          href={csvUrl}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
        >
          <Download className="h-4 w-4" />
          <span>Export lifting CSV</span>
        </a>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-1">
          <button
            type="button"
            onClick={() => setTab('lifting')}
            className={`min-h-[36px] rounded-[6px] px-3 text-xs font-medium ${
              tab === 'lifting'
                ? 'bg-[var(--tint)] text-[var(--accent)]'
                : 'text-[var(--muted)]'
            }`}
          >
            Lifting statement
          </button>
          {!isBuyer ? (
            <button
              type="button"
              onClick={() => setTab('gate')}
              className={`min-h-[36px] rounded-[6px] px-3 text-xs font-medium ${
                tab === 'gate'
                  ? 'bg-[var(--tint)] text-[var(--accent)]'
                  : 'text-[var(--muted)]'
              }`}
            >
              Gate register ({gateRows.length})
            </button>
          ) : null}
        </div>

        {tab === 'lifting' ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(fromDay || toDay) && (
              <button
                className="underline"
                onClick={() => {
                  setFromDay('');
                  setToDay('');
                }}
              >
                Clear dates
              </button>
            )}
            <label htmlFor="rep-from" className="text-[var(--muted)]">
              From
            </label>
            <input
              id="rep-from"
              max={toDay || undefined}
              type="date"
              value={fromDay}
              onChange={(e) => setFromDay(e.target.value)}
              className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-2.5"
            />
            <label htmlFor="rep-to" className="text-[var(--muted)]">
              To
            </label>
            <input
              id="rep-to"
              min={fromDay || undefined}
              type="date"
              value={toDay}
              onChange={(e) => setToDay(e.target.value)}
              className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-2.5"
            />
          </div>
        ) : null}
      </div>

      {tab === 'lifting' ? (
        <div className="space-y-4">
          {/* 6-Card Premium Tinted KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
            {(Object.keys(metrics) as Metric[]).map((key) => {
              const active = metric === key;
              const toneMap: Record<Metric, string> = {
                releasedKg: 'kpi-blue',
                heldKg: 'kpi-amber',
                liftedKg: 'kpi-teal',
                expiredKg: 'kpi-rose',
                freeKg: 'kpi-slate',
              };
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => pick(active ? null : key)}
                  className={`kpi-card ${toneMap[key]} p-3.5 sm:p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                    active ? 'ring-2 ring-emerald-600' : ''
                  }`}
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {metrics[key]}
                  </p>
                  <p className="mt-2 font-mono text-lg sm:text-xl font-bold text-slate-950 tabular-nums">
                    {formatTonnesFixed(totals[key])}
                  </p>
                </button>
              );
            })}
            <div className="kpi-card kpi-emerald p-3.5 sm:p-4 text-left">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                Fulfillment
              </p>
              <p className="mt-2 font-mono text-lg sm:text-xl font-bold text-emerald-950 tabular-nums">
                {totals.releasedKg > 0
                  ? `${((totals.liftedKg / totals.releasedKg) * 100).toFixed(1)}%`
                  : '0.0%'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          {metric && (
            <div className="tools">
              <span>
                {records.length} rows with {metrics[metric].toLowerCase()}{' '}
                tonnes. Export includes all rows in the date range.
              </span>
              <button className="underline" onClick={() => pick(null)}>
                Show all
              </button>
            </div>
          )}
          {records.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--muted)]">
              No ledger entries match these filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--line-soft)] text-xs text-[var(--muted)]">
                    <th className="py-3 px-4 font-medium">Service day</th>
                    <th className="py-3 px-4 font-medium">Buyer</th>
                    <th className="py-3 px-4 font-medium text-right">
                      Released
                    </th>
                    <th className="py-3 px-4 font-medium text-right">Held</th>
                    <th className="py-3 px-4 font-medium text-right">Lifted</th>
                    <th className="py-3 px-4 font-medium text-right">
                      Expired
                    </th>
                    <th className="py-3 px-4 font-medium text-right">
                      Closing free
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line-soft)]">
                  {records.map((r, idx) => (
                    <tr key={`${r.allocationId}-${r.serviceDay}-${idx}`}>
                      <td
                        data-label="Service day"
                        className="py-2.5 px-4 tabular-nums font-medium"
                      >
                        {r.serviceDay}
                      </td>
                      <td data-label="Buyer" className="py-2.5 px-4">
                        {r.buyerName}
                      </td>
                      <td
                        data-label="Released"
                        className="py-2.5 px-4 tabular-nums text-right"
                      >
                        {formatTonnesFixed(r.releasedKg)}
                      </td>
                      <td
                        data-label="Held"
                        className="py-2.5 px-4 tabular-nums text-right"
                      >
                        {formatTonnesFixed(r.heldKg)}
                      </td>
                      <td
                        data-label="Lifted"
                        className="py-2.5 px-4 tabular-nums text-right"
                      >
                        {formatTonnesFixed(r.liftedKg)}
                      </td>
                      <td
                        data-label="Expired"
                        className="py-2.5 px-4 tabular-nums text-right"
                      >
                        {formatTonnesFixed(r.expiredKg)}
                      </td>
                      <td
                        data-label="Closing free"
                        className="py-2.5 px-4 tabular-nums text-right font-semibold"
                      >
                        {formatTonnesFixed(r.freeKg)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </div>
      ) : (
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
          <div className="tools">
            <h2>Latest 50 visits</h2>
            <label className="field">
              <input
                placeholder="Vehicle plate or slip"
                type="search"
                aria-label="Filter gate visits"
                value={plate}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          </div>
          {visits.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--muted)]">
              No matching gate visits.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--line-soft)] text-xs text-[var(--muted)]">
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Plate</th>
                    <th className="py-3 px-4 font-medium text-right">
                      Planned
                    </th>
                    <th className="py-3 px-4 font-medium">Slip</th>
                    <th className="py-3 px-4 font-medium text-right">Net</th>
                    <th className="py-3 px-4 font-medium">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line-soft)]">
                  {visits.map((g) => (
                    <tr key={g.id}>
                      <td
                        data-label="Date"
                        className="py-2.5 px-4 tabular-nums"
                      >
                        {g.admittedSiteDay}
                      </td>
                      <td
                        data-label="Plate"
                        className="py-2.5 px-4 font-semibold"
                      >
                        {g.plate}
                      </td>
                      <td
                        data-label="Planned"
                        className="py-2.5 px-4 tabular-nums text-right"
                      >
                        {formatTonnesFixed(g.reservedKg)}
                      </td>
                      <td
                        data-label="Slip"
                        className="py-2.5 px-4 font-mono text-xs"
                      >
                        {g.slipRef || '—'}
                      </td>
                      <td
                        data-label="Net"
                        className="py-2.5 px-4 tabular-nums text-right"
                      >
                        {g.netKg ? formatTonnesFixed(g.netKg) : '—'}
                      </td>
                      <td data-label="Result" className="py-2.5 px-4">
                        <StatusBadge
                          label={
                            g.postedAt
                              ? 'Posted'
                              : g.exceptionReason
                                ? 'Exception'
                                : 'Open hold'
                          }
                          tone={
                            g.postedAt
                              ? 'success'
                              : g.exceptionReason
                                ? 'blocked'
                                : 'caution'
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
