'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ListOrdered, Clock3, CircleCheck, XCircle } from 'lucide-react';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { StatusBadge } from '@/components/StatusBadge';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { PaginationBar } from '@/components/PaginationBar';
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

  const [term, search] = useState('');
  const debouncedTerm = useDebouncedValue(term, 250);
  const [state, filter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  React.useEffect(() => {
    setQueue(initialQueue);
    setApprovedKg(listing?.approvedKg ?? 0);
    setPage(1);
  }, [initialQueue, listing]);
  const visible = React.useMemo(
    () =>
      queue.filter(
        (row) =>
          (!state || row.state === state) &&
          (row.buyerName + ' #' + row.seq)
            .toLowerCase()
            .includes(debouncedTerm.trim().toLowerCase()),
      ),
    [queue, state, debouncedTerm],
  );
  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedVisible = React.useMemo(
    () => visible.slice((safePage - 1) * pageSize, safePage * pageSize),
    [visible, safePage, pageSize],
  );
  if (!listing) {
    return (
      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
        No published listing found. Publish a supply listing first.
      </div>
    );
  }

  const remainingKg = listing.totalKg - approvedKg;
  const headPendingSeq = queue.find((r) => r.state === 'pending')?.seq ?? null;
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

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 border-b border-slate-100 p-3.5 sm:p-4">
          <h2 className="text-sm font-bold text-slate-900 shrink-0 mr-auto">
            Receipts <span className="ml-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">{visible.length}</span>
          </h2>
          {choices.length > 1 && (
            <select
              aria-label="Published listing"
              value={listing.id}
              onChange={(e) =>
                router.push('/queue?listingId=' + formatShortId(e.target.value, 'LS'))
              }
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
            >
              {choices.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          )}
          <label className="flex h-9 flex-1 min-w-[200px] sm:max-w-xs items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:border-[var(--accent)] focus-within:bg-white">
            <input
              aria-label="Filter receipts"
              placeholder="Buyer or receipt number"
              type="search"
              value={term}
              onChange={(e) => {
                search(e.target.value);
                setPage(1);
              }}
              className="w-full bg-transparent text-xs text-slate-900 outline-none"
            />
          </label>
          <select
            aria-label="Receipt status"
            value={state}
            onChange={(e) => {
              filter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          {headPendingSeq !== null &&
            !visible.some((r) => r.seq === headPendingSeq) && (
              <button
                className="secondary"
                onClick={() => {
                  search('');
                  filter('pending');
                }}
              >
                Show next eligible
              </button>
            )}
        </div>
        {!visible.length && <p className="p-5">No matching receipts</p>}
        <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 border-b border-[var(--line-soft)] text-xs font-medium text-[var(--muted)] bg-[var(--canvas)]/60">
          <div className="col-span-1">Seq</div>
          <div className="col-span-3">Buyer</div>
          <div className="col-span-2 text-right">Requested</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-4 text-right">Action</div>
        </div>

        <div className="divide-y divide-[var(--line-soft)]">
          {pagedVisible.map((row) => {
            const isHead =
              row.state === 'pending' && row.seq === headPendingSeq;
            const hasShortfall =
              row.state === 'pending' && row.requestedKg > remainingKg;
            const shortfallKg = row.requestedKg - remainingKg;

            return (
              <div
                key={row.id}
                className={`p-5 md:px-6 md:py-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center ${
                  isHead ? 'bg-[var(--tint)]/35' : ''
                }`}
              >
                <div className="md:col-span-1 font-semibold tabular-nums text-[var(--ink)]">
                  #{row.seq}
                </div>
                <div className="md:col-span-3">
                  <p className="font-medium text-[var(--ink)]">
                    {row.buyerName}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {new Date(row.receivedAt).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>
                <div className="md:col-span-2 md:text-right">
                  <p className="font-semibold tabular-nums text-[var(--ink)]">
                    {formatTonnes(row.requestedKg)}
                  </p>
                  {hasShortfall ? (
                    <p className="text-xs font-medium text-[var(--caution-fg)]">
                      Shortfall: {formatTonnes(shortfallKg)}
                    </p>
                  ) : null}
                </div>
                <div className="md:col-span-2">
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
                </div>
                <div className="md:col-span-4 flex flex-wrap items-center md:justify-end gap-2">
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
                              : 'Approve request'
                        }
                        className="min-h-[40px] rounded-[var(--radius-control)] bg-[var(--accent)] px-3.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-40"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={!isHead}
                        onClick={() => {
                          setError(null);
                          setReason('');
                          setDialogTarget({ row, action: 'reject' });
                        }}
                        className="min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--blocked-fg)] hover:bg-[var(--blocked-bg)] disabled:opacity-40"
                      >
                        Reject
                      </button>
                    </>
                  ) : row.allocationId ? (
                    <Link
                      href={`/allocations/${row.allocationId}`}
                      className="min-h-[40px] inline-flex items-center rounded-[var(--radius-control)] border border-[var(--line)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--canvas)]"
                    >
                      View allocation
                    </Link>
                  ) : (
                    <span className="text-xs text-[var(--muted)]">
                      {row.reason}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <PaginationBar
          page={safePage}
          pageSize={pageSize}
          totalItems={visible.length}
          onPageChange={setPage}
          pageSizeOptions={[10, 25, 50]}
          onPageSizeChange={setPageSize}
        />
      </div>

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
