'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Send,
  Search,
  Download,
  ArrowUpRight,
  Boxes,
  CircleCheck,
  Clock3,
  MapPin,
  ChevronDown,
  X,
  CalendarDays,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { QuantityField } from '@/components/QuantityField';
import { StatusBadge } from '@/components/StatusBadge';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { PaginationBar } from '@/components/PaginationBar';
import { formatNumericInput, formatTonnes, parseTonnesToKg } from '@/domain/format';

interface ListingItem {
  id: string;
  siteId: string;
  siteName: string;
  grade: string;
  openAt: string;
  closeAt: string;
  startDay: string;
  endDay: string;
  totalKg: number;
  approvedKg: number;
  status: string;
  policyVersion: string;
  version: number;
  pendingCount: number;
}

export function SupplyClient({
  sites,
  initialListings,
}: {
  sites: Array<{ id: string; name: string; code: string }>;
  initialListings: ListingItem[];
}) {
  const router = useRouter();
  const [listings, setListings] = useState(initialListings);
  React.useEffect(() => {
    setListings(initialListings);
  }, [initialListings]);
  const [search, query] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const [status, filter] = useState('');
  const [sort, order] = useState('Latest');
  const [page, go] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [preview, review] = useState<ListingItem | null>(null);
  const dialog = React.useRef<HTMLDialogElement>(null);
  const ist = (offset = 0) =>
    new Date(Date.now() + 19800000 + offset * 86400000)
      .toISOString()
      .slice(0, 16);
  const [opens, setOpens] = useState(() => ist());
  const [closes, setCloses] = useState(() => ist(20));
  const [showForm, setShowForm] = useState(false);
  const [siteId, setSiteId] = useState(sites[0]?.id ?? '');
  const [grade, setGrade] = useState('G-11 Thermal Coal');
  const [tonnes, setTonnes] = useState('100000');
  const [startDay, setStartDay] = useState(() => ist().slice(0, 10));
  const [endDay, setEndDay] = useState(() => {
    return ist(29).slice(0, 10);
  });
  const [policyVersion, setPolicyVersion] = useState<
    'rolling_3d_v1' | 'fixed_3d_v1'
  >('rolling_3d_v1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<ListingItem | null>(null);
  const [editGrade, setEditGrade] = useState('');
  const [editTonnes, setEditTonnes] = useState('');
  const [editStartDay, setEditStartDay] = useState('');
  const [editEndDay, setEditEndDay] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ListingItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function openEditListing(item: ListingItem) {
    setEditTarget(item);
    setEditGrade(item.grade);
    setEditTonnes(formatNumericInput(String(item.totalKg / 1000)));
    setEditStartDay(item.startDay);
    setEditEndDay(item.endDay);
    setEditError(null);
  }

  async function submitEditListing(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setEditError(null);
    const parsed = parseTonnesToKg(editTonnes);
    if (!parsed.ok) {
      setEditError(parsed.error);
      return;
    }
    setEditBusy(true);
    try {
      const res = await fetch(`/api/v1/listings/${editTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade: editGrade.trim(),
          totalKg: parsed.kg,
          startDay: editStartDay,
          endDay: editEndDay,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.message || 'Could not update listing.');
        return;
      }
      setNotice(`Updated listing "${editGrade.trim()}" (${editTarget.siteName}).`);
      setEditTarget(null);
      router.refresh();
    } catch {
      setEditError('Network error updating listing.');
    } finally {
      setEditBusy(false);
    }
  }

  async function confirmDeleteListing() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/v1/listings/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.message || 'Could not delete listing.');
        return;
      }
      setNotice(`Deleted listing "${deleteTarget.grade}" (${deleteTarget.siteName}).`);
      setDeleteTarget(null);
      router.refresh();
    } catch {
      setDeleteError('Network error deleting listing.');
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleCreateDraft(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const parsed = parseTonnesToKg(tonnes);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setSaving(true);
    try {
      const openAt = new Date(opens + ':00+05:30').toISOString();
      const closeAt = new Date(closes + ':00+05:30').toISOString();
      if (closeAt <= openAt || Date.parse(closeAt) <= Date.now()) {
        setError('Choose a future closing time after opening.');
        return;
      }
      const res = await fetch('/api/v1/listings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({
          siteId,
          grade,
          totalKg: parsed.kg,
          openAt,
          closeAt,
          startDay,
          endDay,
          policyVersion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not save draft.');
        return;
      }
      setNotice(
        data.overlapWarning
          ? 'Draft saved. Note: dates overlap an existing listing at this site — review before publishing.'
          : 'Draft listing saved. Preview and publish when ready.',
      );
      setShowForm(false);
      router.refresh();
      filter('');
      query('');
      go(0);
      order('Latest');
    } catch {
      setError('Network error saving draft.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish(item: ListingItem) {
    setError(null);
    setNotice(null);
    setSaving(true);
    const snapshot = listings;
    // Optimistic UI update: immediately reflect published state before server confirmation
    setListings((prev) =>
      prev.map((l) =>
        l.id === item.id ? { ...l, status: 'published', version: l.version + 1 } : l,
      ),
    );
    try {
      const res = await fetch(`/api/v1/listings/${item.id}/publish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ version: item.version }),
      });
      const data = await res.json();
      if (!res.ok) {
        setListings(snapshot); // Rollback on failure
        setError(data.message || 'Failed to publish.');
        return;
      }
      filter('');
      go(0);
      setNotice(
        'Listing published. Requests follow the selected opening and closing times.',
      );
      router.refresh();
    } catch {
      setListings(snapshot); // Rollback on network error
      setError('Network error publishing listing.');
    } finally {
      setSaving(false);
    }
  }

  const totalPublishedKg = React.useMemo(
    () =>
      listings
        .filter((l) => l.status === 'published')
        .reduce((s, l) => s + l.totalKg, 0),
    [listings],
  );
  const totalApprovedKg = React.useMemo(
    () =>
      listings
        .filter((l) => l.status === 'published')
        .reduce((s, l) => s + l.approvedKg, 0),
    [listings],
  );

  const pending = React.useMemo(
    () => listings.filter((l) => l.status === 'published' && l.pendingCount > 0),
    [listings],
  );
  const remaining = React.useCallback(
    (l: ListingItem) => l.totalKg - l.approvedKg,
    [],
  );
  function inspect(metric: string) {
    filter(metric);
    query('');
    go(0);
    order(
      metric === 'pending'
        ? 'Pending'
        : metric === 'available'
          ? 'Available'
          : 'Latest',
    );
    requestAnimationFrame(() => {
      const panel = document.getElementById('listings');
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: 'start' });
    });
  }
  const shown = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = listings.filter(
      (l) =>
        (!status ||
          l.status === status ||
          (l.status === 'published' &&
            ((status === 'pending' && l.pendingCount > 0) ||
              (status === 'approved' && l.approvedKg > 0) ||
              (status === 'available' && l.totalKg > l.approvedKg)))) &&
        [l.siteName, l.grade, l.startDay, l.endDay]
          .join(' ')
          .toLowerCase()
          .includes(q),
    );
    if (sort === 'Available') list.sort((a, b) => remaining(b) - remaining(a));
    if (sort === 'Pending') list.sort((a, b) => b.pendingCount - a.pendingCount);
    if (sort === 'Ending') list.sort((a, b) => a.endDay.localeCompare(b.endDay));
    return list;
  }, [listings, status, debouncedSearch, sort, remaining]);
  const index = Math.min(
    page,
    Math.max(0, Math.ceil(shown.length / pageSize) - 1),
  );
  const pagedShown = React.useMemo(
    () => shown.slice(index * pageSize, index * pageSize + pageSize),
    [shown, index, pageSize],
  );
  const pct = totalPublishedKg
    ? (100 * (totalPublishedKg - totalApprovedKg)) / totalPublishedKg
    : 0;
  const date = (v: string) =>
    new Date(v).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
  const time = (v: string) =>
    new Date(v).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  function download() {
    const csv = [
      [
        'Site',
        'Grade',
        'Status',
        'Lifting start',
        'Lifting end',
        'Total kg',
        'Approved kg',
        'Unallocated kg',
        'Pending requests',
      ],
      ...shown.map((l) => [
        l.siteName,
        l.grade,
        l.status,
        l.startDay,
        l.endDay,
        l.totalKg,
        l.approvedKg,
        remaining(l),
        l.pendingCount,
      ]),
    ]
      .map((row) =>
        row
          .map(
            (cell) =>
              '"' +
              String(cell)
                .replace(/^([\s]*[=+@-])/, "'$1")
                .replaceAll('"', '""') +
              '"',
          )
          .join(','),
      )
      .join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }),
    );
    link.download = 'supply-' + ist().slice(0, 10) + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <div className="supply">
      <div className="supplyActions" data-tour="supplier.actions">
        <button
          className="secondary"
          disabled={!shown.length}
          onClick={download}
        >
          <Download size={16} />
          Export CSV
        </button>
        <button
          className="primary"
          onClick={() => {
            setShowForm(!showForm);
            setError(null);
            setNotice(null);
          }}
        >
          {showForm ? <X size={18} /> : <Plus size={18} />}
          {showForm ? 'Close form' : 'New supply draft'}
        </button>
      </div>
      {notice ? (
        <div
          role="status"
          className="rounded-[12px] border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-3 text-sm text-[#14532D]"
        >
          {notice}
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="rounded-[12px] border border-[#F8CECC] bg-[var(--blocked-bg)] px-4 py-3 text-sm text-[var(--blocked-fg)]"
        >
          {error}
        </div>
      ) : null}

      {showForm ? (
        <form
          onSubmit={handleCreateDraft}
          className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Create monthly supply draft
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="supply-site"
                className="block text-xs font-medium text-[var(--ink)]"
              >
                Site
              </label>
              <select
                id="supply-site"
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="supply-grade"
                className="block text-xs font-medium text-[var(--ink)]"
              >
                Coal grade
              </label>
              <input
                id="supply-grade"
                type="text"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              />
            </div>
            <label className="dateField">
              Requests open (IST)
              <input
                type="datetime-local"
                required
                value={opens}
                onChange={(e) => setOpens(e.target.value)}
              />
            </label>
            <label className="dateField">
              Requests close (IST)
              <input
                type="datetime-local"
                required
                value={closes}
                onChange={(e) => setCloses(e.target.value)}
              />
            </label>
            <QuantityField
              label="Total supply"
              value={tonnes}
              onChange={setTonnes}
              required
            />
            <div className="space-y-1.5">
              <label
                htmlFor="supply-policy"
                className="block text-xs font-medium text-[var(--ink)]"
              >
                Lifting policy version
              </label>
              <select
                id="supply-policy"
                value={policyVersion}
                onChange={(e) =>
                  setPolicyVersion(
                    e.target.value as 'rolling_3d_v1' | 'fixed_3d_v1',
                  )
                }
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="rolling_3d_v1">Rolling 3-day window</option>
                <option value="fixed_3d_v1">Fixed 3-day blocks</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="supply-start"
                className="block text-xs font-medium text-[var(--ink)]"
              >
                Lifting start day (IST)
              </label>
              <input
                id="supply-start"
                type="date"
                required
                value={startDay}
                onChange={(e) => setStartDay(e.target.value)}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="supply-end"
                className="block text-xs font-medium text-[var(--ink)]"
              >
                Lifting end day (IST)
              </label>
              <input
                id="supply-end"
                type="date"
                required
                value={endDay}
                onChange={(e) => setEndDay(e.target.value)}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-4 text-sm font-medium text-[var(--ink)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--accent)] px-5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save draft'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="panorama">
        <button
          className="inspect"
          aria-label="Show listings with available supply"
          onClick={() => inspect('available')}
        />
        <div>
          <span>Available supply</span>
          <h2>
            {formatTonnes(totalPublishedKg - totalApprovedKg, false)}{' '}
            <small>t</small>
          </h2>
          <progress
            aria-label="Published supply remaining"
            value={pct}
            max={100}
          />
          <p>
            {Number(pct.toFixed(2))}% remaining <span>·</span>{' '}
            {listings.filter((l) => l.status === 'published').length} published
          </p>
        </div>
      </div>
      <KpiGrid columns={4}>
        <KpiCard
          tone="blue"
          label="Total published"
          value={formatTonnes(totalPublishedKg)}
          subtext={`${listings.length} listing${listings.length === 1 ? '' : 's'} total`}
          icon={<Boxes className="h-4 w-4" />}
          active={status === 'published'}
          onClick={() => inspect('published')}
        />
        <KpiCard
          tone="teal"
          label="Approved supply"
          value={formatTonnes(totalApprovedKg)}
          subtext={`${totalPublishedKg > 0 ? ((totalApprovedKg / totalPublishedKg) * 100).toFixed(1) : '0.0'}% allocated`}
          icon={<CircleCheck className="h-4 w-4" />}
          active={status === 'approved'}
          onClick={() => inspect('approved')}
        />
        <KpiCard
          tone="emerald"
          label="Available balance"
          value={formatTonnes(totalPublishedKg - totalApprovedKg)}
          subtext={`${Number(pct.toFixed(1))}% open to request`}
          icon={<ArrowUpRight className="h-4 w-4" />}
          active={status === 'available'}
          onClick={() => inspect('available')}
        />
        <KpiCard
          tone="amber"
          label="Pending requests"
          value={pending.reduce((n, l) => n + l.pendingCount, 0)}
          subtext="Waiting FCFS review"
          icon={<Clock3 className="h-4 w-4" />}
          active={status === 'pending'}
          dataTour="supplier.kpi.queue"
          onClick={() => inspect('pending')}
        />
      </KpiGrid>
      <section
        id="listings"
        data-tour="supplier.listings"
        aria-label="Filtered site listings"
        tabIndex={-1}
        className="register"
      >
        <div className="tools">
          <h2>
            Site listings <small>{shown.length}</small>
          </h2>
          <label className="field">
            <Search size={17} />
            <input
              aria-label="Search listings"
              type="search"
              placeholder="Search site or grade"
              value={search}
              onChange={(e) => {
                query(e.target.value);
                go(0);
              }}
            />
          </label>
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => {
              filter(e.target.value);
              go(0);
            }}
          >
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="closed">Closed</option>
            <option value="approved">With approvals</option>
            <option value="pending">Pending review</option>
            <option value="available">Available supply</option>
          </select>
          <select
            aria-label="Sort listings"
            value={sort}
            onChange={(e) => {
              order(e.target.value);
              go(0);
            }}
          >
            <option value="Latest">Newest first</option>
            <option value="Available">Most available</option>
            <option value="Pending">Most pending</option>
            <option value="Ending">Ending soon</option>
          </select>
        </div>
        {!shown.length && (
          <div className="p-8 text-center">
            {listings.length ? (
              <button
                className="underline"
                onClick={() => {
                  query('');
                  filter('');
                }}
              >
                No matches. Reset filters
              </button>
            ) : (
              'Create your first supply draft to get started.'
            )}
          </div>
        )}
        {pagedShown.map((l) => (
          <article key={l.id}>
            <div className="listing">
              <div className="flex gap-3 items-center">
                <span className="tile">
                  <MapPin size={20} />
                </span>
                <div>
                  <strong>{l.siteName}</strong>
                  <small>{l.grade}</small>
                </div>
              </div>
              <StatusBadge
                tone={l.status === 'published' ? 'success' : 'caution'}
                label={l.status.charAt(0).toUpperCase() + l.status.slice(1)}
              />
              <div>
                <small>Lifting period</small>
                {date(l.startDay)} – {date(l.endDay)}
              </div>
              <div>
                <small>
                  {l.status === 'published' ? 'Available' : 'Listing total'}
                </small>
                <strong>
                  {formatTonnes(
                    l.status === 'published' ? remaining(l) : l.totalKg,
                  )}
                </strong>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {l.status === 'draft' ? (
                  <button
                    disabled={saving}
                    className="secondary"
                    onClick={() => {
                      review(l);
                      dialog.current?.showModal();
                    }}
                  >
                    <Send size={14} />
                    Review draft
                  </button>
                ) : l.status === 'published' ? (
                  <Link className="secondary" prefetch={true} href={'/queue?listingId=' + l.id}>
                    Review queue <ArrowUpRight size={15} />
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => openEditListing(l)}
                  className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                >
                  <Pencil size={13} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteTarget(l);
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </div>
            <details>
              <summary>
                <ChevronDown size={15} />
                Listing details · {l.pendingCount} pending
              </summary>
              <div>
                <p>
                  <CalendarDays size={16} className="inline" /> Requests from{' '}
                  {time(l.openAt)} to {time(l.closeAt)} IST
                </p>
                <p>
                  {l.policyVersion.startsWith('rolling')
                    ? 'Rolling 3-day window'
                    : 'Fixed 3-day blocks'}{' '}
                  · {formatTonnes(l.approvedKg)} approved of{' '}
                  {formatTonnes(l.totalKg)}
                </p>
              </div>
            </details>
          </article>
        ))}
        <PaginationBar
          page={index + 1}
          pageSize={pageSize}
          totalItems={shown.length}
          onPageChange={(next) => go(next - 1)}
          pageSizeOptions={[10, 25, 50]}
          onPageSizeChange={(size) => {
            setPageSize(size);
            go(0);
          }}
        />
      </section>
      <dialog className="confirm" ref={dialog} aria-label="Confirm publication">
        {preview && (
          <>
            <h2>Publish supply?</h2>
            <strong>{preview.siteName}</strong>
            <p>
              {preview.grade} · {formatTonnes(preview.totalKg)}
            </p>
            <p>
              Lifting from {date(preview.startDay)} to {date(preview.endDay)}
            </p>
            <p>
              Request window from {time(preview.openAt)} to{' '}
              {time(preview.closeAt)} IST
            </p>
            <p>
              {preview.policyVersion.startsWith('rolling')
                ? 'Rolling 3-day window'
                : 'Fixed 3-day blocks'}
            </p>
            <div className="flex gap-2 mt-5">
              <button
                className="secondary"
                onClick={() => dialog.current?.close()}
              >
                Cancel
              </button>
              <button
                className="primary"
                onClick={() => {
                  dialog.current?.close();
                  void handlePublish(preview);
                }}
              >
                Publish listing
              </button>
            </div>
          </>
        )}
      </dialog>

      {/* Edit Listing Modal */}
      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !editBusy && setEditTarget(null)}
        >
          <div
            className="w-full max-w-md border border-white/15 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Supply Listing
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  Edit Listing
                </h3>
                <p className="mt-1 text-xs text-neutral-400">{editTarget.siteName}</p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditTarget(null)}
                className="text-neutral-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            {editError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {editError}
              </div>
            )}
            <form onSubmit={submitEditListing} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Coal Grade
                </label>
                <input
                  required
                  value={editGrade}
                  onChange={(e) => setEditGrade(e.target.value)}
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Total Quantity (Tonnes)
                </label>
                <input
                  required
                  type="text"
                  inputMode="decimal"
                  value={editTonnes}
                  onChange={(e) => setEditTonnes(formatNumericInput(e.target.value))}
                  placeholder="e.g. 5,000"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono tabular-nums text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    Start Day
                  </label>
                  <input
                    required
                    type="date"
                    value={editStartDay}
                    onChange={(e) => setEditStartDay(e.target.value)}
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    End Day
                  </label>
                  <input
                    required
                    type="date"
                    value={editEndDay}
                    onChange={(e) => setEditEndDay(e.target.value)}
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={editBusy}
                  onClick={() => setEditTarget(null)}
                  className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="h-10 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] disabled:opacity-60 cursor-pointer"
                >
                  {editBusy ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Listing Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !deleteBusy && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md border border-rose-500/35 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-rose-400">
                  Confirm Deletion
                </p>
                <h3 className="mt-1 text-base font-bold text-white">
                  Delete {deleteTarget.grade} listing?
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setDeleteTarget(null)}
                className="text-neutral-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-neutral-300">
              Listings with buyer requests or approved tonnage cannot be deleted.
            </p>
            {deleteError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {deleteError}
              </div>
            )}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeleteTarget(null)}
                className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={confirmDeleteListing}
                className="h-10 bg-rose-600 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
              >
                {deleteBusy ? 'Deleting…' : 'Delete Listing'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
