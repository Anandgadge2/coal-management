'use client';

import React, { useMemo, useState } from 'react';
import { MapPin, Truck, Layers, Clock3, Eye } from 'lucide-react';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { RecordDetailModal } from '@/components/RecordDetailModal';

export interface ReportingPointItem {
  id: string;
  code: string;
  name: string;
  poolName: string;
  districtCode: string;
  address: string;
  hours: string;
  waitingCount: number;
}

export function ReportingPointsClient({ rows }: { rows: ReportingPointItem[] }) {
  const [selected, setSelected] = useState<ReportingPointItem | null>(null);

  const totalWaiting = rows.reduce((sum, r) => sum + r.waitingCount, 0);
  const distinctPools = new Set(rows.map((r) => r.poolName)).size;
  const distinctDistricts = new Set(rows.map((r) => r.districtCode)).size;

  const loadTone = (count: number): 'blocked' | 'caution' | 'success' =>
    count >= 5 ? 'blocked' : count > 0 ? 'caution' : 'success';

  const loadLabel = (count: number): string =>
    count >= 5 ? 'Busy' : count > 0 ? 'Active' : 'Clear';

  const columns = useMemo<ColumnDef<ReportingPointItem>[]>(
    () => [
      {
        key: 'code',
        label: 'Code',
        sortValue: (r) => r.code,
        render: (r) => (
          <button
            type="button"
            onClick={() => setSelected(r)}
            className="font-mono font-bold text-[#f59723] hover:underline cursor-pointer"
          >
            {r.code}
          </button>
        ),
      },
      {
        key: 'name',
        label: 'Point Name',
        sortValue: (r) => r.name,
        render: (r) => (
          <div>
            <p className="font-semibold text-slate-900">{r.name}</p>
            {r.address && (
              <p className="text-[11px] text-slate-500">{r.address}</p>
            )}
          </div>
        ),
      },
      {
        key: 'poolName',
        label: 'Pool',
        sortValue: (r) => r.poolName,
        render: (r) => <span className="text-slate-700">{r.poolName}</span>,
      },
      {
        key: 'districtCode',
        label: 'District',
        sortValue: (r) => r.districtCode,
        render: (r) => (
          <span className="font-mono text-slate-700">{r.districtCode}</span>
        ),
      },
      {
        key: 'hours',
        label: 'Hours',
        render: (r) => (
          <span className="text-xs text-slate-600">{r.hours}</span>
        ),
      },
      {
        key: 'waitingCount',
        label: 'Waiting Trucks',
        align: 'right',
        sortValue: (r) => r.waitingCount,
        render: (r) => (
          <span className="font-mono font-bold tabular-nums">
            {r.waitingCount}
          </span>
        ),
      },
      {
        key: 'load',
        label: 'Load',
        align: 'center',
        sortValue: (r) => r.waitingCount,
        render: (r) => (
          <StatusBadge
            label={loadLabel(r.waitingCount)}
            tone={loadTone(r.waitingCount)}
          />
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'right',
        render: (r) => (
          <button
            type="button"
            onClick={() => setSelected(r)}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
          >
            <Eye size={13} /> View
          </button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <KpiGrid columns={4}>
        <KpiCard
          tone="blue"
          label="Reporting Points"
          value={rows.length}
          subtext="Configured checkpoints"
          icon={<MapPin className="h-4 w-4" />}
        />
        <KpiCard
          tone="amber"
          label="Trucks Waiting"
          value={totalWaiting}
          subtext="Across all checkpoints"
          icon={<Truck className="h-4 w-4" />}
          href="/association/queue"
        />
        <KpiCard
          tone="teal"
          label="Queue Pools"
          value={distinctPools}
          subtext="Represented pools"
          icon={<Layers className="h-4 w-4" />}
          href="/associations"
        />
        <KpiCard
          tone="slate"
          label="Districts Covered"
          value={distinctDistricts}
          subtext="Active district codes"
          icon={<Clock3 className="h-4 w-4" />}
        />
      </KpiGrid>

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        srNoLabel="Sr. No."
        pageSize={10}
        emptyMessage="No reporting points configured yet."
      />

      <RecordDetailModal
        open={selected !== null}
        title={selected ? `${selected.code} · ${selected.name}` : ''}
        subtitle={selected?.poolName}
        badge={
          selected ? (
            <StatusBadge
              label={loadLabel(selected.waitingCount)}
              tone={loadTone(selected.waitingCount)}
            />
          ) : undefined
        }
        href="/association/queue"
        hrefLabel="Open truck queue"
        onClose={() => setSelected(null)}
        fields={
          selected
            ? [
                { label: 'Point ID', value: selected.id, mono: true, fullWidth: true },
                { label: 'Code', value: selected.code, mono: true },
                { label: 'District Code', value: selected.districtCode, mono: true },
                { label: 'FIFO Pool', value: selected.poolName, fullWidth: true },
                {
                  label: 'Address',
                  value: selected.address || '—',
                  fullWidth: true,
                },
                { label: 'Operating Hours', value: selected.hours, mono: true },
                {
                  label: 'Waiting Trucks',
                  value: `${selected.waitingCount}`,
                  mono: true,
                },
              ]
            : []
        }
      />
    </div>
  );
}
