'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Download,
  TrendingUp,
  Boxes,
  CircleCheck,
  Clock3,
  BarChart3,
  PieChart,
} from 'lucide-react';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { formatTonnes } from '@/domain/format';

export interface AnalyticsListingRow {
  id: string;
  siteName: string;
  grade: string;
  status: string;
  policyVersion: string;
  startDay: string;
  endDay: string;
  totalKg: number;
  approvedKg: number;
  liftedKg: number;
  heldKg: number;
  expiredKg: number;
  pendingCount: number;
}

export function AnalyticsClient({ rows }: { rows: AnalyticsListingRow[] }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [policyFilter, setPolicyFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const okStatus = statusFilter === 'all' || r.status === statusFilter;
      const okPolicy =
        policyFilter === 'all' ||
        (policyFilter === 'rolling'
          ? r.policyVersion.startsWith('rolling')
          : r.policyVersion.startsWith('fixed'));
      const okQuery =
        !q || `${r.siteName} ${r.grade} ${r.status}`.toLowerCase().includes(q);
      return okStatus && okPolicy && okQuery;
    });
  }, [rows, search, statusFilter, policyFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => ({
        totalKg: acc.totalKg + r.totalKg,
        approvedKg: acc.approvedKg + r.approvedKg,
        liftedKg: acc.liftedKg + r.liftedKg,
        heldKg: acc.heldKg + r.heldKg,
        expiredKg: acc.expiredKg + r.expiredKg,
        pendingCount: acc.pendingCount + r.pendingCount,
      }),
      { totalKg: 0, approvedKg: 0, liftedKg: 0, heldKg: 0, expiredKg: 0, pendingCount: 0 },
    );
  }, [filtered]);

  const freeKg = Math.max(0, totals.approvedKg - totals.liftedKg - totals.heldKg - totals.expiredKg);
  const allocationRate = totals.totalKg > 0 ? (totals.approvedKg / totals.totalKg) * 100 : 0;
  const fulfillmentRate = totals.approvedKg > 0 ? (totals.liftedKg / totals.approvedKg) * 100 : 0;

  // Donut segments for approved coal breakdown
  const donutTotal = Math.max(1, totals.liftedKg + totals.heldKg + totals.expiredKg + freeKg);
  const segments = [
    { label: 'Lifted', value: totals.liftedKg, color: '#10b981' },
    { label: 'Held at gate', value: totals.heldKg, color: '#f59723' },
    { label: 'Free eligible', value: freeKg, color: '#3b82f6' },
    { label: 'Expired', value: totals.expiredKg, color: '#f43f5e' },
  ];
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const columns: ColumnDef<AnalyticsListingRow>[] = [
    {
      key: 'siteName',
      label: 'Site / Grade',
      sortValue: (r) => r.siteName,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.siteName}</p>
          <p className="text-[11px] text-slate-500">{r.grade}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => r.status,
      render: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === 'published' ? 'success' : r.status === 'draft' ? 'caution' : 'neutral'}
        />
      ),
    },
    {
      key: 'policy',
      label: 'Policy',
      sortValue: (r) => r.policyVersion,
      render: (r) => (
        <span className="font-mono text-[11px] text-slate-600">
          {r.policyVersion.startsWith('rolling') ? 'Rolling 3d' : 'Fixed 3d'}
        </span>
      ),
    },
    {
      key: 'totalKg',
      label: 'Published',
      align: 'right',
      sortValue: (r) => r.totalKg,
      render: (r) => <span className="font-mono font-semibold tabular-nums">{formatTonnes(r.totalKg)}</span>,
    },
    {
      key: 'approvedKg',
      label: 'Approved',
      align: 'right',
      sortValue: (r) => r.approvedKg,
      render: (r) => <span className="font-mono tabular-nums text-emerald-800 font-semibold">{formatTonnes(r.approvedKg)}</span>,
    },
    {
      key: 'availableKg',
      label: 'Available',
      align: 'right',
      sortValue: (r) => r.totalKg - r.approvedKg,
      render: (r) => <span className="font-mono tabular-nums text-slate-700">{formatTonnes(r.totalKg - r.approvedKg)}</span>,
    },
    {
      key: 'liftedKg',
      label: 'Lifted',
      align: 'right',
      sortValue: (r) => r.liftedKg,
      render: (r) => <span className="font-mono tabular-nums text-teal-800 font-semibold">{formatTonnes(r.liftedKg)}</span>,
    },
    {
      key: 'pendingCount',
      label: 'Pending Req.',
      align: 'right',
      sortValue: (r) => r.pendingCount,
      render: (r) => <span className="font-mono tabular-nums">{r.pendingCount}</span>,
    },
  ];

  function exportCsv() {
    const headers = ['Sr. No.', 'Site', 'Grade', 'Status', 'Policy', 'Published (kg)', 'Approved (kg)', 'Lifted (kg)', 'Held (kg)', 'Expired (kg)', 'Pending'];
    const csvRows = [
      headers,
      ...filtered.map((r, i) => [
        i + 1,
        r.siteName,
        r.grade,
        r.status,
        r.policyVersion,
        r.totalKg,
        r.approvedKg,
        r.liftedKg,
        r.heldKg,
        r.expiredKg,
        r.pendingCount,
      ]),
    ]
      .map((line) =>
        line.map((cell) => `"${String(cell).replace(/^([\s]*[=+@-])/, "'$1").replaceAll('"', '""')}"`).join(','),
      )
      .join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff', csvRows], { type: 'text/csv;charset=utf-8' }));
    a.download = `coalflow-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <div className="space-y-5">
      {/* 4-Card Solid Semantic KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="kpi-card kpi-blue p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-900/80">
              Total published
            </p>
            <span className="inline-grid h-8 w-8 place-items-center rounded-lg bg-blue-200/70 text-blue-800">
              <Boxes size={16} />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold text-slate-950 tabular-nums">
            {formatTonnes(totals.totalKg)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-blue-900/75">
            Across {filtered.length} listing{filtered.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="kpi-card kpi-teal p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-900/80">
              Total approved
            </p>
            <span className="inline-grid h-8 w-8 place-items-center rounded-lg bg-teal-200/70 text-teal-800">
              <CircleCheck size={16} />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold text-slate-950 tabular-nums">
            {formatTonnes(totals.approvedKg)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-teal-900/75">
            {allocationRate.toFixed(1)}% allocation rate
          </p>
        </div>

        <div className="kpi-card kpi-emerald p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
              Total lifted
            </p>
            <span className="inline-grid h-8 w-8 place-items-center rounded-lg bg-emerald-200/80 text-emerald-800">
              <TrendingUp size={16} />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold text-emerald-950 tabular-nums">
            {formatTonnes(totals.liftedKg)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-emerald-800">
            {fulfillmentRate.toFixed(1)}% fulfillment rate
          </p>
        </div>

        <div className="kpi-card kpi-amber p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Pending requests
            </p>
            <span className="inline-grid h-8 w-8 place-items-center rounded-lg bg-amber-200/80 text-amber-800">
              <Clock3 size={16} />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold text-amber-950 tabular-nums">
            {totals.pendingCount}
          </p>
          <p className="mt-1 text-[11px] font-medium text-amber-800">
            Awaiting FCFS decision
          </p>
        </div>
      </div>

      {/* Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Progress Breakdown Bar Panel */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 size={17} className="text-emerald-700" />
              <h2 className="text-sm font-bold text-slate-950">Supply vs. Allocation by listing</h2>
            </div>
            <span className="text-[11px] font-medium text-slate-500">Tonnes (t)</span>
          </div>
          <div className="space-y-4">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No data matches filters.</p>
            ) : (
              filtered.map((r) => {
                const pctAlloc = r.totalKg > 0 ? Math.min(100, (r.approvedKg / r.totalKg) * 100) : 0;
                const pctLift = r.totalKg > 0 ? Math.min(100, (r.liftedKg / r.totalKg) * 100) : 0;
                return (
                  <div key={r.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 truncate">{r.siteName} · {r.grade}</span>
                      <span className="font-mono text-slate-600 tabular-nums shrink-0">
                        {formatTonnes(r.approvedKg)} / {formatTonnes(r.totalKg)}
                      </span>
                    </div>
                    <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-teal-400"
                        style={{ width: `${pctAlloc}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-emerald-700"
                        style={{ width: `${pctLift}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Allocation Status Donut Chart */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-center gap-2">
            <PieChart size={17} className="text-emerald-700" />
            <h2 className="text-sm font-bold text-slate-950">Approved coal breakdown</h2>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
            <div className="relative h-40 w-40 shrink-0">
              <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
                <circle cx="80" cy="80" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
                {segments.map((seg) => {
                  const len = (seg.value / donutTotal) * circumference;
                  const el = (
                    <circle
                      key={seg.label}
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="18"
                      strokeDasharray={`${len} ${circumference - len}`}
                      strokeDashoffset={-runningOffset}
                    />
                  );
                  runningOffset += len;
                  return el;
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-lg font-bold text-slate-950 tabular-nums">
                  {fulfillmentRate.toFixed(0)}%
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Lifted
                </span>
              </div>
            </div>
            <div className="space-y-2 w-full sm:w-auto">
              {segments.map((seg) => (
                <div key={seg.label} className="flex items-center justify-between gap-4 text-xs">
                  <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                    {seg.label}
                  </span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatTonnes(seg.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Sortable Sr. No. Analytics Table with Insightful Filters */}
      <DataTable
        rows={filtered}
        columns={columns}
        rowKey={(r) => r.id}
        pageSize={10}
        headerSlot={
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="text-sm font-bold text-slate-950">
              Listing performance breakdown
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
                <Search size={14} className="text-slate-400" />
                <input
                  type="search"
                  placeholder="Search site or grade"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-40 bg-transparent text-xs text-slate-900 outline-none"
                />
              </label>
              <select
                aria-label="Filter status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
              >
                <option value="all">All statuses</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="closed">Closed</option>
              </select>
              <select
                aria-label="Filter policy"
                value={policyFilter}
                onChange={(e) => setPolicyFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
              >
                <option value="all">All policies</option>
                <option value="rolling">Rolling 3-day</option>
                <option value="fixed">Fixed 3-day</option>
              </select>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
              >
                <Download size={14} />
                Export CSV
              </button>
            </div>
          </div>
        }
      />
    </div>
  );
}
