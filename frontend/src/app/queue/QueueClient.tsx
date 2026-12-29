'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  ListOrdered,
  Clock3,
  CircleCheck,
  XCircle,
  Search,
  Check,
  X,
  Eye,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { StatusBadge } from '@/components/StatusBadge';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import { formatShortId, formatTonnes } from '@/domain/format';

const DecisionDialog = dynamic(
  () => import('@/components/DecisionDialog').then((m) => m.DecisionDialog),
  { ssr: false },
);

interface QueueRow {
  id: string;
  seq: number;
  buyerName: string;
  requestedKg: number;
  state: 'pending' | 'approved' | 'rejected';
  receivedAt: string;
  reason: string | null;
  version: number;
  allocationId: string | null;
}

export function QueueClient({
  listing,
  initialQueue,
  choices,
}: {
  listing: {
    id: string;
    siteName: string;
    totalKg: number;
    approvedKg: number;
    startDay: string;
    endDay: string;
    policyVersion: string;
  } | null;
  initialQueue: QueueRow[];
  choices: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [queue, setQueue] = useState(initialQueue);
  const [approvedKg, setApprovedKg] = useState(listing?.approvedKg ?? 0);
  const [dialogTarget, setDialogTarget] = useState<{
    row: QueueRow;
    action: 'approve' | 'reject';
  } | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<QueueRow | null>(null);

  const [term, search] = useState('');
  const debouncedTerm = useDebouncedValue(term, 250);
  const [state, filter] = useState('');
  const [supplyFilter, setSupplyFilter] = useState<'' | 'eligible' | 'shortfall'>('');
  React.useEffect(() => {
    setQueue(initialQueue);
    setApprovedKg(listing?.approvedKg ?? 0);
  }, [initialQueue, listing]);

  const remainingKg = listing ? listing.totalKg - approvedKg : 0;
  const headPendingSeq = queue.find((r) => r.state === 'pending')?.seq ?? null;

  const visible = useMemo(() => {
    const q = debouncedTerm.trim().toLowerCase();
    return queue.filter((row) => {
      if (state && row.state !== state) return false;
      const isHead = row.state === 'pending' && row.seq === headPendingSeq;
      const hasShortfall = row.state === 'pending' && row.requestedKg > remainingKg;
      if (supplyFilter === 'eligible' && !isHead) return false;
      if (supplyFilter === 'shortfall' && !hasShortfall) return false;
      if (q && !`${row.buyerName} #${row.seq} ${row.seq} ${row.state} ${row.reason ?? ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [queue, state, supplyFilter, debouncedTerm, headPendingSeq, remainingKg]);

  const hasActiveFilters = Boolean(term.trim() || state || supplyFilter);

  const columns = useMemo<ColumnDef<QueueRow>[]>(
    () => [
      {
        key: 'seq',
        label: 'Seq',
        sortValue: (r) => r.seq,
        className: 'whitespace-nowrap',
        render: (row) => (
          <span className="font-mono font-semibold tabular-nums text-[var(--ink)]">
            #{row.seq}
          </span>
        ),
      },
      {
        key: 'buyerName',
        label: 'Buyer',
        sortValue: (r) => r.buyerName,
        render: (row) => (
          <span className="font-semibold text-[var(--ink)]">{row.buyerName}</span>
        ),
      },
      {
        key: 'requestedKg',
        label: 'Requested',
        align: 'right',
        sortValue: (r) => r.requestedKg,
        className: 'whitespace-nowrap',
        render: (row) => {
          const hasShortfall = row.state === 'pending' && row.requestedKg > remainingKg;
          const shortfallKg = row.requestedKg - remainingKg;
          return (
            <div>
              <p className="font-mono font-semibold tabular-nums text-[var(--ink)]">
                {formatTonnes(row.requestedKg)}
              </p>
              {hasShortfall && (
                <p className="text-[11px] font-medium text-[var(--caution-fg)]">
                  Shortfall: {formatTonnes(shortfallKg)}
                </p>
              )}
            </div>
          );
        },
      },
      {
        key: 'state',
        label: 'Status',
        sortValue: (r) => r.state,
        className: 'whitespace-nowrap',
        render: (row) => {
          const isHead = row.state === 'pending' && row.seq === headPendingSeq;
          return (
            <StatusBadge
              label={row.state}
              tone={
                row.state === 'approved'
                  ? 'success'
                  : row.state === 'rejected'
                    ? 'blocked'
                    : isHead
                      ? 'accent'
                      : 'neutral'
              }
            />
          );
        },
      },
      {
        key: 'receivedAt',
        label: 'Received',
        sortValue: (r) => new Date(r.receivedAt).getTime(),
        className: 'whitespace-nowrap text-xs text-[var(--muted)] tabular-nums',
        render: (row) =>
          new Date(row.receivedAt).toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            dateStyle: 'medium',
            timeStyle: 'short',
          }),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'right',
        className: 'whitespace-nowrap',
        render: (row) => {
          const isHead = row.state === 'pending' && row.seq === headPendingSeq;
          const hasShortfall = row.state === 'pending' && row.requestedKg > remainingKg;

          return (
            <div className="inline-flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setSelected(row)}
                title={`View details for #${row.seq}`}
                aria-label={`View details for receipt #${row.seq}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
              >
                <Eye size={14} />
              </button>
              {row.state === 'pending' ? (
                <>
                  <button
                    type="button"
                    disabled={!isHead || hasShortfall}
                    onClick={() => {
                      setError(null);
                      setReason('');
                      setDialogTarget({ row, action: 'approve' });
                    }}
                    title={
                      !isHead
                        ? `Decide #${headPendingSeq} first`
                        : hasShortfall
                          ? 'Insufficient supply for full approval'
                          : `Approve receipt #${row.seq}`
                    }
                    aria-label={`Approve receipt #${row.seq}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
                  >
                    <Check size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={!isHead}
                    onClick={() => {
                      setError(null);
                      setReason('');
                      setDialogTarget({ row, action: 'reject' });
                    }}
                    title={
                      !isHead
                        ? `Decide #${headPendingSeq} first`
                        : `Reject receipt #${row.seq}`
                    }
                    aria-label={`Reject receipt #${row.seq}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </>
              ) : row.allocationId ? (
                <Link
                  href={`/allocations/${row.allocationId}`}
                  title={`View allocation for #${row.seq}`}
                  aria-label={`View allocation for receipt #${row.seq}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723]"
                >
                  <ExternalLink size={14} />
                </Link>
              ) : null}
            </div>
          );
        },
      },
    ],
    [headPendingSeq, remainingKg],
  );

  if (!listing) {
    return (
      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
        No published listing found. Publish a supply listing first.
      </div>
    );
  }

  const pendingCount = queue.filter((r) => r.state === 'pending').length;
  const approvedCount = queue.filter((r) => r.state === 'approved').length;
  const rejectedCount = queue.filter((r) => r.state === 'rejected').length;

  async function submitDecision() {
    if (!dialogTarget) return;
    setSaving(true);
    setError(null);
    const prevQueue = queue;
    const prevApprovedKg = approvedKg;
    const nextState = dialogTarget.action === 'approve' ? 'approved' : 'rejected';
    const submittedReason = reason.trim();

    // Optimistic UI update: reflect decision immediately with rollback on failure
    if (dialogTarget.action === 'approve') {
      setApprovedKg((prev) => prev + dialogTarget.row.requestedKg);
    }
    setQueue((prev) =>
      prev.map((r) =>
        r.id === dialogTarget.row.id
          ? {
              ...r,
              state: nextState,
              reason: submittedReason || r.reason,
              version: r.version + 1,
            }
          : r,
      ),
    );

    try {
      const res = await fetch(
        `/api/v1/requests/${dialogTarget.row.id}/decision`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': crypto.randomUUID(),
          },
          body: JSON.stringify({
            action: dialogTarget.action,
            reason: submittedReason || undefined,
            version: dialogTarget.row.version,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setQueue(prevQueue); // Rollback
        setApprovedKg(prevApprovedKg);
        setError(data.message || 'Decision failed.');
        return;
      }
      setQueue((prev) =>
        prev.map((r) =>
          r.id === dialogTarget.row.id
            ? {
                ...r,
                state: data.state,
                allocationId: data.allocationId,
                reason: submittedReason || r.reason,
              }
            : r,
        ),
      );
      setDialogTarget(null);
      setReason('');
      router.refresh();
    } catch {
      setQueue(prevQueue); // Rollback
      setApprovedKg(prevApprovedKg);
      setError('Network error submitting decision.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <KpiGrid columns={4}>
        <KpiCard
          tone="blue"
          label="Total receipts"
          value={queue.length}
          subtext="Strict FCFS order"
          icon={<ListOrdered className="h-4 w-4" />}
          active={state === ''}
          onClick={() => filter('')}
        />
        <KpiCard
          tone="amber"
          label="Pending review"
          value={pendingCount}
          subtext={headPendingSeq !== null ? `Next eligible: #${headPendingSeq}` : 'All decided'}
          icon={<Clock3 className="h-4 w-4" />}
          active={state === 'pending'}
          onClick={() => filter(state === 'pending' ? '' : 'pending')}
        />
        <KpiCard
          tone="emerald"
          label="Approved"
          value={approvedCount}
          subtext={`${formatTonnes(approvedKg)} granted`}
          icon={<CircleCheck className="h-4 w-4" />}
          active={state === 'approved'}
          onClick={() => filter(state === 'approved' ? '' : 'approved')}
        />
        <KpiCard
          tone="rose"
          label="Rejected"
          value={rejectedCount}
          subtext={`${formatTonnes(remainingKg)} remaining`}
          icon={<XCircle className="h-4 w-4" />}
          active={state === 'rejected'}
          onClick={() => filter(state === 'rejected' ? '' : 'rejected')}
        />
      </KpiGrid>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div>
          <p className="text-xs text-slate-500">
            {listing.siteName} · {listing.startDay} to {listing.endDay} ·{' '}
            {listing.policyVersion.startsWith('rolling')
              ? 'Rolling 3-day window'
              : 'Fixed 3-day blocks'}
          </p>
          <p className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums text-slate-950">
            {formatTonnes(remainingKg)} remaining of{' '}
            {formatTonnes(listing.totalKg)}
          </p>
        </div>
        <div className="text-xs font-semibold text-[var(--accent-hover)] rounded-full bg-[var(--tint)] px-3 py-1.5 self-start sm:self-auto">
          {headPendingSeq !== null
            ? `Next eligible receipt: #${headPendingSeq}`
            : 'All requests decided'}
        </div>
      </div>

      <DataTable
        rows={visible}
        columns={columns}
        rowKey={(row) => row.id}
        showSrNo={false}
        pageSize={10}
        emptyMessage="No matching receipts found."
        headerSlot={
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="mr-auto flex shrink-0 items-center gap-2 text-sm font-bold text-slate-900">
              <span>Receipts</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                {visible.length}
              </span>
            </h2>
            {choices.length > 1 && (
              <select
                aria-label="Published listing"
                value={listing.id}
                onChange={(e) =>
                  router.push('/queue?listingId=' + formatShortId(e.target.value, 'LS'))
                }
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white"
              >
                {choices.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            )}
            <label className="flex h-9 min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-400 focus-within:border-[var(--accent)] focus-within:bg-white sm:max-w-xs">
              <Search size={14} className="shrink-0 text-slate-400" />
              <input
                aria-label="Filter receipts"
                placeholder="Search buyer, #seq, or reason…"
                type="search"
                value={term}
                onChange={(e) => search(e.target.value)}
                className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none"
              />
            </label>
            <select
              aria-label="Receipt status"
              value={state}
              onChange={(e) => filter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white"
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <select
              aria-label="Queue eligibility filter"
              value={supplyFilter}
              onChange={(e) =>
                setSupplyFilter(e.target.value as '' | 'eligible' | 'shortfall')
              }
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white"
            >
              <option value="">All receipts</option>
              <option value="eligible">Next eligible</option>
              <option value="shortfall">Supply shortfall</option>
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  search('');
                  filter('');
                  setSupplyFilter('');
                }}
                title="Reset filters"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
              >
                <RotateCcw size={13} />
                Reset
              </button>
            )}
            {headPendingSeq !== null &&
              !visible.some((r) => r.seq === headPendingSeq) && (
                <button
                  type="button"
                  onClick={() => {
                    search('');
                    filter('pending');
                    setSupplyFilter('');
                  }}
                  className="inline-flex h-9 items-center rounded-xl border border-[#f59723]/40 bg-[#f59723]/10 px-3 text-xs font-semibold text-[#b45309] transition hover:bg-[#f59723]/20 cursor-pointer"
                >
                  Show next eligible (#{headPendingSeq})
                </button>
              )}
          </div>
        }
      />

      <RecordDetailModal
        open={selected !== null}
        title={selected ? `Receipt #${selected.seq}` : ''}
        subtitle={selected?.buyerName}
        badge={
          selected ? (
            <StatusBadge
              label={selected.state}
              tone={
                selected.state === 'approved'
                  ? 'success'
                  : selected.state === 'rejected'
                    ? 'blocked'
                    : selected.seq === headPendingSeq
                      ? 'accent'
                      : 'neutral'
              }
            />
          ) : null
        }
        href={selected?.allocationId ? `/allocations/${selected.allocationId}` : undefined}
        hrefLabel="View Allocation"
        onClose={() => setSelected(null)}
        fields={
          selected
            ? [
                { label: 'Receipt ID', value: selected.id, mono: true, fullWidth: true },
                { label: 'Sequence', value: `#${selected.seq}`, mono: true },
                { label: 'Requested', value: formatTonnes(selected.requestedKg), mono: true },
                { label: 'Buyer', value: selected.buyerName, fullWidth: true },
                { label: 'Site', value: listing.siteName },
                {
                  label: 'Received',
                  value: new Date(selected.receivedAt).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }),
                },
                { label: 'Version', value: `v${selected.version}`, mono: true },
                {
                  label: 'Allocation ID',
                  value: selected.allocationId ?? 'Not allocated',
                  mono: Boolean(selected.allocationId),
                },
                ...(selected.reason
                  ? [{ label: 'Decision Reason', value: selected.reason, fullWidth: true }]
                  : []),
              ]
            : []
        }
      />

      <DecisionDialog
        open={dialogTarget !== null}
        title={
          dialogTarget?.action === 'approve'
            ? `Approve receipt #${dialogTarget.row.seq}?`
            : `Reject receipt #${dialogTarget?.row.seq}?`
        }
        buyer={dialogTarget?.row.buyerName ?? ''}
        site={listing.siteName}
        quantityLabel={
          dialogTarget ? formatTonnes(dialogTarget.row.requestedKg) : ''
        }
        effectSummary={
          dialogTarget?.action === 'approve'
            ? `Atomically deducts ${formatTonnes(dialogTarget.row.requestedKg)} from listing supply and generates daily quota buckets under ${listing.policyVersion}.`
            : 'Marks this receipt rejected with your documented reason. Supply remains unchanged.'
        }
        confirmLabel={
          dialogTarget?.action === 'approve'
            ? 'Confirm approval'
            : 'Confirm rejection'
        }
        confirmTone={dialogTarget?.action === 'reject' ? 'blocked' : 'accent'}
        reasonRequired={dialogTarget?.action === 'reject'}
        reason={reason}
        onReasonChange={setReason}
        saving={saving}
        error={error}
        onConfirm={() => void submitDecision()}
        onClose={() => {
          if (!saving) setDialogTarget(null);
        }}
      />
    </div>
  );
}
