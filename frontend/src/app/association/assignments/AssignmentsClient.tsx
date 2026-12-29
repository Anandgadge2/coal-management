'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Clock3,
  ListOrdered,
  Play,
  Scale,
  Search,
  RefreshCw,
} from 'lucide-react';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { PaginationBar } from '@/components/PaginationBar';
import { StatusBadge } from '@/components/StatusBadge';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

export interface AssignmentRow {
  id: string;
  seq: string;
  booking_ref: string;
  plate_no: string;
  driver_name: string;
  destination_name: string;
  planned_kg: string;
  adjusted_deadline: string;
  state: string;
  pass_ref: string | null;
}

export function AssignmentsClient({
  initialRows,
  waitingQueueCount,
  openBookingCount,
  canRunMatch,
}: {
  initialRows: AssignmentRow[];
  waitingQueueCount: number;
  openBookingCount: number;
  canRunMatch: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<AssignmentRow[]>(initialRows);
  const [waiting, setWaiting] = useState(waitingQueueCount);
  const [openBookings, setOpenBookings] = useState(openBookingCount);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [matching, setMatching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(search, 200);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return rows.filter((r) => {
      if (stateFilter !== 'all' && r.state !== stateFilter) return false;
      if (!q) return true;
      return (
        r.seq.toLowerCase().includes(q) ||
        r.booking_ref.toLowerCase().includes(q) ||
        r.plate_no.toLowerCase().includes(q) ||
        r.driver_name.toLowerCase().includes(q) ||
        r.destination_name.toLowerCase().includes(q) ||
        (r.pass_ref ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, debouncedSearch, stateFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const totalTonnes = rows.reduce((sum, r) => sum + Number(r.planned_kg) / 1000, 0);
  const completedCount = rows.filter((r) => r.state === 'completed' || r.state === 'admitted').length;
  const activeCount = rows.filter((r) => r.state === 'assigned' || r.state === 'active' || r.state === 'arrived').length;

  async function refreshList() {
    setRefreshing(true);
    try {
      const [assignRes, qRes, bRes] = await Promise.all([
        fetch('/api/v1/assignments', { cache: 'no-store' }),
        fetch('/api/v1/queue?status=waiting', { cache: 'no-store' }),
        fetch('/api/v1/transport-bookings?status=open', { cache: 'no-store' }),
      ]);
      if (assignRes.ok) {
        const data = (await assignRes.json()) as { items?: AssignmentRow[] };
        setRows(data.items ?? []);
      }
      if (qRes.ok) {
        const qData = (await qRes.json()) as { items?: unknown[] };
        setWaiting(qData.items?.length ?? 0);
      }
      if (bRes.ok) {
        const bData = (await bRes.json()) as { items?: unknown[] };
        setOpenBookings(bData.items?.length ?? 0);
      }
      router.refresh();
    } finally {
      setRefreshing(false);
    }
  }

  async function handleRunMatch() {
    if (matching) return;
    setMatching(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/v1/internal/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        matchedCount?: number;
        skippedCount?: number;
        inspected?: number;
        createdTrips?: Array<{ shortRef: string }>;
      };
      if (!res.ok) {
        setError(data.message || `FIFO match failed (${res.status}).`);
        return;
      }
      const matched = data.matchedCount ?? 0;
      const skipped = data.skippedCount ?? 0;
      const inspected = data.inspected ?? 0;
      const refs = (data.createdTrips ?? []).map((t) => t.shortRef).join(', ');
      if (matched > 0) {
        setNotice(
          `Matched ${matched} truck(s) and issued QR pass(es)${refs ? `: ${refs}` : ''}.${skipped > 0 ? ` ${skipped} skipped (no matching open booking).` : ''}`,
        );
      } else if (inspected === 0) {
        setNotice('No waiting trucks found in the FIFO queue. Check in a vehicle on /queue/check-in first.');
      } else {
        setNotice(
          `Checked ${inspected} waiting truck(s) — 0 matched. Make sure an open transport booking matches their 3 destination preferences.`,
        );
      }
      await refreshList();
    } catch {
      setError('Network error running FIFO match. Please try again.');
    } finally {
      setMatching(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--muted)]">
          <span>
            Waiting trucks:{' '}
            <strong className="font-mono text-[var(--ink)]">{waiting}</strong>
          </span>
          <span className="opacity-40">•</span>
          <span>
            Open bookings:{' '}
            <strong className="font-mono text-[var(--ink)]">{openBookings}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={refreshing || matching}
            onClick={refreshList}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>

          {canRunMatch && (
            <button
              type="button"
              disabled={matching}
              onClick={handleRunMatch}
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-xs font-bold text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
            >
              <Play size={13} className={matching ? 'animate-pulse' : ''} />
              {matching ? 'Matching…' : 'Run FIFO Match'}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-[var(--radius-control)] border border-emerald-500/35 bg-[var(--success-bg)] px-4 py-3 text-xs font-semibold text-[var(--success-fg)]"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-control)] border border-rose-500/35 bg-[var(--blocked-bg)] px-4 py-3 text-xs font-semibold text-[var(--blocked-fg)]"
        >
          {error}
        </div>
      )}

      <KpiGrid columns={4}>
        <KpiCard
          tone="blue"
          label="Total Assignments"
          value={rows.length}
          subtext="All FIFO matches"
          icon={<ListOrdered className="h-4 w-4" />}
        />
        <KpiCard
          tone="amber"
          label="Active / Pending"
          value={activeCount}
          subtext="Within reporting window"
          icon={<Clock3 className="h-4 w-4" />}
        />
        <KpiCard
          tone="emerald"
          label="Completed / Admitted"
          value={completedCount}
          subtext="Successfully dispatched"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          tone="teal"
          label="Planned Tonnage"
          value={`${totalTonnes.toFixed(1)} t`}
          subtext="Across listed assignments"
          icon={<Scale className="h-4 w-4" />}
        />
      </KpiGrid>

      <div className="overflow-hidden rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-xs">
        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
              Assignments
            </h2>
            <span className="rounded bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--muted)]">
              {filtered.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search plate, booking, pass…"
                className="h-9 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] pl-8 pr-3 text-xs text-[var(--ink)] placeholder:text-[var(--muted)]"
              />
            </div>

            <select
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by state"
              className="h-9 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-xs font-medium text-[var(--ink)]"
            >
              <option value="all">All states</option>
              <option value="active">Active</option>
              <option value="arrived">Arrived</option>
              <option value="admitted">Admitted</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[var(--line-soft)] text-sm">
            <thead className="bg-[var(--surface-elevated)] text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              <tr>
                <th className="w-16 px-4 py-3 text-center">Sr. No.</th>
                <th className="px-4 py-3">Seq</th>
                <th className="px-4 py-3">Pass Ref</th>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Vehicle / Driver</th>
                <th className="px-4 py-3">Destination</th>
                <th className="px-4 py-3 text-right">Planned (t)</th>
                <th className="px-4 py-3">Adjusted Deadline</th>
                <th className="px-4 py-3 text-center">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line-soft)]">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-[var(--muted)]">
                    <p className="font-medium text-[var(--ink)]">
                      No automated FIFO assignments recorded yet.
                    </p>
                    <p className="mt-1 text-xs">
                      {waiting > 0 && openBookings > 0
                        ? `There are ${waiting} waiting truck(s) and ${openBookings} open booking(s) — click "Run FIFO Match" above.`
                        : 'Ensure you have at least 1 waiting truck (/queue/check-in) and 1 open booking (/association/bookings), then click "Run FIFO Match".'}
                    </p>
                  </td>
                </tr>
              ) : (
                pagedRows.map((r, i) => (
                  <tr key={r.id} className="hover:bg-[var(--surface-elevated)]/60">
                    <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-[var(--muted)] tabular-nums">
                      {(safePage - 1) * pageSize + i + 1}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold tabular-nums text-[var(--ink)]">
                      #{r.seq}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[var(--accent)]">
                      {r.pass_ref || '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[var(--ink)]">
                      {r.booking_ref}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[var(--ink)]">{r.plate_no}</p>
                      <p className="text-[11px] text-[var(--muted)]">{r.driver_name}</p>
                    </td>
                    <td className="px-4 py-3.5 text-[var(--ink)]">{r.destination_name}</td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[var(--ink)]">
                      {(Number(r.planned_kg) / 1000).toFixed(3)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)] tabular-nums">
                      {new Date(r.adjusted_deadline).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <StatusBadge
                        label={r.state.replaceAll('_', ' ')}
                        tone={
                          r.state === 'completed' || r.state === 'admitted'
                            ? 'success'
                            : r.state === 'cancelled' || r.state === 'expired'
                              ? 'blocked'
                              : 'caution'
                        }
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={safePage}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
