'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Eye,
  PackageCheck,
  Layers,
  Clock,
  CheckCircle2,
  X,
  ArrowRight,
  Send,
} from 'lucide-react';
import { QuantityField } from '@/components/QuantityField';
import { StatusBadge } from '@/components/StatusBadge';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { PaginationBar } from '@/components/PaginationBar';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import {
  formatShortId,
  formatTonnes,
  parseTonnesToKg,
} from '@/domain/format';

interface OfferItem {
  id: string;
  siteName: string;
  grade: string;
  closeAt: string;
  startDay: string;
  endDay: string;
  availableKg: number;
  policyVersion: string;
}

interface BuyerRequest {
  id: string;
  listingId: string;
  siteName: string;
  seq: number;
  requestedKg: number;
  state: 'pending' | 'approved' | 'rejected';
  receivedAt: string;
  reason: string | null;
  allocationId: string | null;
}

type OfferSortKey =
  | 'siteName'
  | 'grade'
  | 'startDay'
  | 'availableKg'
  | 'closeAt';

type ReceiptSortKey = 'seq' | 'siteName' | 'requestedKg' | 'state' | 'receivedAt';
type SortDir = 'asc' | 'desc';

function SortIndicator({
  active,
  dir,
}: {
  active: boolean;
  dir: SortDir;
}) {
  if (!active) return <ArrowUpDown size={12} className="text-neutral-600" />;
  return dir === 'asc' ? (
    <ArrowUp size={12} className="text-[#f59723]" />
  ) : (
    <ArrowDown size={12} className="text-[#f59723]" />
  );
}

