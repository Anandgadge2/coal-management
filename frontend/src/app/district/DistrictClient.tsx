'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Truck,
  Clock3,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  MapPin,
  BarChart3,
  CheckCircle2,
  Scale,
  Eye,
} from 'lucide-react';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import { formatShortId } from '@/domain/format';

export interface ReportingPointLoadRow {
  id: string;
  code: string;
  name: string;
  poolName: string;
  associationName: string;
  districtCode: string;
  hours: string;
  waitingCount: number;
  active: boolean;
}

export interface GrievanceBreakdownRow {
  category: string;
  queue: string;
  openCount: number;
  resolvedCount: number;
  totalCount: number;
}

export interface StateBreakdownRow {
  state: string;
  count: number;
  tonnes?: number;
}

export interface DistrictOverviewData {
  waitingCount: number;
  cancellationsCount: number;
  releasedTonnes: number;
  pendingDelaysCount: number;
  openCasesCount: number;
  resolvedCasesCount: number;
  totalAssignments: number;
  activeSites: number;
  activePools: number;
  reportingPoints: ReportingPointLoadRow[];
  grievanceBreakdown: GrievanceBreakdownRow[];
  assignmentStates: StateBreakdownRow[];
  delayStates: StateBreakdownRow[];
}

function formatStateLabel(s: string): string {
  return s.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function stateTone(s: string): 'success' | 'caution' | 'blocked' | 'neutral' {
  const key = s.toLowerCase();
  if (key === 'completed' || key === 'approved' || key === 'resolved' || key === 'active') return 'success';
  if (key === 'pending' || key === 'assigned' || key === 'waiting') return 'caution';
  if (key === 'cancelled' || key === 'expired' || key === 'rejected') return 'blocked';
  return 'neutral';
}

export function DistrictClient({ data }: { data: DistrictOverviewData }) {
  const [selectedPoint, setSelectedPoint] = useState<ReportingPointLoadRow | null>(null);
  const totalWaiting = useMemo(
    () => data.reportingPoints.reduce((sum, r) => sum + r.waitingCount, 0),
    [data.reportingPoints],
  );

  const totalGrievances = data.openCasesCount + data.resolvedCasesCount;
  const maxGrievanceCount = useMemo(
    () => Math.max(1, ...data.grievanceBreakdown.map((g) => g.totalCount)),
    [data.grievanceBreakdown],
  );

  const pointColumns = useMemo<ColumnDef<ReportingPointLoadRow>[]>(
    () => [
      {
        key: 'code',
        label: 'Code',
        sortValue: (r) => r.code,
        render: (r) => (
          <button
            type="button"
            onClick={() => setSelectedPoint(r)}
            className="font-mono font-bold text-[#f59723] hover:underline cursor-pointer"
            title="View reporting point details"
          >
            {r.code}
          </button>
        ),
      },
      {
        key: 'name',
        label: 'Reporting point',
        sortValue: (r) => r.name,
        render: (r) => (
          <div>
            <p className="font-semibold text-slate-900">{r.name}</p>
            <p className="text-[11px] text-slate-500">
              {r.poolName} · {r.associationName}
            </p>
          </div>
        ),
      },
      {
        key: 'districtCode',
        label: 'District',
        sortValue: (r) => r.districtCode,
        render: (r) => <span className="font-mono text-slate-700">{r.districtCode}</span>,
      },
      {
        key: 'hours',
        label: 'Hours',
        render: (r) => <span className="text-slate-600">{r.hours}</span>,
      },
      {
        key: 'waitingCount',
        label: 'Waiting trucks',
        align: 'right',
        sortValue: (r) => r.waitingCount,
        render: (r) => (
          <span className="font-mono font-bold text-slate-900 tabular-nums">
            {r.waitingCount}
          </span>
        ),
      },
      {
        key: 'share',
        label: 'Queue share',
        align: 'right',
        sortValue: (r) => r.waitingCount,
        render: (r) => {
          const pct = totalWaiting > 0 ? Math.round((r.waitingCount / totalWaiting) * 100) : 0;
          return (
            <span className="font-mono text-slate-600 tabular-nums">{pct}%</span>
          );
        },
      },
      {
        key: 'load',
        label: 'Load',
        align: 'center',
        render: (r) =>
          !r.active ? (
            <StatusBadge label="Inactive" tone="neutral" />
          ) : r.waitingCount >= 5 ? (
            <StatusBadge label="Busy" tone="blocked" />
          ) : r.waitingCount > 0 ? (
            <StatusBadge label="Active" tone="caution" />
          ) : (
            <StatusBadge label="Clear" tone="success" />
          ),
      },
      {
        key: 'actions',
        label: 'Action',
        align: 'right',
        render: (r) => (
          <button
            type="button"
            onClick={() => setSelectedPoint(r)}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
          >
            <Eye size={13} /> View
          </button>
        ),
      },
    ],
    [totalWaiting],
  );

  const grievanceColumns = useMemo<ColumnDef<GrievanceBreakdownRow>[]>(
    () => [
      {
        key: 'category',
        label: 'Category',
        sortValue: (g) => g.category,
        render: (g) => (
          <span className="font-semibold uppercase text-slate-900">{g.category}</span>
        ),
      },
      {
        key: 'queue',
        label: 'Routing queue',
        sortValue: (g) => g.queue,
        render: (g) => (
          <span className="text-slate-600">{formatStateLabel(g.queue)}</span>
        ),
      },
      {
        key: 'openCount',
        label: 'Open',
        align: 'right',
        sortValue: (g) => g.openCount,
        render: (g) => (
          <span className="font-mono font-bold text-rose-600 tabular-nums">
            {g.openCount}
          </span>
        ),
      },
      {
        key: 'resolvedCount',
        label: 'Resolved',
        align: 'right',
        sortValue: (g) => g.resolvedCount,
        render: (g) => (
          <span className="font-mono text-emerald-700 tabular-nums">
            {g.resolvedCount}
          </span>
        ),
      },
      {
        key: 'share',
        label: 'Volume',
        render: (g) => {
          const width = Math.max(6, Math.round((g.totalCount / maxGrievanceCount) * 100));
          return (
            <div className="flex items-center gap-2">
              <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[var(--accent)]"
                  style={{ width: `${width}%` }}
                />
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                {g.totalCount}
              </span>
            </div>
          );
        },
      },
    ],
    [maxGrievanceCount],
  );

  return (
    <div className="space-y-5">
      {/* Primary KPI Strip */}
      <KpiGrid columns={4}>
        <KpiCard
          tone="blue"
          label="Trucks Waiting (FIFO)"
          value={data.waitingCount}
          subtext={`${data.activePools} active pools · ${data.activeSites} sites`}
          icon={<Truck className="h-4 w-4" />}
          href="/association/queue"
        />
        <KpiCard
          tone="amber"
          label="Timeout No-Shows"
          value={data.cancellationsCount}
          subtext={`${data.releasedTonnes.toFixed(1)} t released to queue`}
          icon={<Clock3 className="h-4 w-4" />}
          href="/association/cancellations"
        />
        <KpiCard
          tone="teal"
          label="Pending Delay Reviews"
          value={data.pendingDelaysCount}
          subtext="Awaiting officer review"
          icon={<AlertTriangle className="h-4 w-4" />}
          href="/association/delays"
        />
        <KpiCard
          tone="rose"
          label="Open Grievances (Aggregate)"
          value={data.openCasesCount}
          subtext={`${data.resolvedCasesCount} resolved of ${totalGrievances} total`}
          icon={<ShieldAlert className="h-4 w-4" />}
          href="/cases"
        />
      </KpiGrid>

      {/* Fairness & Review Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 size={17} className="text-[var(--accent)]" />
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  Assignment fairness breakdown
                </h2>
                <p className="text-xs text-slate-500">
                  {data.totalAssignments} automated FIFO assignments recorded
                </p>
              </div>
            </div>
            <Link
              href="/association/assignments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              View log <ArrowRight size={13} />
            </Link>
          </div>

          {data.assignmentStates.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No automated assignments recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {data.assignmentStates.map((item) => {
                const pct =
                  data.totalAssignments > 0
                    ? Math.round((item.count / data.totalAssignments) * 100)
                    : 0;
                return (
                  <div key={item.state} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <StatusBadge
                          label={formatStateLabel(item.state)}
                          tone={stateTone(item.state)}
                        />
                        {item.tonnes !== undefined && (
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {item.tonnes.toFixed(1)} t
                          </span>
                        )}
                      </div>
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale size={17} className="text-[var(--accent)]" />
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  Delay review outcomes
                </h2>
                <p className="text-xs text-slate-500">
                  Aggregate review status across reporting points
                </p>
              </div>
            </div>
            <Link
              href="/association/delays"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Review queue <ArrowRight size={13} />
            </Link>
          </div>

          {data.delayStates.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
              <CheckCircle2 size={20} className="text-emerald-600" />
              <p className="text-xs font-medium text-slate-600">
                No delay review requests filed in the current cycle.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {data.delayStates.map((item) => (
                <div
                  key={item.state}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <StatusBadge
                    label={formatStateLabel(item.state)}
                    tone={stateTone(item.state)}
                  />
                  <p className="mt-2 font-mono text-xl font-bold text-slate-950 tabular-nums">
                    {item.count}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Reporting Point Queue Load Table (with Sr. No.) */}
      <DataTable
        rows={data.reportingPoints}
        columns={pointColumns}
        rowKey={(r) => r.id}
        srNoLabel="Sr. No."
        pageSize={10}
        emptyMessage="No reporting points configured yet."
        headerSlot={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin size={17} className="text-[var(--accent)]" />
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  Reporting point queue load
                </h2>
                <p className="text-xs text-slate-500">
                  Live FIFO waiting distribution across {data.reportingPoints.length} checkpoints
                </p>
              </div>
            </div>
            <Link
              href="/admin/reporting-points"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Manage points <ArrowRight size={13} />
            </Link>
          </div>
        }
      />

      {/* Aggregate Grievance Breakdown Table (with Sr. No., no private narratives) */}
      <DataTable
        rows={data.grievanceBreakdown}
        columns={grievanceColumns}
        rowKey={(g) => `${g.category}-${g.queue}`}
        srNoLabel="Sr. No."
        pageSize={10}
        emptyMessage="No grievances recorded in the district monitor."
        headerSlot={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert size={17} className="text-[var(--accent)]" />
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  Grievance breakdown (aggregate only)
                </h2>
                <p className="text-xs text-slate-500">
                  Categorised counts by routing queue — private narratives are intentionally omitted.
                </p>
              </div>
            </div>
            <Link
              href="/cases/triage"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Manual triage <ArrowRight size={13} />
            </Link>
          </div>
        }
      />

      <RecordDetailModal
        open={selectedPoint !== null}
        title={selectedPoint ? `${selectedPoint.code} · ${selectedPoint.name}` : ''}
        subtitle={
          selectedPoint
            ? `${selectedPoint.poolName} · ${selectedPoint.associationName}`
            : undefined
        }
        badge={
          selectedPoint ? (
            <StatusBadge
              label={
                !selectedPoint.active
                  ? 'Inactive'
                  : selectedPoint.waitingCount >= 5
                    ? 'Busy'
                    : selectedPoint.waitingCount > 0
                      ? 'Active'
                      : 'Clear'
              }
              tone={
                !selectedPoint.active
                  ? 'neutral'
                  : selectedPoint.waitingCount >= 5
                    ? 'blocked'
                    : selectedPoint.waitingCount > 0
                      ? 'caution'
                      : 'success'
              }
            />
          ) : undefined
        }
        href="/admin/reporting-points"
        hrefLabel="Manage reporting points"
        onClose={() => setSelectedPoint(null)}
        fields={
          selectedPoint
            ? [
                { label: 'Point ID', value: formatShortId(selectedPoint.id, 'PT'), mono: true },
                { label: 'Point Code', value: selectedPoint.code, mono: true },
                { label: 'District Code', value: selectedPoint.districtCode, mono: true },
                { label: 'FIFO Pool', value: selectedPoint.poolName },
                { label: 'Association', value: selectedPoint.associationName },
                { label: 'Operating Hours', value: selectedPoint.hours, mono: true },
                {
                  label: 'Waiting Trucks',
                  value: `${selectedPoint.waitingCount} (${totalWaiting > 0 ? Math.round((selectedPoint.waitingCount / totalWaiting) * 100) : 0}% share)`,
                  mono: true,
                },
              ]
            : []
        }
      />
    </div>
  );
}
