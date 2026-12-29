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
  X,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { QuantityField } from '@/components/QuantityField';
import { StatusBadge } from '@/components/StatusBadge';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { PaginationBar } from '@/components/PaginationBar';
import {
  formatNumericInput,
  formatShortId,
  formatTonnes,
  parseTonnesToKg,
} from '@/domain/format';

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
  requestCount?: number;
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
  const [siteFilter, setSiteFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [policyFilter, setPolicyFilter] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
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
      setSiteFilter('');
      setGradeFilter('');
      setPolicyFilter('');
      query('');
      go(0);
      setSortKey(null);
      setSortDir('desc');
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
  const uniqueSites = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sites) map.set(s.id, s.name);
    for (const l of listings) {
      if (!map.has(l.siteId)) map.set(l.siteId, l.siteName);
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [sites, listings]);

  const uniqueGrades = React.useMemo(() => {
    const set = new Set<string>();
    for (const l of listings) set.add(l.grade);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [listings]);

  const hasActiveFilters = Boolean(
    search.trim() || status || siteFilter || gradeFilter || policyFilter || sortKey,
  );

  function resetAllFilters() {
    query('');
    filter('');
    setSiteFilter('');
    setGradeFilter('');
    setPolicyFilter('');
    setSortKey(null);
    setSortDir('desc');
    go(0);
  }

  function handleSortColumn(key: string, defaultDir: 'asc' | 'desc' = 'asc') {
    go(0);
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir(defaultDir);
    } else if (sortDir === defaultDir) {
      setSortDir(defaultDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(null);
      setSortDir('desc');
    }
  }

  function renderSortIcon(key: string) {
    if (sortKey !== key) {
      return <ArrowUpDown size={12} className="shrink-0 opacity-45" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp size={13} className="shrink-0 text-[#f59723]" />
    ) : (
      <ArrowDown size={13} className="shrink-0 text-[#f59723]" />
    );
  }

  function inspect(metric: string) {
    filter(metric);
    setSiteFilter('');
    setGradeFilter('');
    setPolicyFilter('');
    query('');
    go(0);
    if (metric === 'pending') {
      setSortKey('pending');
      setSortDir('desc');
    } else if (metric === 'available') {
      setSortKey('available');
      setSortDir('desc');
    } else {
      setSortKey(null);
      setSortDir('desc');
    }
    requestAnimationFrame(() => {
      const panel = document.getElementById('listings');
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: 'start' });
    });
  }

  const shown = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = listings.filter((l) => {
      const matchesStatus =
        !status ||
        l.status === status ||
        (l.status === 'published' &&
          ((status === 'pending' && l.pendingCount > 0) ||
            (status === 'approved' && l.approvedKg > 0) ||
            (status === 'available' && l.totalKg > l.approvedKg)));
      const matchesSite = !siteFilter || l.siteId === siteFilter;
      const matchesGrade = !gradeFilter || l.grade === gradeFilter;
      const matchesPolicy =
        !policyFilter ||
        (policyFilter === 'rolling' && l.policyVersion.startsWith('rolling')) ||
        (policyFilter === 'fixed' && l.policyVersion.startsWith('fixed'));
      const policyText = l.policyVersion.startsWith('rolling')
        ? 'rolling 3-day window'
        : 'fixed 3-day blocks';
      const matchesSearch =
        !q ||
        [l.siteName, l.grade, l.status, l.startDay, l.endDay, policyText]
          .join(' ')
          .toLowerCase()
          .includes(q);
      return (
        matchesStatus &&
        matchesSite &&
        matchesGrade &&
        matchesPolicy &&
        matchesSearch
      );
    });

    if (!sortKey) return list;

    const factor = sortDir === 'asc' ? 1 : -1;
    const sorted = [...list].sort((a, b) => {
      switch (sortKey) {
        case 'site':
          return factor * a.siteName.localeCompare(b.siteName, undefined, { numeric: true });
        case 'grade':
          return factor * a.grade.localeCompare(b.grade, undefined, { numeric: true });
        case 'status':
          return factor * a.status.localeCompare(b.status);
        case 'lifting':
          return factor * a.startDay.localeCompare(b.startDay);
        case 'window':
          return factor * (Date.parse(a.openAt) - Date.parse(b.openAt));
        case 'policy':
          return factor * a.policyVersion.localeCompare(b.policyVersion);
        case 'total':
          return factor * (a.totalKg - b.totalKg);
        case 'approved':
          return factor * (a.approvedKg - b.approvedKg);
        case 'available':
          return factor * (remaining(a) - remaining(b));
        case 'pending':
          return factor * (a.pendingCount - b.pendingCount);
        case 'ending':
          return factor * a.endDay.localeCompare(b.endDay);
        default:
          return 0;
      }
    });
    return sorted;
  }, [
    listings,
    status,
    siteFilter,
    gradeFilter,
    policyFilter,
    debouncedSearch,
    sortKey,
    sortDir,
    remaining,
  ]);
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
  const shortTime = (v: string) =>
    new Date(v).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    });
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
            setError(null);
            setNotice(null);
            setShowForm(true);
          }}
        >
          <Plus size={18} />
          New supply draft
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
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-supply-draft-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!saving) setShowForm(false);
          }}
        >
          <form
            onSubmit={handleCreateDraft}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[12px] border border-[var(--line)] bg-[var(--surface)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-6 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  Supply listing
                </p>
                <h2
                  id="create-supply-draft-title"
                  className="mt-0.5 text-lg font-bold text-[var(--ink)]"
                >
                  Create monthly supply draft
                </h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Save as draft first, then publish so buyers can submit requests on Offers.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                disabled={saving}
                onClick={() => setShowForm(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--line)] text-[var(--muted)] transition hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] disabled:opacity-50 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              {error ? (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#F8CECC] bg-[var(--blocked-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--blocked-fg)]"
                >
                  {error}
                </div>
              ) : null}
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

            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[var(--line)] bg-[var(--surface-elevated)] px-6 py-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowForm(false)}
                className="min-h-[42px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-elevated)] disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] rounded-[var(--radius-control)] bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save draft'}
              </button>
            </div>
          </form>
        </div>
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
        className="register overflow-hidden"
      >
        {/* Header & Filters Toolbar */}
        <div className="flex flex-col gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-[17px] font-semibold text-white">
              Site listings
              <small className="inline-flex h-6 min-w-[26px] items-center justify-center rounded-[2px] border border-[#f59723]/35 bg-[#f59723]/15 px-1.5 text-[12px] font-bold tabular-nums text-[#f59723]">
                {shown.length}
              </small>
            </h2>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/15 bg-[#141414] px-2.5 text-[11px] font-semibold text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
              >
                <RotateCcw size={12} />
                Reset filters
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1.5fr)_repeat(4,minmax(115px,1fr))]">
            <label className="field flex h-9 min-w-0 items-center gap-2 rounded-[4px] border border-white/15 bg-[#0a0a0a] px-2.5 text-neutral-400">
              <Search size={14} className="shrink-0" />
              <input
                aria-label="Search listings"
                type="search"
                placeholder="Search site, grade, status, date..."
                value={search}
                onChange={(e) => {
                  query(e.target.value);
                  go(0);
                }}
                className="w-full min-w-0 bg-transparent text-[12.5px] text-white outline-none placeholder:text-neutral-500"
              />
              {search ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    query('');
                    go(0);
                  }}
                  className="shrink-0 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              ) : null}
            </label>

            <select
              aria-label="Filter site"
              value={siteFilter}
              onChange={(e) => {
                setSiteFilter(e.target.value);
                go(0);
              }}
              className="h-9 min-w-0 rounded-[4px] border border-white/15 bg-[#0a0a0a] px-2.5 text-[12.5px] text-neutral-100 outline-none focus:border-[#f59723]"
            >
              <option value="">All sites</option>
              {uniqueSites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter coal grade"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                go(0);
              }}
              className="h-9 min-w-0 rounded-[4px] border border-white/15 bg-[#0a0a0a] px-2.5 text-[12.5px] text-neutral-100 outline-none focus:border-[#f59723]"
            >
              <option value="">All grades</option>
              {uniqueGrades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter status"
              value={status}
              onChange={(e) => {
                filter(e.target.value);
                go(0);
              }}
              className="h-9 min-w-0 rounded-[4px] border border-white/15 bg-[#0a0a0a] px-2.5 text-[12.5px] text-neutral-100 outline-none focus:border-[#f59723]"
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
              aria-label="Filter policy"
              value={policyFilter}
              onChange={(e) => {
                setPolicyFilter(e.target.value);
                go(0);
              }}
              className="h-9 min-w-0 rounded-[4px] border border-white/15 bg-[#0a0a0a] px-2.5 text-[12.5px] text-neutral-100 outline-none focus:border-[#f59723]"
            >
              <option value="">All policies</option>
              <option value="rolling">Rolling 3-day</option>
              <option value="fixed">Fixed 3-day</option>
            </select>

            {/* Mobile-only sort dropdown (desktop uses sortable table headers) */}
            <select
              aria-label="Sort listings"
              value={sortKey ? `${sortKey}:${sortDir}` : ''}
              onChange={(e) => {
                const v = e.target.value;
                go(0);
                if (!v) {
                  setSortKey(null);
                  setSortDir('desc');
                } else {
                  const [k, d] = v.split(':');
                  if (k) {
                    setSortKey(k);
                    setSortDir(d === 'asc' ? 'asc' : 'desc');
                  }
                }
              }}
              className="h-9 min-w-0 rounded-[4px] border border-white/15 bg-[#0a0a0a] px-2.5 text-[12.5px] text-neutral-100 outline-none focus:border-[#f59723] lg:hidden"
            >
              <option value="">Sort: Newest first</option>
              <option value="site:asc">Site (A–Z)</option>
              <option value="grade:asc">Grade (A–Z)</option>
              <option value="status:asc">Status</option>
              <option value="lifting:asc">Lifting start (Earliest)</option>
              <option value="window:desc">Request window (Latest)</option>
              <option value="total:desc">Total Qty (High–Low)</option>
              <option value="approved:desc">Approved (High–Low)</option>
              <option value="available:desc">Available (High–Low)</option>
              <option value="pending:desc">Pending (High–Low)</option>
            </select>
          </div>
        </div>

        {/* Empty State */}
        {!shown.length ? (
          <div className="p-10 text-center text-sm text-neutral-400">
            {listings.length ? (
              <button
                type="button"
                className="font-medium text-[#f59723] underline underline-offset-4 hover:text-[#ffa940] cursor-pointer"
                onClick={resetAllFilters}
              >
                No listings match your filters. Reset filters
              </button>
            ) : (
              'Create your first supply draft to get started.'
            )}
          </div>
        ) : (
          <>
            {/* Desktop Non-Scrolling Table (lg+) */}
            <div className="hidden lg:block">
              <table className="w-full table-auto border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0a0a0a] text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">
                    <th className="w-[46px] px-2 py-3 text-center">Sr.</th>
                    <th
                      aria-sort={
                        sortKey === 'site' || sortKey === 'grade'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className="px-2.5 py-3 text-left"
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleSortColumn('site', 'asc')}
                          className={`inline-flex items-center gap-0.5 font-bold uppercase tracking-wider transition hover:text-[#f59723] cursor-pointer ${
                            sortKey === 'site' ? 'text-[#f59723]' : ''
                          }`}
                        >
                          Site {renderSortIcon('site')}
                        </button>
                        <span className="opacity-40">/</span>
                        <button
                          type="button"
                          onClick={() => handleSortColumn('grade', 'asc')}
                          className={`inline-flex items-center gap-0.5 font-bold uppercase tracking-wider transition hover:text-[#f59723] cursor-pointer ${
                            sortKey === 'grade' ? 'text-[#f59723]' : ''
                          }`}
                        >
                          Grade {renderSortIcon('grade')}
                        </button>
                      </div>
                    </th>
                    <th
                      aria-sort={
                        sortKey === 'status'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className="px-2 py-3 text-left"
                    >
                      <button
                        type="button"
                        onClick={() => handleSortColumn('status', 'asc')}
                        className={`inline-flex items-center gap-0.5 font-bold uppercase tracking-wider transition hover:text-[#f59723] cursor-pointer ${
                          sortKey === 'status' ? 'text-[#f59723]' : ''
                        }`}
                      >
                        Status {renderSortIcon('status')}
                      </button>
                    </th>
                    <th
                      aria-sort={
                        sortKey === 'lifting' || sortKey === 'policy'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className="px-2 py-3 text-left"
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleSortColumn('lifting', 'asc')}
                          className={`inline-flex items-center gap-0.5 font-bold uppercase tracking-wider transition hover:text-[#f59723] cursor-pointer ${
                            sortKey === 'lifting' ? 'text-[#f59723]' : ''
                          }`}
                        >
                          Lifting {renderSortIcon('lifting')}
                        </button>
                        <span className="opacity-40">/</span>
                        <button
                          type="button"
                          onClick={() => handleSortColumn('policy', 'asc')}
                          className={`inline-flex items-center gap-0.5 font-bold uppercase tracking-wider transition hover:text-[#f59723] cursor-pointer ${
                            sortKey === 'policy' ? 'text-[#f59723]' : ''
                          }`}
                        >
                          Policy {renderSortIcon('policy')}
                        </button>
                      </div>
                    </th>
                    <th
                      aria-sort={
                        sortKey === 'window'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className="px-2 py-3 text-left"
                    >
                      <button
                        type="button"
                        onClick={() => handleSortColumn('window', 'desc')}
                        className={`inline-flex items-center gap-0.5 font-bold uppercase tracking-wider transition hover:text-[#f59723] cursor-pointer ${
                          sortKey === 'window' ? 'text-[#f59723]' : ''
                        }`}
                      >
                        Window (IST) {renderSortIcon('window')}
                      </button>
                    </th>
                    {(
                      [
                        { key: 'total', label: 'Total', align: 'right', defaultDir: 'desc' },
                        { key: 'approved', label: 'Approved', align: 'right', defaultDir: 'desc' },
                        { key: 'available', label: 'Available', align: 'right', defaultDir: 'desc' },
                        { key: 'pending', label: 'Pend.', align: 'center', defaultDir: 'desc' },
                      ] as const
                    ).map((col) => {
                      const isActive = sortKey === col.key;
                      return (
                        <th
                          key={col.key}
                          aria-sort={
                            isActive
                              ? sortDir === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : 'none'
                          }
                          className={`px-2 py-3 ${col.align === 'right' ? 'text-right' : 'text-center'}`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSortColumn(col.key, col.defaultDir)}
                            className={`inline-flex items-center gap-0.5 font-bold uppercase tracking-wider transition hover:text-[#f59723] cursor-pointer ${
                              col.align === 'right' ? 'justify-end' : 'justify-center'
                            } ${isActive ? 'text-[#f59723]' : ''}`}
                          >
                            <span>{col.label}</span>
                            {renderSortIcon(col.key)}
                          </button>
                        </th>
                      );
                    })}
                    <th className="w-[108px] px-2.5 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08]">
                  {pagedShown.map((l, i) => {
                    const srNo = index * pageSize + i + 1;
                    const availKg = remaining(l);
                    const policyLabel = l.policyVersion.startsWith('rolling')
                      ? 'Rolling 3-day'
                      : 'Fixed 3-day';
                    return (
                      <tr
                        key={l.id}
                        className="transition-colors hover:bg-white/[0.03]"
                      >
                        <td className="px-2 py-3 text-center font-mono text-[12px] font-semibold tabular-nums text-neutral-400">
                          {srNo}
                        </td>
                        <td className="px-2.5 py-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="hidden xl:inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#f59723]/30 bg-[#f59723]/10 text-[#f59723]">
                              <MapPin size={14} />
                            </span>
                            <div className="min-w-0 leading-tight">
                              <div className="truncate font-semibold text-white">
                                {l.siteName}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-neutral-400">
                                {l.grade}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-3 whitespace-nowrap">
                          <StatusBadge
                            tone={l.status === 'published' ? 'success' : 'caution'}
                            label={l.status.charAt(0).toUpperCase() + l.status.slice(1)}
                          />
                        </td>
                        <td className="px-2 py-3 leading-tight">
                          <div className="whitespace-nowrap text-[12px] text-neutral-200 tabular-nums">
                            {date(l.startDay)} – {date(l.endDay)}
                          </div>
                          <div className="mt-0.5 text-[11px] text-neutral-400">
                            {policyLabel}
                          </div>
                        </td>
                        <td className="px-2 py-3 leading-tight text-[11.5px] text-neutral-300 tabular-nums whitespace-nowrap">
                          <div>{shortTime(l.openAt)}</div>
                          <div className="mt-0.5 text-[11px] text-neutral-400">
                            → {shortTime(l.closeAt)}
                          </div>
                        </td>
                        <td className="px-2 py-3 text-right font-mono text-[12px] font-semibold tabular-nums text-white whitespace-nowrap">
                          {formatTonnes(l.totalKg)}
                        </td>
                        <td className="px-2 py-3 text-right font-mono text-[12px] tabular-nums text-neutral-300 whitespace-nowrap">
                          {formatTonnes(l.approvedKg)}
                        </td>
                        <td className="px-2 py-3 text-right font-mono text-[12px] font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                          {formatTonnes(availKg)}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-[12px] tabular-nums">
                          {l.pendingCount > 0 ? (
                            <Link
                              href={'/queue?listingId=' + formatShortId(l.id, 'LS')}
                              title={`View ${l.pendingCount} pending request${l.pendingCount === 1 ? '' : 's'}`}
                              className="inline-flex h-6 min-w-[26px] items-center justify-center rounded-full border border-[#f59723]/40 bg-[#f59723]/15 px-1.5 text-[11.5px] font-bold text-[#f59723] transition hover:bg-[#f59723] hover:text-black"
                            >
                              {l.pendingCount}
                            </Link>
                          ) : (
                            <span className="text-neutral-400">0</span>
                          )}
                        </td>
                        <td className="px-2.5 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {l.status === 'draft' ? (
                              <button
                                type="button"
                                disabled={saving}
                                title="Review & publish draft"
                                aria-label={`Review draft for ${l.siteName}`}
                                onClick={() => {
                                  review(l);
                                  dialog.current?.showModal();
                                }}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#f59723]/45 bg-[#f59723]/10 text-[#f59723] transition hover:bg-[#f59723] hover:text-black disabled:opacity-50 cursor-pointer"
                              >
                                <Send size={13} />
                              </button>
                            ) : l.status === 'published' ? (
                              <Link
                                prefetch={true}
                                href={'/queue?listingId=' + formatShortId(l.id, 'LS')}
                                title="Open request queue"
                                aria-label={`Open queue for ${l.siteName}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#f59723]/45 bg-[#f59723]/10 text-[#f59723] transition hover:bg-[#f59723] hover:text-black"
                              >
                                <ArrowUpRight size={14} />
                              </Link>
                            ) : null}
                            <button
                              type="button"
                              title="Edit listing"
                              aria-label={`Edit ${l.siteName} ${l.grade}`}
                              onClick={() => openEditListing(l)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-slate-300 bg-white text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                            >
                              <Pencil size={13} />
                            </button>
                            {(l.requestCount ?? l.pendingCount) === 0 && l.approvedKg === 0 && (
                              <button
                                type="button"
                                title="Delete listing"
                                aria-label={`Delete ${l.siteName} ${l.grade}`}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(l);
                                }}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Responsive Cards (< lg) */}
            <div className="divide-y divide-white/[0.08] lg:hidden">
              {pagedShown.map((l, i) => {
                const srNo = index * pageSize + i + 1;
                const availKg = remaining(l);
                const policyLabel = l.policyVersion.startsWith('rolling')
                  ? 'Rolling 3-day'
                  : 'Fixed 3-day';
                return (
                  <div key={l.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="inline-flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-[4px] border border-white/15 bg-[#0a0a0a] px-1.5 font-mono text-[11px] font-bold tabular-nums text-neutral-400">
                          {srNo}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-white leading-snug">
                            {l.siteName}
                          </div>
                          <div className="text-[12px] text-neutral-400">
                            {l.grade}
                          </div>
                        </div>
                      </div>
                      <StatusBadge
                        tone={l.status === 'published' ? 'success' : 'caution'}
                        label={l.status.charAt(0).toUpperCase() + l.status.slice(1)}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-[4px] border border-white/10 bg-[#0a0a0a] p-2.5 text-center">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                          Total
                        </div>
                        <div className="mt-0.5 font-mono text-[12px] font-semibold tabular-nums text-white">
                          {formatTonnes(l.totalKg)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                          Approved
                        </div>
                        <div className="mt-0.5 font-mono text-[12px] tabular-nums text-neutral-300">
                          {formatTonnes(l.approvedKg)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                          Available
                        </div>
                        <div className="mt-0.5 font-mono text-[12px] font-semibold tabular-nums text-emerald-700">
                          {formatTonnes(availKg)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-neutral-400">
                      <div className="space-y-0.5">
                        <div>
                          <span className="text-neutral-200 tabular-nums">
                            {date(l.startDay)} – {date(l.endDay)}
                          </span>{' '}
                          · {policyLabel}
                        </div>
                        <div className="tabular-nums">
                          Window: {shortTime(l.openAt)} → {shortTime(l.closeAt)} IST
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {l.pendingCount > 0 ? (
                          <Link
                            href={'/queue?listingId=' + formatShortId(l.id, 'LS')}
                            className="mr-1 inline-flex h-7 items-center gap-1 rounded-full border border-[#f59723]/40 bg-[#f59723]/15 px-2.5 text-[11px] font-bold text-[#f59723]"
                          >
                            {l.pendingCount} pending
                          </Link>
                        ) : null}
                        {l.status === 'draft' ? (
                          <button
                            type="button"
                            disabled={saving}
                            title="Review & publish draft"
                            aria-label={`Review draft for ${l.siteName}`}
                            onClick={() => {
                              review(l);
                              dialog.current?.showModal();
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#f59723]/45 bg-[#f59723]/10 text-[#f59723] cursor-pointer"
                          >
                            <Send size={14} />
                          </button>
                        ) : l.status === 'published' ? (
                          <Link
                            prefetch={true}
                            href={'/queue?listingId=' + formatShortId(l.id, 'LS')}
                            title="Open request queue"
                            aria-label={`Open queue for ${l.siteName}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#f59723]/45 bg-[#f59723]/10 text-[#f59723]"
                          >
                            <ArrowUpRight size={15} />
                          </Link>
                        ) : null}
                        <button
                          type="button"
                          title="Edit listing"
                          aria-label={`Edit ${l.siteName} ${l.grade}`}
                          onClick={() => openEditListing(l)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-slate-300 bg-white text-slate-700 cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        {(l.requestCount ?? l.pendingCount) === 0 && l.approvedKg === 0 && (
                          <button
                            type="button"
                            title="Delete listing"
                            aria-label={`Delete ${l.siteName} ${l.grade}`}
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(l);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-rose-200 bg-rose-50 text-rose-700 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <PaginationBar
          page={index + 1}
          pageSize={pageSize}
          totalItems={shown.length}
          onPageChange={(next) => go(next - 1)}
          pageSizeOptions={[5, 10, 25, 50]}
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