function formatDateIST(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function formatPolicyLabel(raw: string): string {
  if (!raw) return '—';
  const match = raw.match(/^(fixed|rolling)_(\d+)d(?:_v\d+)?$/i);
  if (match && match[1] && match[2]) {
    const mode = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
    return `${mode} (${match[2]}-day window)`;
  }
  return raw
    .replace(/_v\d+$/i, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function OffersClient({
  listings,
  initialRequests,
}: {
  listings: OfferItem[];
  initialRequests: BuyerRequest[];
}) {
  const router = useRouter();
  const requestFormRef = useRef<HTMLFormElement | null>(null);

  const [requests, setRequests] = useState(initialRequests);
  const [selectedListingId, setSelectedListingId] = useState(
    listings[0]?.id ?? '',
  );
  const [tonnes, setTonnes] = useState('500');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    seq: number;
    siteName: string;
  } | null>(null);

  // Offer table search, filters, sorting, pagination
  const [offerSearch, setOfferSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [policyFilter, setPolicyFilter] = useState('');
  const [offerSortKey, setOfferSortKey] = useState<OfferSortKey>('availableKg');
  const [offerSortDir, setOfferSortDir] = useState<SortDir>('desc');
  const [offerPage, setOfferPage] = useState(1);
  const offerPageSize = 10;

  // Receipt table search, filters, sorting, pagination
  const [receiptSearch, setReceiptSearch] = useState('');
  const [receiptStateFilter, setReceiptStateFilter] = useState('');
  const [receiptSortKey, setReceiptSortKey] = useState<ReceiptSortKey>('receivedAt');
  const [receiptSortDir, setReceiptSortDir] = useState<SortDir>('desc');
  const [receiptPage, setReceiptPage] = useState(1);
  const receiptPageSize = 10;

  // Detail modals
  const [detailOffer, setDetailOffer] = useState<OfferItem | null>(null);
  const [detailReceipt, setDetailReceipt] = useState<BuyerRequest | null>(null);

  const selectedOffer =
    listings.find((l) => l.id === selectedListingId) ?? listings[0];

  const gradeOptions = useMemo(
    () => Array.from(new Set(listings.map((l) => l.grade))).sort(),
    [listings],
  );

  const policyOptions = useMemo(
    () => Array.from(new Set(listings.map((l) => l.policyVersion))).sort(),
    [listings],
  );

  const filteredOffers = useMemo(() => {
    const q = offerSearch.trim().toLowerCase();
    const list = listings.filter((o) => {
      if (gradeFilter && o.grade !== gradeFilter) return false;
      if (policyFilter && o.policyVersion !== policyFilter) return false;
      if (!q) return true;
      const shortId = formatShortId(o.id, 'OFR').toLowerCase();
      return `${o.siteName} ${o.grade} ${o.policyVersion} ${o.startDay} ${o.endDay} ${shortId} ${o.id}`
        .toLowerCase()
        .includes(q);
    });

    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      if (offerSortKey === 'availableKg') {
        cmp = a.availableKg - b.availableKg;
      } else if (offerSortKey === 'closeAt') {
        cmp = new Date(a.closeAt).getTime() - new Date(b.closeAt).getTime();
      } else {
        cmp = String(a[offerSortKey]).localeCompare(String(b[offerSortKey]));
      }
      return offerSortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [listings, offerSearch, gradeFilter, policyFilter, offerSortKey, offerSortDir]);

  const filteredReceipts = useMemo(() => {
    const q = receiptSearch.trim().toLowerCase();
    const list = requests.filter((r) => {
      if (receiptStateFilter && r.state !== receiptStateFilter) return false;
      if (!q) return true;
      const shortId = formatShortId(r.id, 'RCP').toLowerCase();
      return `${r.seq} ${r.siteName} ${r.state} ${r.reason ?? ''} ${shortId} ${r.id}`
        .toLowerCase()
        .includes(q);
    });

    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      if (receiptSortKey === 'seq') {
        cmp = a.seq - b.seq;
      } else if (receiptSortKey === 'requestedKg') {
        cmp = a.requestedKg - b.requestedKg;
      } else if (receiptSortKey === 'receivedAt') {
        cmp = new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime();
      } else {
        cmp = String(a[receiptSortKey]).localeCompare(String(b[receiptSortKey]));
      }
      return receiptSortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [requests, receiptSearch, receiptStateFilter, receiptSortKey, receiptSortDir]);

  // KPI calculations
  const kpis = useMemo(() => {
    const totalAvailableKg = filteredOffers.reduce(
      (sum, o) => sum + Math.max(0, o.availableKg),
      0,
    );
    const pendingCount = requests.filter((r) => r.state === 'pending').length;
    const approvedKg = requests
      .filter((r) => r.state === 'approved')
      .reduce((sum, r) => sum + r.requestedKg, 0);
    return {
      openOffers: filteredOffers.length,
      totalOffers: listings.length,
      totalAvailableKg,
      totalRequests: requests.length,
      pendingCount,
      approvedKg,
    };
  }, [filteredOffers, listings.length, requests]);

  function toggleOfferSort(key: OfferSortKey) {
    setOfferPage(1);
    if (offerSortKey === key) {
      setOfferSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setOfferSortKey(key);
      setOfferSortDir(key === 'availableKg' ? 'desc' : 'asc');
    }
  }

  function toggleReceiptSort(key: ReceiptSortKey) {
    setReceiptPage(1);
    if (receiptSortKey === key) {
      setReceiptSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setReceiptSortKey(key);
      setReceiptSortDir(key === 'receivedAt' || key === 'seq' ? 'desc' : 'asc');
    }
  }

  function selectOfferForRequest(offer: OfferItem) {
    setSelectedListingId(offer.id);
    setError(null);
    requestFormRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOffer) return;
    setError(null);
    setReceipt(null);

    const parsed = parseTonnesToKg(tonnes);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/listings/${selectedOffer.id}/requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ requestedKg: parsed.kg }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not submit request.');
        return;
      }

      setReceipt({ seq: data.seq, siteName: selectedOffer.siteName });
      setRequests((prev) => [
        {
          id: data.id,
          listingId: selectedOffer.id,
          siteName: selectedOffer.siteName,
          seq: data.seq,
          requestedKg: data.requestedKg,
          state: 'pending',
          receivedAt: data.receivedAt,
          reason: null,
          allocationId: null,
        },
        ...prev,
      ]);
      router.refresh();
    } catch {
      setError('Network error submitting request.');
    } finally {
      setSubmitting(false);
    }
  }

  const hasOfferFilters = Boolean(offerSearch.trim() || gradeFilter || policyFilter);
  const hasReceiptFilters = Boolean(receiptSearch.trim() || receiptStateFilter);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <KpiGrid columns={4}>
        <KpiCard
          compact
          tone="blue"
          label="Open Offers"
          value={kpis.openOffers}
          subtext={
            hasOfferFilters
              ? `Filtered of ${kpis.totalOffers} published`
              : 'Published site offers'
          }
          icon={<PackageCheck className="h-4 w-4" />}
        />
        <KpiCard
          compact
          tone="amber"
          label="Available Supply"
          value={formatTonnes(kpis.totalAvailableKg)}
          subtext="Across shown offers"
          icon={<Layers className="h-4 w-4" />}
        />
        <KpiCard
          compact
          tone="teal"
          label="My Requests"
          value={kpis.totalRequests}
          subtext={`${kpis.pendingCount} pending review`}
          icon={<Clock className="h-4 w-4" />}
        />
        <KpiCard
          compact
          tone="emerald"
          label="Approved Tonnes"
          value={formatTonnes(kpis.approvedKg)}
          subtext="Confirmed allocations"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </KpiGrid>

      {/* Published Site Offers Table */}
      <div className="border border-white/10 bg-[#111111] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-white">
              Published Site Offers
            </h2>
            <span className="border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[11px] font-semibold text-neutral-300">
              {filteredOffers.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 border border-white/15 bg-[#0a0a0a] px-3 text-neutral-400 focus-within:border-[#f59723]">
              <Search size={14} className="text-neutral-500" />
              <input
                type="search"
                value={offerSearch}
                onChange={(e) => {
                  setOfferSearch(e.target.value);
                  setOfferPage(1);
                }}
                placeholder="Search site, grade, ID…"
                className="h-9 w-44 sm:w-52 bg-transparent text-xs text-white placeholder:text-neutral-500 outline-none"
              />
            </label>

            <select
              aria-label="Filter offers by coal grade"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setOfferPage(1);
              }}
              className="h-9 border border-white/15 bg-[#0a0a0a] px-3 text-xs text-white focus:border-[#f59723] focus:outline-none"
            >
              <option value="">All grades</option>
              {gradeOptions.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter offers by policy"
              value={policyFilter}
              onChange={(e) => {
                setPolicyFilter(e.target.value);
                setOfferPage(1);
              }}
              className="h-9 border border-white/15 bg-[#0a0a0a] px-3 text-xs text-white focus:border-[#f59723] focus:outline-none"
            >
              <option value="">All policies</option>
              {policyOptions.map((p) => (
                <option key={p} value={p}>
                  {formatPolicyLabel(p)}
                </option>
              ))}
            </select>

            {hasOfferFilters && (
              <button
                type="button"
                onClick={() => {
                  setOfferSearch('');
                  setGradeFilter('');
                  setPolicyFilter('');
                  setOfferPage(1);
                }}
                className="inline-flex h-9 items-center gap-1 border border-white/15 bg-black/40 px-2.5 text-xs text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
              >
                <X size={13} />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/8 text-sm">
            <thead className="bg-[#0a0a0a] text-left text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              <tr>
                <th className="px-4 py-3 text-center w-14">Sr.</th>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleOfferSort('siteName')}
                    className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Site / Siding
                    <SortIndicator
                      active={offerSortKey === 'siteName'}
                      dir={offerSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleOfferSort('grade')}
                    className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Coal Grade
                    <SortIndicator
                      active={offerSortKey === 'grade'}
                      dir={offerSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleOfferSort('startDay')}
                    className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Lifting Window
                    <SortIndicator
                      active={offerSortKey === 'startDay'}
                      dir={offerSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleOfferSort('availableKg')}
                    className="inline-flex items-center justify-end gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Available
                    <SortIndicator
                      active={offerSortKey === 'availableKg'}
                      dir={offerSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleOfferSort('closeAt')}
                    className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Closes
                    <SortIndicator
                      active={offerSortKey === 'closeAt'}
                      dir={offerSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {filteredOffers.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-12 text-center text-xs text-neutral-400"
                  >
                    {listings.length === 0
                      ? 'No published coal listings available right now.'
                      : 'No offers match your search or filters.'}
                  </td>
                </tr>
              ) : (
                filteredOffers
                  .slice(
                    (offerPage - 1) * offerPageSize,
                    offerPage * offerPageSize,
                  )
                  .map((offer, idx) => {
                    const srNo = (offerPage - 1) * offerPageSize + idx + 1;
                    const shortId = formatShortId(offer.id, 'OFR');
                    const isSelected = selectedOffer?.id === offer.id;
                    return (
                      <tr
                        id={'listing-' + offer.id}
                        key={offer.id}
                        onClick={() => setSelectedListingId(offer.id)}
                        className={`cursor-pointer transition ${
                          isSelected
                            ? 'bg-[#f59723]/[0.08] hover:bg-[#f59723]/[0.12]'
                            : 'hover:bg-white/[0.025]'
                        }`}
                      >
                        <td className="px-4 py-3.5 text-center font-mono text-xs tabular-nums text-neutral-500 whitespace-nowrap">
                          {srNo}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailOffer(offer);
                            }}
                            className="font-mono text-xs font-bold text-[#f59723] underline decoration-[#f59723]/40 underline-offset-2 transition hover:text-[#ffb454] hover:decoration-[#ffb454] cursor-pointer"
                          >
                            {shortId}
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-white">
                            {offer.siteName}
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            {formatPolicyLabel(offer.policyVersion)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="border border-white/15 bg-black/40 px-2 py-0.5 text-xs font-mono text-neutral-200">
                            {offer.grade}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-mono text-neutral-300 whitespace-nowrap">
                          {offer.startDay} → {offer.endDay}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold text-white whitespace-nowrap">
                          {formatTonnes(offer.availableKg)}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-neutral-300 whitespace-nowrap">
                          {formatDateIST(offer.closeAt)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusBadge label="Open" tone="success" />
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              title="View offer details"
                              aria-label={`View details for ${shortId}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDetailOffer(offer);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center border border-white/12 bg-black/30 text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                selectOfferForRequest(offer);
                              }}
                              className={`inline-flex h-8 items-center gap-1.5 border px-2.5 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                                isSelected
                                  ? 'border-[#f59723] bg-[#f59723] text-black'
                                  : 'border-[#f59723]/40 bg-[#f59723]/10 text-[#f59723] hover:bg-[#f59723] hover:text-black'
                              }`}
                            >
                              <Send size={11} />
                              {isSelected ? 'Selected' : 'Request'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={offerPage}
          pageSize={offerPageSize}
          totalItems={filteredOffers.length}
          onPageChange={setOfferPage}
        />
      </div>

      {/* Request Allocation Panel */}
      <form
        ref={requestFormRef}
        onSubmit={handleSubmit}
        className="border border-[#f59723]/30 bg-[#111111] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-white">
              Request Allocation
            </h2>
            {selectedOffer ? (
              <p className="mt-0.5 text-xs text-neutral-400">
                Target:{' '}
                <strong className="text-white">{selectedOffer.siteName}</strong>{' '}
                · <span className="font-mono text-[#f59723]">{formatShortId(selectedOffer.id, 'OFR')}</span>{' '}
                · {selectedOffer.grade} · Available:{' '}
                <strong className="font-mono text-white">
                  {formatTonnes(selectedOffer.availableKg)}
                </strong>
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-neutral-400">
                Select an open offer from the table above.
              </p>
            )}
          </div>
          {selectedOffer && (
            <StatusBadge label="Open" tone="success" />
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-8">
            <QuantityField
              label="Requested quantity"
              value={tonnes}
              onChange={setTonnes}
              disabled={!selectedOffer || submitting}
              required
            />
          </div>
          <div className="md:col-span-4">
            <button
              type="submit"
              disabled={!selectedOffer || submitting}
              className="w-full h-[46px] inline-flex items-center justify-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f] disabled:opacity-50 cursor-pointer"
            >
              <Send size={14} />
              {submitting ? 'Submitting…' : 'Submit Request'}
            </button>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-300"
          >
            {error}
          </p>
        ) : null}

        {receipt ? (
          <div
            role="status"
            className="border border-emerald-400/40 bg-emerald-500/15 px-3 py-2.5 text-xs text-emerald-300"
          >
            Receipt <strong>#{receipt.seq}</strong> issued for{' '}
            <strong>{receipt.siteName}</strong>. Status:{' '}
            <strong>Pending supplier approval</strong> (not guaranteed stock).
          </div>
        ) : null}
      </form>

      {/* My Organisation's Receipts Table */}
      <div className="border border-white/10 bg-[#111111] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-white">
              My Organisation&apos;s Receipts
            </h2>
            <span className="border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[11px] font-semibold text-neutral-300">
              {filteredReceipts.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 border border-white/15 bg-[#0a0a0a] px-3 text-neutral-400 focus-within:border-[#f59723]">
              <Search size={14} className="text-neutral-500" />
              <input
                type="search"
                value={receiptSearch}
                onChange={(e) => {
                  setReceiptSearch(e.target.value);
                  setReceiptPage(1);
                }}
                placeholder="Search receipt #, site…"
                className="h-9 w-44 sm:w-52 bg-transparent text-xs text-white placeholder:text-neutral-500 outline-none"
              />
            </label>

            <select
              aria-label="Filter receipts by status"
              value={receiptStateFilter}
              onChange={(e) => {
                setReceiptStateFilter(e.target.value);
                setReceiptPage(1);
              }}
              className="h-9 border border-white/15 bg-[#0a0a0a] px-3 text-xs text-white focus:border-[#f59723] focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="pending">Pending review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>

            {hasReceiptFilters && (
              <button
                type="button"
                onClick={() => {
                  setReceiptSearch('');
                  setReceiptStateFilter('');
                  setReceiptPage(1);
                }}
                className="inline-flex h-9 items-center gap-1 border border-white/15 bg-black/40 px-2.5 text-xs text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
              >
                <X size={13} />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/8 text-sm">
            <thead className="bg-[#0a0a0a] text-left text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              <tr>
                <th className="px-4 py-3 text-center w-14">Sr.</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleReceiptSort('seq')}
                    className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Receipt
                    <SortIndicator
                      active={receiptSortKey === 'seq'}
                      dir={receiptSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleReceiptSort('siteName')}
                    className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Site / Siding
                    <SortIndicator
                      active={receiptSortKey === 'siteName'}
                      dir={receiptSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleReceiptSort('requestedKg')}
                    className="inline-flex items-center justify-end gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Requested
                    <SortIndicator
                      active={receiptSortKey === 'requestedKg'}
                      dir={receiptSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleReceiptSort('state')}
                    className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Status
                    <SortIndicator
                      active={receiptSortKey === 'state'}
                      dir={receiptSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleReceiptSort('receivedAt')}
                    className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em] hover:text-white cursor-pointer"
                  >
                    Received
                    <SortIndicator
                      active={receiptSortKey === 'receivedAt'}
                      dir={receiptSortDir}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {filteredReceipts.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-xs text-neutral-400"
                  >
                    {requests.length === 0
                      ? 'No requests submitted yet. Select an offer above to join the queue.'
                      : 'No receipts match your search or filter.'}
                  </td>
                </tr>
              ) : (
                filteredReceipts
                  .slice(
                    (receiptPage - 1) * receiptPageSize,
                    receiptPage * receiptPageSize,
                  )
                  .map((r, idx) => {
                    const srNo = (receiptPage - 1) * receiptPageSize + idx + 1;
                    return (
                      <tr key={r.id} className="hover:bg-white/[0.025] transition">
                        <td className="px-4 py-3.5 text-center font-mono text-xs tabular-nums text-neutral-500 whitespace-nowrap">
                          {srNo}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setDetailReceipt(r)}
                            className="font-mono text-xs font-bold text-[#f59723] underline decoration-[#f59723]/40 underline-offset-2 transition hover:text-[#ffb454] hover:decoration-[#ffb454] cursor-pointer"
                          >
                            #{r.seq}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-neutral-100">
                          {r.siteName}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                          {formatTonnes(r.requestedKg)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusBadge
                            label={
                              r.state === 'pending' ? 'Pending review' : r.state
                            }
                            tone={
                              r.state === 'approved'
                                ? 'success'
                                : r.state === 'rejected'
                                  ? 'blocked'
                                  : 'caution'
                            }
                          />
                        </td>
                        <td className="px-4 py-3.5 text-xs text-neutral-300 whitespace-nowrap">
                          {formatDateIST(r.receivedAt)}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              title="View receipt details"
                              aria-label={`View receipt #${r.seq} details`}
                              onClick={() => setDetailReceipt(r)}
                              className="inline-flex h-8 w-8 items-center justify-center border border-white/12 bg-black/30 text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                            >
                              <Eye size={13} />
                            </button>
                            {r.allocationId ? (
                              <Link
                                href={`/allocations/${r.allocationId}`}
                                className="inline-flex h-8 items-center gap-1 border border-[#f59723]/40 bg-[#f59723]/10 px-2.5 text-[11px] font-semibold text-[#f59723] transition hover:bg-[#f59723] hover:text-black"
                              >
                                Allocation
                                <ArrowRight size={11} />
                              </Link>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={receiptPage}
          pageSize={receiptPageSize}
          totalItems={filteredReceipts.length}
          onPageChange={setReceiptPage}
        />
      </div>

      {/* Offer Details Modal */}
      <RecordDetailModal
        open={Boolean(detailOffer)}
        title={detailOffer ? formatShortId(detailOffer.id, 'OFR') : ''}
        subtitle={detailOffer ? detailOffer.siteName : undefined}
        badge={detailOffer ? <StatusBadge label="Open" tone="success" /> : null}
        fields={
          detailOffer
            ? [
                {
                  label: 'Offer ID',
                  value: formatShortId(detailOffer.id, 'OFR'),
                  mono: true,
                },
                {
                  label: 'Coal Grade',
                  value: detailOffer.grade,
                  mono: true,
                },
                {
                  label: 'Site / Siding',
                  value: detailOffer.siteName,
                  fullWidth: true,
                },
                {
                  label: 'Available Supply',
                  value: formatTonnes(detailOffer.availableKg),
                  mono: true,
                },
                {
                  label: 'Available (Integer kg)',
                  value: `${detailOffer.availableKg.toLocaleString('en-IN')} kg`,
                  mono: true,
                },
                {
                  label: 'Lifting Window',
                  value: `${detailOffer.startDay} to ${detailOffer.endDay}`,
                  mono: true,
                },
                {
                  label: 'Closes On',
                  value: formatDateIST(detailOffer.closeAt),
                },
                {
                  label: 'Allocation Policy',
                  value: formatPolicyLabel(detailOffer.policyVersion),
                  fullWidth: true,
                },
              ]
            : []
        }
        onClose={() => setDetailOffer(null)}
      />

      {/* Receipt Details Modal */}
      <RecordDetailModal
        open={Boolean(detailReceipt)}
        title={detailReceipt ? `Receipt #${detailReceipt.seq}` : ''}
        subtitle={detailReceipt ? detailReceipt.siteName : undefined}
        badge={
          detailReceipt ? (
            <StatusBadge
              label={
                detailReceipt.state === 'pending'
                  ? 'Pending review'
                  : detailReceipt.state
              }
              tone={
                detailReceipt.state === 'approved'
                  ? 'success'
                  : detailReceipt.state === 'rejected'
                    ? 'blocked'
                    : 'caution'
              }
            />
          ) : null
        }
        fields={
          detailReceipt
            ? [
                {
                  label: 'Receipt ID',
                  value: formatShortId(detailReceipt.id, 'RCP'),
                  mono: true,
                },
                {
                  label: 'Queue Number',
                  value: `#${detailReceipt.seq}`,
                  mono: true,
                },
                {
                  label: 'Site / Siding',
                  value: detailReceipt.siteName,
                  fullWidth: true,
                },
                {
                  label: 'Requested Quantity',
                  value: formatTonnes(detailReceipt.requestedKg),
                  mono: true,
                },
                {
                  label: 'Requested (Integer kg)',
                  value: `${detailReceipt.requestedKg.toLocaleString('en-IN')} kg`,
                  mono: true,
                },
                {
                  label: 'Received On',
                  value: formatDateIST(detailReceipt.receivedAt),
                },
                {
                  label: 'Decision / Notes',
                  value:
                    detailReceipt.state === 'pending'
                      ? 'Pending tonnes are not guaranteed stock until approved.'
                      : detailReceipt.reason || 'Decided by supplier',
                  fullWidth: true,
                },
              ]
            : []
        }
        href={
          detailReceipt?.allocationId
            ? `/allocations/${detailReceipt.allocationId}`
            : undefined
        }
        hrefLabel="Open Allocation"
        onClose={() => setDetailReceipt(null)}
      />
    </div>
  );
}
