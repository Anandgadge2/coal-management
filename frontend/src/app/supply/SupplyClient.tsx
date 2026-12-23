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
} from 'lucide-react';
import { QuantityField } from '@/components/QuantityField';
import { StatusBadge } from '@/components/StatusBadge';
import { formatTonnes, parseTonnesToKg } from '@/domain/format';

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
  const listings = initialListings;
  const [search, query] = useState('');
  const [status, filter] = useState('');
  const [sort, order] = useState('Latest');
  const [page, go] = useState(0);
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
      setError('Network error publishing listing.');
    } finally {
      setSaving(false);
    }
  }

  const totalPublishedKg = listings
    .filter((l) => l.status === 'published')
    .reduce((s, l) => s + l.totalKg, 0);
  const totalApprovedKg = listings
    .filter((l) => l.status === 'published')
    .reduce((s, l) => s + l.approvedKg, 0);

  const pending = listings.filter(
    (l) => l.status === 'published' && l.pendingCount > 0,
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
  const shown = listings.filter(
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
        .includes(search.trim().toLowerCase()),
  );
  const remaining = (l: ListingItem) => l.totalKg - l.approvedKg;
  if (sort === 'Available') shown.sort((a, b) => remaining(b) - remaining(a));
  if (sort === 'Pending') shown.sort((a, b) => b.pendingCount - a.pendingCount);
  if (sort === 'Ending') shown.sort((a, b) => a.endDay.localeCompare(b.endDay));
  const index = Math.min(page, Math.max(0, Math.ceil(shown.length / 10) - 1));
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
      {/* 4-Card Premium Tinted KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <button
          type="button"
          aria-pressed={status === 'published'}
          onClick={() => inspect('published')}
          className="kpi-card kpi-blue p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-900/80">
              Total published
            </p>
            <span className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-100 text-blue-700">
              <Boxes className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-slate-950 tabular-nums sm:text-2xl">
            {formatTonnes(totalPublishedKg)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-blue-900/70 sm:text-xs">
            {listings.length} listing{listings.length === 1 ? '' : 's'} total
          </p>
        </button>

        <button
          type="button"
          aria-pressed={status === 'approved'}
          onClick={() => inspect('approved')}
          className="kpi-card kpi-teal p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-900/80">
              Approved supply
            </p>
            <span className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-100 text-teal-700">
              <CircleCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-slate-950 tabular-nums sm:text-2xl">
            {formatTonnes(totalApprovedKg)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-teal-900/70 sm:text-xs">
            {totalPublishedKg > 0 ? ((totalApprovedKg / totalPublishedKg) * 100).toFixed(1) : '0.0'}% allocated
          </p>
        </button>

        <button
          type="button"
          aria-pressed={status === 'available'}
          onClick={() => inspect('available')}
          className="kpi-card kpi-emerald p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
              Available balance
            </p>
            <span className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-emerald-950 tabular-nums sm:text-2xl">
            {formatTonnes(totalPublishedKg - totalApprovedKg)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-emerald-800 sm:text-xs">
            {Number(pct.toFixed(1))}% open to request
          </p>
        </button>

        <button
          type="button"
          data-tour="supplier.kpi.queue"
          aria-pressed={status === 'pending'}
          onClick={() => inspect('pending')}
          className="kpi-card kpi-amber p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Pending requests
            </p>
            <span className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
              <Clock3 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-amber-950 tabular-nums sm:text-2xl">
            {pending.reduce((n, l) => n + l.pendingCount, 0)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-amber-800 sm:text-xs">
            Waiting FCFS review
          </p>
        </button>
      </div>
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
        {shown.slice(index * 10, index * 10 + 10).map((l) => (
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
                <Link className="secondary" href={'/queue?listingId=' + l.id}>
                  Review queue <ArrowUpRight size={15} />
                </Link>
              ) : null}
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
        {shown.length > 10 && (
          <div className="tools">
            <button
              className="secondary"
              disabled={!index}
              onClick={() => go(index - 1)}
            >
              Previous
            </button>
            {index + 1} / {Math.ceil(shown.length / 10)}
            <button
              className="secondary"
              disabled={(index + 1) * 10 >= shown.length}
              onClick={() => go(index + 1)}
            >
              Next
            </button>
          </div>
        )}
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
    </div>
  );
}
