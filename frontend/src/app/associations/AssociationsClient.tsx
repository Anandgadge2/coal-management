'use client';

import React, { useMemo, useState } from 'react';
import { Building2, MapPin, Users, CheckCircle2, Eye } from 'lucide-react';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { RecordDetailModal } from '@/components/RecordDetailModal';

export interface AssociationRow {
  id: string;
  code: string;
  name: string;
  associationName: string;
  reportingPointCount: number;
  memberCount: number;
  active: boolean;
}

export function AssociationsClient({ rows }: { rows: AssociationRow[] }) {
  const [selected, setSelected] = useState<AssociationRow | null>(null);

  const activePools = rows.filter((r) => r.active).length;
  const totalPoints = rows.reduce((sum, r) => sum + r.reportingPointCount, 0);
  const totalMembers = rows.reduce((sum, r) => sum + r.memberCount, 0);

  const columns = useMemo<ColumnDef<AssociationRow>[]>(
    () => [
      {
        key: 'code',
        label: 'Pool Code',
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
        label: 'Pool Name',
        sortValue: (r) => r.name,
        render: (r) => (
          <span className="font-semibold text-slate-900">{r.name}</span>
        ),
      },
      {
        key: 'associationName',
        label: 'Association',
        sortValue: (r) => r.associationName,
        render: (r) => <span className="text-slate-700">{r.associationName}</span>,
      },
      {
        key: 'reportingPointCount',
        label: 'Points',
        align: 'right',
        sortValue: (r) => r.reportingPointCount,
        render: (r) => (
          <span className="font-mono font-semibold tabular-nums">
            {r.reportingPointCount}
          </span>
        ),
      },
      {
        key: 'memberCount',
        label: 'Members',
        align: 'right',
        sortValue: (r) => r.memberCount,
        render: (r) => (
          <span className="font-mono font-semibold tabular-nums">
            {r.memberCount}
          </span>
        ),
      },
      {
        key: 'active',
        label: 'Status',
        align: 'center',
        sortValue: (r) => (r.active ? 'Active' : 'Inactive'),
        render: (r) => (
          <StatusBadge
            label={r.active ? 'Active' : 'Inactive'}
            tone={r.active ? 'success' : 'neutral'}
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
          label="Queue Pools"
          value={rows.length}
          subtext="Configured pools"
          icon={<Building2 className="h-4 w-4" />}
        />
        <KpiCard
          tone="emerald"
          label="Active Pools"
          value={activePools}
          subtext={`${rows.length - activePools} inactive`}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          tone="teal"
          label="Reporting Points"
          value={totalPoints}
          subtext="Active check-in points"
          icon={<MapPin className="h-4 w-4" />}
          href="/admin/reporting-points"
        />
        <KpiCard
          tone="amber"
          label="Registered Members"
          value={totalMembers}
          subtext="Active carriers & owners"
          icon={<Users className="h-4 w-4" />}
          href="/association/members"
        />
      </KpiGrid>

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        srNoLabel="Sr. No."
        pageSize={10}
        emptyMessage="No Associations or queue pools configured yet."
      />

      <RecordDetailModal
        open={selected !== null}
        title={selected ? `${selected.code} · ${selected.name}` : ''}
        subtitle={selected?.associationName}
        badge={
          selected ? (
            <StatusBadge
              label={selected.active ? 'Active' : 'Inactive'}
              tone={selected.active ? 'success' : 'neutral'}
            />
          ) : undefined
        }
        href="/admin/reporting-points"
        hrefLabel="View reporting points"
        onClose={() => setSelected(null)}
        fields={
          selected
            ? [
                { label: 'Pool ID', value: selected.id, mono: true, fullWidth: true },
                { label: 'Pool Code', value: selected.code, mono: true },
                { label: 'Status', value: selected.active ? 'Active' : 'Inactive' },
                { label: 'Pool Name', value: selected.name, fullWidth: true },
                { label: 'Association', value: selected.associationName, fullWidth: true },
                {
                  label: 'Reporting Points',
                  value: `${selected.reportingPointCount} active`,
                  mono: true,
                },
                {
                  label: 'Registered Members',
                  value: `${selected.memberCount} carriers`,
                  mono: true,
                },
              ]
            : []
        }
      />
    </div>
  );
}
