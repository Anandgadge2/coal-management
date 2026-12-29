'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Clock3,
  Eye,
  ListOrdered,
  Play,
  RotateCcw,
  Scale,
  Search,
} from 'lucide-react';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { RecordDetailModal } from '@/components/RecordDetailModal';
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
  const [destinationFilter, setDestinationFilter] = useState<string>('all');
  const [passFilter, setPassFilter] = useState<string>('all');
  const [matching, setMatching] = useState(false);
  const [expiring, setExpiring] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AssignmentRow | null>(null);

  const debouncedSearch = useDebouncedValue(search, 200);

  const destinations = useMemo(
    () =>
      Array.from(new Set(rows.map((r) => r.destination_name).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return rows.filter((r) => {
      if (stateFilter === 'active_group') {
        if (!['assigned', 'active', 'arrived'].includes(r.state)) return false;
      } else if (stateFilter === 'completed_group') {
        if (!['completed', 'admitted'].includes(r.state)) return false;
      } else if (stateFilter !== 'all' && r.state !== stateFilter) {
        return false;
      }
      if (destinationFilter !== 'all' && r.destination_name !== destinationFilter) {
        return false;
      }
      if (passFilter === 'issued' && !r.pass_ref) return false;
      if (passFilter === 'missing' && r.pass_ref) return false;
      if (!q) return true;
      return (
        r.seq.toLowerCase().includes(q) ||
        `#${r.seq}`.toLowerCase().includes(q) ||
        r.booking_ref.toLowerCase().includes(q) ||
        r.plate_no.toLowerCase().includes(q) ||
        r.driver_name.toLowerCase().includes(q) ||
        r.destination_name.toLowerCase().includes(q) ||
        (r.pass_ref ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, debouncedSearch, stateFilter, destinationFilter, passFilter]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      stateFilter !== 'all' ||
      destinationFilter !== 'all' ||
      passFilter !== 'all',
  );

  const totalTonnes = rows.reduce((sum, r) => sum + Number(r.planned_kg) / 1000, 0);
  const completedCount = rows.filter(
    (r) => r.state === 'completed' || r.state === 'admitted',
  ).length;
  const activeCount = rows.filter(
    (r) => r.state === 'assigned' || r.state === 'active' || r.state === 'arrived',
  ).length;

  async function refreshAfterMatch() {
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
  }

  async function handleExpireOverdue() {
    if (expiring || matching) return;
    setExpiring(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/v1/internal/expire-assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        cancelledCount?: number;
      };
      if (!res.ok) {
        setError(data.message || `Failed to expire overdue assignments (${res.status}).`);
        return;
      }
      const cnt = data.cancelledCount ?? 0;
      setNotice(
        cnt > 0
          ? `Released ${cnt} overdue assignment(s), revoked old pass(es), and requeued truck(s) with preferences. Click "Run FIFO Match" to dispatch again.`
          : 'No overdue active assignments found right now.',
      );
      await refreshAfterMatch();
    } catch {
      setError('Network error expiring overdue assignments.');
    } finally {
      setExpiring(false);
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
        quotaBlockedCount?: number;
        quotaWarnings?: string[];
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
      const quotaBlocked = data.quotaBlockedCount ?? 0;
      const firstWarning = data.quotaWarnings?.[0];
      const refs = (data.createdTrips ?? []).map((t) => t.shortRef).join(', ');
      if (matched > 0) {
        setNotice(
          `Matched ${matched} truck(s) and issued QR pass(es)${refs ? `: ${refs}` : ''}.${skipped > 0 ? ` ${skipped} skipped.` : ''}${firstWarning ? ` Note: ${firstWarning}` : ''}`,
        );
      } else if (inspected === 0) {
        setNotice(
          'No waiting trucks found in the FIFO queue. Check in a vehicle on /queue/check-in first.',
        );
      } else if (quotaBlocked > 0 && firstWarning) {
        setError(`Match held to prevent gate denial — ${firstWarning}`);
      } else {
        setNotice(
          `Checked ${inspected} waiting truck(s) — 0 matched. Make sure an open transport booking matches their 3 destination preferences.`,
        );
      }
      await refreshAfterMatch();
    } catch {
      setError('Network error running FIFO match. Please try again.');
    } finally {
      setMatching(false);
    }
  }

  function stateTone(state: string) {
    if (state === 'completed' || state === 'admitted') return 'success' as const;
    if (state === 'cancelled' || state === 'expired') return 'blocked' as const;
    return 'caution' as const;
  }

  const columns = useMemo<ColumnDef<AssignmentRow>[]>(
    () => [
      {
        key: 'seq',
        label: 'Seq',
        sortValue: (r) => Number(r.seq) || 0,
        className: 'whitespace-nowrap',
        render: (r) => (
          <span className="font-mono font-bold tabular-nums text-[var(--ink)]">
            #{r.seq}
          </span>
        ),
      },
      {
        key: 'pass_ref',
        label: 'Pass Ref',
        sortValue: (r) => r.pass_ref ?? '',
        className: 'whitespace-nowrap',
        render: (r) =>
          r.pass_ref ? (
            <button
              type="button"
              onClick={() => setSelected(r)}
              title={`View details for pass ${r.pass_ref}`}
              className="font-mono text-xs font-bold text-[#f59723] underline-offset-4 hover:underline cursor-pointer"
            >
              {r.pass_ref}
            </button>
          ) : (
            <span className="text-xs text-[var(--muted)]">—</span>
          ),
      },
      {
        key: 'booking_ref',
        label: 'Booking',
        sortValue: (r) => r.booking_ref,
        className: 'whitespace-nowrap font-mono text-xs font-semibold text-[var(--ink)]',
        render: (r) => r.booking_ref,
      },
      {
        key: 'plate_no',
        label: 'Vehicle / Driver',
        sortValue: (r) => r.plate_no,
        render: (r) => (
          <div>
            <p className="font-semibold text-[var(--ink)]">{r.plate_no}</p>
            <p className="text-[11px] text-[var(--muted)]">{r.driver_name}</p>
          </div>
        ),
      },
      {
        key: 'destination_name',
        label: 'Destination',
        sortValue: (r) => r.destination_name,
        className: 'text-[var(--ink)]',
        render: (r) => r.destination_name,
      },
      {
        key: 'planned_kg',
        label: 'Planned (t)',
        align: 'right',
        sortValue: (r) => Number(r.planned_kg) || 0,
        className: 'whitespace-nowrap font-mono font-semibold tabular-nums text-[var(--ink)]',
        render: (r) => (Number(r.planned_kg) / 1000).toFixed(3),
      },
      {
        key: 'adjusted_deadline',
        label: 'Adjusted Deadline',
        sortValue: (r) => new Date(r.adjusted_deadline).getTime() || 0,
        className: 'whitespace-nowrap text-xs text-[var(--muted)] tabular-nums',
        render: (r) =>
          new Date(r.adjusted_deadline).toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            dateStyle: 'medium',
            timeStyle: 'short',
          }),
      },
      {
        key: 'state',
        label: 'State',
        align: 'center',
        sortValue: (r) => r.state,
        className: 'whitespace-nowrap',
        render: (r) => (
          <StatusBadge
            label={r.state.replaceAll('_', ' ')}
            tone={stateTone(r.state)}
          />
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'right',
        className: 'whitespace-nowrap',
        render: (r) => (
          <button
            type="button"
            onClick={() => setSelected(r)}
            title={`View details for #${r.seq}`}
            aria-label={`View details for assignment #${r.seq}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
          >
            <Eye size={14} />
          </button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      {/* Action Bar (no duplicate refresh — refresh lives in the top navbar) */}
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

        {canRunMatch && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={expiring || matching}
              onClick={handleExpireOverdue}
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-amber-500/40 bg-[var(--caution-bg)] px-3 text-xs font-bold text-[var(--caution-fg)] transition hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <Clock3 size={13} className={expiring ? 'animate-spin' : ''} />
              {expiring ? 'Requeueing…' : 'Expire Overdue'}
            </button>
            <button
              type="button"
              disabled={matching || expiring}
              onClick={handleRunMatch}
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-xs font-bold text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
            >
              <Play size={13} className={matching ? 'animate-pulse' : ''} />
              {matching ? 'Matching…' : 'Run FIFO Match'}
            </button>
          </div>
        )}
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
          active={stateFilter === 'all'}
          onClick={() => setStateFilter('all')}
        />
        <KpiCard
          tone="amber"
          label="Active / Pending"
          value={activeCount}
          subtext="Within reporting window"
          icon={<Clock3 className="h-4 w-4" />}
          active={stateFilter === 'active_group'}
          onClick={() =>
            setStateFilter((prev) =>
              prev === 'active_group' ? 'all' : 'active_group',
            )
          }
        />
        <KpiCard
          tone="emerald"
          label="Completed / Admitted"
          value={completedCount}
          subtext="Successfully dispatched"
          icon={<CheckCircle2 className="h-4 w-4" />}
          active={stateFilter === 'completed_group'}
          onClick={() =>
            setStateFilter((prev) =>
              prev === 'completed_group' ? 'all' : 'completed_group',
            )
          }
        />
        <KpiCard
          tone="teal"
          label="Planned Tonnage"
          value={`${totalTonnes.toFixed(1)} t`}
          subtext="Across listed assignments"
          icon={<Scale className="h-4 w-4" />}
        />
      </KpiGrid>

      <DataTable
        rows={filtered}
        columns={columns}
        rowKey={(r) => r.id}
        showSrNo={false}
        pageSize={10}
        emptyMessage={
          rows.length === 0
            ? waiting > 0 && openBookings > 0
              ? `No automated FIFO assignments recorded yet. There are ${waiting} waiting truck(s) and ${openBookings} open booking(s) — click "Run FIFO Match" above.`
              : 'No automated FIFO assignments recorded yet. Ensure you have at least 1 waiting truck (/queue/check-in) and 1 open booking (/association/bookings), then click "Run FIFO Match".'
            : 'No assignments match your current search and filters.'
        }
        headerSlot={
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="mr-auto flex shrink-0 items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-900">
              <span>Assignments</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                {filtered.length}
              </span>
            </h2>

            <label className="flex h-9 min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-400 focus-within:border-[var(--accent)] focus-within:bg-white sm:max-w-xs">
              <Search size={14} className="shrink-0 text-slate-400" />
              <input
                type="search"
                aria-label="Search assignments"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search plate, driver, booking, pass…"
                className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none"
              />
            </label>

            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              aria-label="Filter by state"
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white"
            >
              <option value="all">All states</option>
              <option value="active_group">Active / Pending</option>
              <option value="completed_group">Completed / Admitted</option>
              <option value="active">Active</option>
              <option value="assigned">Assigned</option>
              <option value="arrived">Arrived</option>
              <option value="admitted">Admitted</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="expired">Expired</option>
            </select>

            <select
              value={destinationFilter}
              onChange={(e) => setDestinationFilter(e.target.value)}
              aria-label="Filter by destination"
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white"
            >
              <option value="all">All destinations</option>
              {destinations.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={passFilter}
              onChange={(e) => setPassFilter(e.target.value)}
              aria-label="Filter by pass status"
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white"
            >
              <option value="all">All passes</option>
              <option value="issued">Pass issued</option>
              <option value="missing">No pass</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStateFilter('all');
                  setDestinationFilter('all');
                  setPassFilter('all');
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

      <RecordDetailModal
        open={selected !== null}
        title={selected?.pass_ref || (selected ? `Assignment #${selected.seq}` : '')}
        subtitle={
          selected ? `${selected.plate_no} · ${selected.driver_name}` : undefined
        }
        badge={
          selected ? (
            <StatusBadge
              label={selected.state.replaceAll('_', ' ')}
              tone={stateTone(selected.state)}
            />
          ) : null
        }
        onClose={() => setSelected(null)}
        fields={
          selected
            ? [
                { label: 'Assignment ID', value: selected.id, mono: true, fullWidth: true },
                { label: 'Queue Sequence', value: `#${selected.seq}`, mono: true },
                {
                  label: 'Pass Ref',
                  value: selected.pass_ref || 'Not issued',
                  mono: Boolean(selected.pass_ref),
                },
                { label: 'Booking Ref', value: selected.booking_ref, mono: true },
                {
                  label: 'Planned Tonnage',
                  value: `${(Number(selected.planned_kg) / 1000).toFixed(3)} t`,
                  mono: true,
                },
                { label: 'Vehicle Plate', value: selected.plate_no, mono: true },
                { label: 'Driver', value: selected.driver_name },
                { label: 'Destination', value: selected.destination_name, fullWidth: true },
                {
                  label: 'Adjusted Deadline',
                  value: new Date(selected.adjusted_deadline).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }),
                  fullWidth: true,
                },
              ]
            : []
        }
      />
    </div>
  );
}
