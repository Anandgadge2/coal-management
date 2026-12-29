'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Eye,
  PackageCheck,
  RotateCcw,
  Search,
  ShieldAlert,
  Truck,
  XCircle,
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { summarizeAllocation } from '@/domain/quota';
import { formatTonnes } from '@/domain/format';
import type {
  AllocationSummary,
  BucketInput,
  PolicyVersion,
} from '@/domain/types';

type BalanceKey =
  | 'approvedKg'
  | 'freeKg'
  | 'futureKg'
  | 'heldKg'
  | 'liftedKg'
  | 'expiredKg';

type BucketStatus = 'active' | 'future' | 'expired';

interface BucketRow extends BucketInput {
  residualKg: number;
  status: BucketStatus;
  isToday: boolean;
}

const BALANCE_LABELS: Record<BalanceKey, string> = {
  approvedKg: 'Approved',
  freeKg: 'Available Today',
  futureKg: 'Future',
  heldKg: 'Held at Gate',
  liftedKg: 'Lifted',
  expiredKg: 'Expired',
};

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
  const router = useRouter();
  const [balanceFilter, setBalanceFilter] = useState<BalanceKey | null>(null);
  const [statusFilter, setStatusFilter] = useState<'' | BucketStatus>('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);
  const [selectedBucket, setSelectedBucket] = useState<BucketRow | null>(null);

  const [nominations, setNominations] = useState(initialNominations);
  const [carrierId, setCarrierId] = useState(carriers[0]?.id ?? '');
  const [validFrom, setValidFrom] = useState(startDay);
  const [validTo, setValidTo] = useState(endDay);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const enrichedBuckets = useMemo<BucketRow[]>(
    () =>
      buckets.map((b) => {
        const residualKg = b.releasedKg - b.heldKg - b.liftedKg - b.expiredKg;
        const status: BucketStatus =
          summary.asOfDay < b.serviceDay
            ? 'future'
            : summary.asOfDay >= b.expiresOn
              ? 'expired'
              : 'active';
        return {
          ...b,
          residualKg,
          status,
          isToday: b.serviceDay === summary.asOfDay,
        };
      }),
    [buckets, summary.asOfDay],
  );

  const filteredBuckets = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return enrichedBuckets.filter((b) => {
      if (statusFilter && b.status !== statusFilter) return false;
      if (
        balanceFilter &&
        summarizeAllocation([b], summary.asOfDay)[balanceFilter] <= 0
      ) {
        return false;
      }
      if (
        q &&
        !`${b.serviceDay} ${b.expiresOn} ${b.status} ${b.isToday ? 'today' : ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enrichedBuckets, statusFilter, balanceFilter, debouncedSearch, summary.asOfDay]);

  const hasActiveFilters = Boolean(balanceFilter || statusFilter || search.trim());

  const pct = (kg: number) =>
    summary.approvedKg > 0 ? Math.min(100, (kg / summary.approvedKg) * 100) : 0;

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

  const columns = useMemo<ColumnDef<BucketRow>[]>(
    () => [
      {
        key: 'serviceDay',
        label: 'Service Day',
        sortValue: (b) => b.serviceDay,
        className: 'whitespace-nowrap',
        render: (b) => (
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold tabular-nums text-[var(--ink)]">
              {b.serviceDay}
            </span>
            {b.isToday && <StatusBadge label="Today" tone="accent" />}
          </div>
        ),
      },
      {
        key: 'expiresOn',
        label: 'Expires On',
        sortValue: (b) => b.expiresOn,
        className: 'whitespace-nowrap font-mono text-xs tabular-nums text-[var(--muted)]',
        render: (b) => b.expiresOn,
      },
      {
        key: 'releasedKg',
        label: 'Released',
        align: 'right',
        sortValue: (b) => b.releasedKg,
        className: 'whitespace-nowrap font-mono tabular-nums text-[var(--ink)]',
        render: (b) => formatTonnes(b.releasedKg),
      },
      {
        key: 'heldKg',
        label: 'Held',
        align: 'right',
        sortValue: (b) => b.heldKg,
        className: 'whitespace-nowrap font-mono tabular-nums text-[var(--ink)]',
        render: (b) => formatTonnes(b.heldKg),
      },
      {
        key: 'liftedKg',
        label: 'Lifted',
        align: 'right',
        sortValue: (b) => b.liftedKg,
        className: 'whitespace-nowrap font-mono tabular-nums text-[var(--ink)]',
        render: (b) => formatTonnes(b.liftedKg),
      },
      {
        key: 'status',
        label: 'Free / Status',
        align: 'right',
        sortValue: (b) => (b.status === 'active' ? b.residualKg : -1),
        className: 'whitespace-nowrap',
        render: (b) =>
          b.status === 'future' ? (
            <StatusBadge label="Future" tone="neutral" />
          ) : b.status === 'expired' ? (
            <StatusBadge
              label={
                b.residualKg > 0
                  ? `${formatTonnes(b.residualKg)} expired`
                  : 'Expired'
              }
              tone="blocked"
            />
          ) : (
            <span className="font-mono font-semibold tabular-nums text-[var(--ink)]">
              {formatTonnes(b.residualKg)}
            </span>
          ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'right',
        className: 'whitespace-nowrap',
        render: (b) => (
          <button
            type="button"
            onClick={() => setSelectedBucket(b)}
            title={`View bucket for ${b.serviceDay}`}
            aria-label={`View quota bucket details for ${b.serviceDay}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
          >
            <Eye size={14} />
          </button>
        ),
      },
    ],
    [],
  );

  function toggleBalance(key: BalanceKey) {
    setBalanceFilter((prev) => (prev === key ? null : key));
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link
          href="/allocations"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723]"
        >
          <ArrowLeft size={14} />
          All Allocations
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">
            As of <strong className="font-mono text-slate-700">{summary.asOfDay}</strong> (IST)
          </span>
          {summary.frozenByMidnightVisit ? (
            <StatusBadge label="Frozen · midnight visit open" tone="blocked" />
          ) : (
            <StatusBadge label={policyVersion} tone="accent" />
          )}
        </div>
      </div>

      {/* Freeze alert */}
      {summary.frozenByMidnightVisit && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
        >
          <ShieldAlert size={16} className="shrink-0" />
          <span>
            This allocation is currently frozen due to an open midnight visit or manual freeze.
          </span>
        </div>
      )}

      {/* KPI Cards (click to filter buckets) */}
      <KpiGrid columns={3}>
        <KpiCard
          tone="emerald"
          label="Available Today (Free)"
          value={formatTonnes(summary.freeKg)}
          subtext={
            summary.freeKg === 0
              ? 'No balance available today'
              : `Active ${policyVersion === 'rolling_3d_v1' ? 'rolling 3-day' : 'fixed 3-day'} quota`
          }
          icon={<CheckCircle2 className="h-4 w-4" />}
          active={balanceFilter === 'freeKg'}
          onClick={() => toggleBalance('freeKg')}
        />
        <KpiCard
          tone="blue"
          label="Approved Quota"
          value={formatTonnes(summary.approvedKg)}
          subtext={`${startDay} to ${endDay}`}
          icon={<PackageCheck className="h-4 w-4" />}
          active={balanceFilter === 'approvedKg'}
          onClick={() => toggleBalance('approvedKg')}
        />
        <KpiCard
          tone="slate"
          label="Future"
          value={formatTonnes(summary.futureKg)}
          subtext="Scheduled for upcoming days"
          icon={<CalendarClock className="h-4 w-4" />}
          active={balanceFilter === 'futureKg'}
          onClick={() => toggleBalance('futureKg')}
        />
        <KpiCard
          tone="amber"
          label="Held at Gate"
          value={formatTonnes(summary.heldKg)}
          subtext="Reserved for active visits"
          icon={<Clock3 className="h-4 w-4" />}
          active={balanceFilter === 'heldKg'}
          onClick={() => toggleBalance('heldKg')}
        />
        <KpiCard
          tone="teal"
          label="Lifted"
          value={formatTonnes(summary.liftedKg)}
          subtext={`${pct(summary.liftedKg).toFixed(1)}% of approved`}
          icon={<Truck className="h-4 w-4" />}
          active={balanceFilter === 'liftedKg'}
          onClick={() => toggleBalance('liftedKg')}
        />
        <KpiCard
          tone="rose"
          label="Expired"
          value={formatTonnes(summary.expiredKg)}
          subtext="Unlifted past expiry"
          icon={<XCircle className="h-4 w-4" />}
          active={balanceFilter === 'expiredKg'}
          onClick={() => toggleBalance('expiredKg')}
        />
      </KpiGrid>

      {/* Quota Utilization Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-800">Quota Breakdown</span>
          <span className="text-slate-500 font-mono">
            Approved = Future + Free + Held + Lifted + Expired
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 flex">
          <div
            className="h-full bg-teal-500 transition-all"
            style={{ width: `${pct(summary.liftedKg)}%` }}
            title={`Lifted: ${formatTonnes(summary.liftedKg)}`}
          />
          <div
            className="h-full bg-amber-400 transition-all"
            style={{ width: `${pct(summary.heldKg)}%` }}
            title={`Held: ${formatTonnes(summary.heldKg)}`}
          />
          <div
            className="h-full bg-emerald-500 transition-all"
            style={{ width: `${pct(summary.freeKg)}%` }}
            title={`Free today: ${formatTonnes(summary.freeKg)}`}
          />
          <div
            className="h-full bg-rose-400 transition-all"
            style={{ width: `${pct(summary.expiredKg)}%` }}
            title={`Expired: ${formatTonnes(summary.expiredKg)}`}
          />
          <div
            className="h-full bg-slate-300 transition-all"
            style={{ width: `${pct(summary.futureKg)}%` }}
            title={`Future: ${formatTonnes(summary.futureKg)}`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Free: {formatTonnes(summary.freeKg)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-teal-500" />
            Lifted: {formatTonnes(summary.liftedKg)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Held: {formatTonnes(summary.heldKg)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            Expired: {formatTonnes(summary.expiredKg)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-slate-300" />
            Future: {formatTonnes(summary.futureKg)}
          </span>
        </div>
      </div>

      {/* Transporter Nomination (compact horizontal card) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Transporter Nominations
              <span className="ml-2 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                {nominations.length}
              </span>
            </h2>
            {!canNominate && (
              <p className="mt-0.5 text-xs text-slate-500">
                Only the buyer organisation can nominate transporters against this allocation.
              </p>
            )}
          </div>
        </div>

        {canNominate && (
          <form
            onSubmit={handleNominate}
            className="grid gap-3 sm:grid-cols-4 items-end"
          >
            <div className="space-y-1">
              <label
                htmlFor="nom-carrier"
                className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500"
              >
                Transporter
              </label>
              <select
                id="nom-carrier"
                value={carrierId}
                onChange={(e) => setCarrierId(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 outline-none focus:border-[var(--accent)] focus:bg-white"
              >
                {carriers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="nom-from"
                className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500"
              >
                Valid From
              </label>
              <input
                id="nom-from"
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-[var(--accent)] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="nom-to"
                className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500"
              >
                Valid To
              </label>
              <input
                id="nom-to"
                type="date"
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-[var(--accent)] focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={saving || carriers.length === 0}
              className="h-10 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Nominating…' : 'Nominate Transporter'}
            </button>
          </form>
        )}

        {error && (
          <p role="alert" className="text-xs font-medium text-rose-700">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-xs font-medium text-emerald-700">
            {notice}
          </p>
        )}

        {nominations.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {nominations.map((n) => (
              <div
                key={n.id}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <Truck size={13} className="text-slate-500" />
                <span className="font-semibold text-slate-800">
                  {n.carrierName}
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {n.validFrom} → {n.validTo}
                </span>
                <StatusBadge
                  label={n.active ? 'Active' : 'Inactive'}
                  tone={n.active ? 'success' : 'neutral'}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Daily Quota Buckets Table */}
      <DataTable
        rows={filteredBuckets}
        columns={columns}
        rowKey={(b) => b.id}
        srNoLabel="Sr. No."
        pageSize={10}
        emptyMessage="No quota buckets match your current filters."
        headerSlot={
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="mr-auto flex shrink-0 items-center gap-2 text-sm font-bold text-slate-900">
              <span>Daily Quota Buckets</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                {filteredBuckets.length}
              </span>
              {balanceFilter && (
                <StatusBadge label={BALANCE_LABELS[balanceFilter]} tone="accent" />
              )}
            </h2>
            <label className="flex h-9 min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-400 focus-within:border-[var(--accent)] focus-within:bg-white sm:max-w-xs">
              <Search size={14} className="shrink-0 text-slate-400" />
              <input
                type="search"
                aria-label="Search quota buckets"
                placeholder="Search date or status…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none"
              />
            </label>
            <select
              aria-label="Bucket status filter"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as '' | BucketStatus)
              }
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white"
            >
              <option value="">All days</option>
              <option value="active">Active window</option>
              <option value="future">Future</option>
              <option value="expired">Expired</option>
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('');
                  setBalanceFilter(null);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
              >
                <RotateCcw size={13} />
                Reset
              </button>
            )}
          </div>
        }
      />

      {/* Bucket Detail Modal */}
      <RecordDetailModal
        open={selectedBucket !== null}
        title={selectedBucket ? selectedBucket.serviceDay : ''}
        subtitle={
          selectedBucket?.isToday
            ? 'Active quota bucket (Today · IST)'
            : 'Daily quota bucket'
        }
        badge={
          selectedBucket ? (
            <StatusBadge
              label={
                selectedBucket.status === 'future'
                  ? 'Future'
                  : selectedBucket.status === 'expired'
                    ? 'Expired'
                    : 'Active'
              }
              tone={
                selectedBucket.status === 'future'
                  ? 'neutral'
                  : selectedBucket.status === 'expired'
                    ? 'blocked'
                    : 'success'
              }
            />
          ) : null
        }
        onClose={() => setSelectedBucket(null)}
        fields={
          selectedBucket
            ? [
                { label: 'Bucket ID', value: selectedBucket.id, mono: true, fullWidth: true },
                { label: 'Service Day', value: selectedBucket.serviceDay, mono: true },
                { label: 'Expires On', value: selectedBucket.expiresOn, mono: true },
                { label: 'Released', value: formatTonnes(selectedBucket.releasedKg), mono: true },
                { label: 'Held at Gate', value: formatTonnes(selectedBucket.heldKg), mono: true },
                { label: 'Lifted', value: formatTonnes(selectedBucket.liftedKg), mono: true },
                { label: 'Expired', value: formatTonnes(selectedBucket.expiredKg), mono: true },
                {
                  label: 'Free Residual',
                  value: formatTonnes(selectedBucket.residualKg),
                  mono: true,
                  fullWidth: true,
                },
              ]
            : []
        }
      />
    </div>
  );
}
