'use client';

import React, { useMemo, useState } from 'react';
import { Download, Search, Layers, Clock3, CircleCheck, AlertTriangle, Boxes, TrendingUp } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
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
  const [buyerSearch, setBuyerSearch] = useState('');
  const [plate, search] = useState('');

  const metrics = {
    releasedKg: 'Released',
    heldKg: 'Held',
    liftedKg: 'Lifted',
    expiredKg: 'Expired',
    freeKg: 'Closing free',
  };
  type Metric = keyof typeof metrics;
  const [metric, pick] = useState<Metric | null>(null);

  const filteredLifting = useMemo(() => {
    const q = buyerSearch.trim().toLowerCase();
    return liftingRows.filter((r) => {
      if (fromDay && r.serviceDay < fromDay) return false;
      if (toDay && r.serviceDay > toDay) return false;
      if (q && !`${r.buyerName} ${r.siteName} ${r.serviceDay}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [liftingRows, fromDay, toDay, buyerSearch]);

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

  const records = metric
    ? filteredLifting.filter((row) => row[metric] !== 0)
    : filteredLifting;

  const visits = useMemo(
    () =>
      gateRows.filter((g) =>
        `${g.plate} ${g.slipRef ?? ''} ${g.admittedSiteDay}`
          .toLowerCase()
          .includes(plate.trim().toLowerCase()),
      ),
    [gateRows, plate],
  );

  const liftingColumns: ColumnDef<LiftingRow>[] = [
    {
      key: 'serviceDay',
      label: 'Service day',
      sortValue: (r) => r.serviceDay,
      render: (r) => <span className="font-mono font-semibold text-slate-900 tabular-nums">{r.serviceDay}</span>,
    },
    {
      key: 'buyerName',
      label: 'Buyer',
      sortValue: (r) => r.buyerName,
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.buyerName}</p>
          <p className="text-[11px] text-slate-500">{r.siteName}</p>
        </div>
      ),
    },
    {
      key: 'releasedKg',
      label: 'Released',
      align: 'right',
      sortValue: (r) => r.releasedKg,
      render: (r) => <span className="font-mono tabular-nums">{formatTonnesFixed(r.releasedKg)}</span>,
    },
    {
      key: 'heldKg',
      label: 'Held',
      align: 'right',
      sortValue: (r) => r.heldKg,
      render: (r) => <span className="font-mono tabular-nums text-amber-800">{formatTonnesFixed(r.heldKg)}</span>,
    },
    {
      key: 'liftedKg',
      label: 'Lifted',
      align: 'right',
      sortValue: (r) => r.liftedKg,
      render: (r) => <span className="font-mono tabular-nums text-teal-800 font-semibold">{formatTonnesFixed(r.liftedKg)}</span>,
    },
    {
      key: 'expiredKg',
      label: 'Expired',
      align: 'right',
      sortValue: (r) => r.expiredKg,
      render: (r) => <span className="font-mono tabular-nums text-rose-700">{formatTonnesFixed(r.expiredKg)}</span>,
    },
    {
      key: 'freeKg',
      label: 'Closing free',
      align: 'right',
      sortValue: (r) => r.freeKg,
      render: (r) => <span className="font-mono tabular-nums font-bold text-slate-950">{formatTonnesFixed(r.freeKg)}</span>,
    },
  ];

  const gateColumns: ColumnDef<GateRow>[] = [
    {
      key: 'admittedSiteDay',
      label: 'Date',
      sortValue: (r) => r.admittedSiteDay,
      render: (r) => <span className="font-mono tabular-nums font-medium">{r.admittedSiteDay}</span>,
    },
    {
      key: 'plate',
      label: 'Vehicle plate',
      sortValue: (r) => r.plate,
      render: (r) => <span className="font-mono font-semibold text-slate-900">{r.plate}</span>,
    },
    {
      key: 'slipRef',
      label: 'Slip ref',
      sortValue: (r) => r.slipRef ?? '',
      render: (r) => <span className="font-mono text-slate-600">{r.slipRef || 'Pending'}</span>,
    },
    {
      key: 'reservedKg',
      label: 'Reserved',
      align: 'right',
      sortValue: (r) => r.reservedKg,
      render: (r) => <span className="font-mono tabular-nums">{formatTonnesFixed(r.reservedKg)}</span>,
    },
    {
      key: 'netKg',
      label: 'Posted net',
      align: 'right',
      sortValue: (r) => r.netKg ?? 0,
      render: (r) => (
        <span className="font-mono tabular-nums font-semibold">
          {r.netKg ? formatTonnesFixed(r.netKg) : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => (r.exceptionReason ? 'exception' : r.postedAt ? 'posted' : 'held'),
      render: (r) => (
        <StatusBadge
          label={r.exceptionReason ? 'Exception' : r.postedAt ? 'Posted' : 'Held'}
          tone={r.exceptionReason ? 'blocked' : r.postedAt ? 'success' : 'caution'}
        />
      ),
    },
  ];

  const csvUrl = `/api/v1/reports/lifting?format=csv${fromDay ? `&from=${fromDay}` : ''}${toDay ? `&to=${toDay}` : ''}`;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-950">Ledger reconciliation</span>
            <StatusBadge
              label={isReconciled ? 'Matched' : 'Discrepancy'}
              tone={isReconciled ? 'success' : 'blocked'}
            />
          </div>
          <p className="text-xs text-slate-500">
            Snapshot as of{' '}
            {new Date(asOf).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
          </p>
        </div>

        <a
          href={csvUrl}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)]"
        >
          <Download className="h-4 w-4" />
          <span>Export lifting CSV</span>
        </a>
      </div>

      {/* Tabs + Date Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('lifting')}
            className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition ${
              tab === 'lifting'
                ? 'bg-[var(--tint)] text-[var(--accent-hover)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lifting statement
          </button>
          {!isBuyer ? (
            <button
              type="button"
              onClick={() => setTab('gate')}
              className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition ${
                tab === 'gate'
                  ? 'bg-[var(--tint)] text-[var(--accent-hover)]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gate register ({gateRows.length})
            </button>
          ) : null}
        </div>

        {tab === 'lifting' ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(fromDay || toDay || buyerSearch) && (
              <button
                type="button"
                className="font-semibold text-emerald-700 underline underline-offset-2"
                onClick={() => {
                  setFromDay('');
                  setToDay('');
                  setBuyerSearch('');
                }}
              >
                Clear filters
              </button>
            )}
            <label htmlFor="rep-from" className="text-slate-500 font-medium">
              From
            </label>
            <input
              id="rep-from"
              max={toDay || undefined}
              type="date"
              value={fromDay}
              onChange={(e) => setFromDay(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
            />
            <label htmlFor="rep-to" className="text-slate-500 font-medium">
              To
            </label>
            <input
              id="rep-to"
              min={fromDay || undefined}
              type="date"
              value={toDay}
              onChange={(e) => setToDay(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
            />
          </div>
        ) : null}
      </div>

      {tab === 'lifting' ? (
        <div className="space-y-4">
          <KpiGrid columns={6}>
            {(Object.keys(metrics) as Metric[]).map((key) => {
              const active = metric === key;
              const toneMap: Record<Metric, 'blue' | 'amber' | 'teal' | 'rose' | 'slate'> = {
                releasedKg: 'blue',
                heldKg: 'amber',
                liftedKg: 'teal',
                expiredKg: 'rose',
                freeKg: 'slate',
              };
              const iconMap: Record<Metric, React.ReactNode> = {
                releasedKg: <Boxes className="h-4 w-4" />,
                heldKg: <Clock3 className="h-4 w-4" />,
                liftedKg: <CircleCheck className="h-4 w-4" />,
                expiredKg: <AlertTriangle className="h-4 w-4" />,
                freeKg: <Layers className="h-4 w-4" />,
              };
              return (
                <KpiCard
                  key={key}
                  compact
                  tone={toneMap[key]}
                  label={metrics[key]}
                  value={formatTonnesFixed(totals[key])}
                  icon={iconMap[key]}
                  active={active}
                  onClick={() => pick(active ? null : key)}
                />
              );
            })}
            <KpiCard
              compact
              tone="emerald"
              label="Fulfillment"
              value={
                totals.releasedKg > 0
                  ? `${((totals.liftedKg / totals.releasedKg) * 100).toFixed(1)}%`
                  : '0.0%'
              }
              icon={<TrendingUp className="h-4 w-4" />}
            />
          </KpiGrid>

          <DataTable
            rows={records}
            columns={liftingColumns}
            rowKey={(r, idx) => `${r.allocationId}-${r.serviceDay}-${idx}`}
            pageSize={15}
            headerSlot={
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="font-bold text-slate-950 text-sm">Lifting statement</span>
                  {metric && (
                    <button
                      type="button"
                      className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800"
                      onClick={() => pick(null)}
                    >
                      {metrics[metric]} ≠ 0 ×
                    </button>
                  )}
                </div>
                <label className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
                  <Search size={14} className="text-slate-400" />
                  <input
                    type="search"
                    placeholder="Filter buyer or site"
                    value={buyerSearch}
                    onChange={(e) => setBuyerSearch(e.target.value)}
                    className="w-44 bg-transparent text-xs text-slate-900 outline-none"
                  />
                </label>
              </div>
            }
          />
        </div>
      ) : (
        <DataTable
          rows={visits}
          columns={gateColumns}
          rowKey={(g) => g.id}
          pageSize={15}
          headerSlot={
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="text-sm font-bold text-slate-950">Latest 50 gate visits</h2>
              <label className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
                <Search size={14} className="text-slate-400" />
                <input
                  placeholder="Vehicle plate or slip"
                  type="search"
                  aria-label="Filter gate visits"
                  value={plate}
                  onChange={(e) => search(e.target.value)}
                  className="w-44 bg-transparent text-xs text-slate-900 outline-none"
                />
              </label>
            </div>
          }
        />
      )}
    </div>
  );
}
