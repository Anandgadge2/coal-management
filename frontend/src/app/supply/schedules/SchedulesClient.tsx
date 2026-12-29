'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  CalendarDays,
  Layers,
  Gavel,
  ArrowRight,
  Info,
  X,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Trash2,
  Eye,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { PaginationBar } from '@/components/PaginationBar';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import { formatShortId } from '@/domain/format';
import type { ActorSession } from '@/server/auth';
import { formatNumericInput, parseFormattedNumber } from '@/domain/format';

interface ScheduleRow {
  id: string;
  site_name: string;
  grade_code: string;
  month: string;
  scheduled_kg: string;
  auction_kg: string;
  status: string;
}

const GRADE_PRESETS = ['G10', 'G11', 'G12', 'G13', 'G14', 'G-11 Thermal Coal'];
const OTHER_GRADE = '__OTHER__';

function formatMtFromKg(kgStr: string | number): string {
  const mt = Number(kgStr) / 1000;
  if (!Number.isFinite(mt)) return '0 t';
  const hasDecimals = Math.abs(mt - Math.round(mt)) > 0.001;
  return `${mt.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 1 : 0,
    maximumFractionDigits: 3,
  })} t`;
}

function formatMonthLabel(ym: string): string {
  const parts = ym.split('-');
  if (parts.length !== 2) return ym;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, 1));
  if (Number.isNaN(d.getTime())) return ym;
  return d.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function CoalGradeSelect({
  choice,
  onChoiceChange,
  customValue,
  onCustomChange,
  label = 'Coal Grade',
}: {
  choice: string;
  onChoiceChange: (value: string) => void;
  customValue: string;
  onCustomChange: (value: string) => void;
  label?: string;
}) {
  return (
    <div className="space-y-2.5">
      <div>
        <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
          {label}
        </label>
        <select
          required
          value={choice}
          onChange={(e) => {
            const next = e.target.value;
            onChoiceChange(next);
            if (next !== OTHER_GRADE) {
              onCustomChange('');
            }
          }}
          className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
        >
          {GRADE_PRESETS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
          <option value={OTHER_GRADE}>Other (Enter custom grade…)</option>
        </select>
      </div>

      {choice === OTHER_GRADE && (
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#f59723] mb-1.5">
            Custom Coal Grade
          </label>
          <input
            required
            autoFocus
            type="text"
            value={customValue}
            onChange={(e) => onCustomChange(e.target.value)}
            placeholder="e.g. G9, Washed Coal, ROM"
            className="h-10 w-full border border-[#f59723]/60 bg-[#0a0a0a] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-[#f59723] focus:outline-none"
          />
        </div>
      )}
    </div>
  );
}

export function SchedulesClient({ actor }: { actor: ActorSession }) {
  const queryClient = useQueryClient();

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [siteId, setSiteId] = useState('');
  const [gradeChoice, setGradeChoice] = useState('G11');
  const [customGrade, setCustomGrade] = useState('');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [tonnes, setTonnes] = useState('5,000');
  const [createError, setCreateError] = useState<string | null>(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Feedback & UI
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // Add E-Auction modal state
  const [awardTarget, setAwardTarget] = useState<ScheduleRow | null>(null);
  const [awardRef, setAwardRef] = useState('');
  const [awardTonnes, setAwardTonnes] = useState('500');
  const [awardBusy, setAwardBusy] = useState(false);
  const [awardError, setAwardError] = useState<string | null>(null);

  // Add Site inline modal state
  const [showSiteModal, setShowSiteModal] = useState(false);
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteCode, setNewSiteCode] = useState('');
  const [newSiteBusy, setNewSiteBusy] = useState(false);
  const [newSiteError, setNewSiteError] = useState<string | null>(null);

  // Edit / Delete schedule modal state
  const [editTarget, setEditTarget] = useState<ScheduleRow | null>(null);
  const [editGradeChoice, setEditGradeChoice] = useState('G11');
  const [editCustomGrade, setEditCustomGrade] = useState('');
  const [editMonth, setEditMonth] = useState('');
  const [editTonnes, setEditTonnes] = useState('');
  const [editStatus, setEditStatus] = useState('approved');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ScheduleRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // View details modal state
  const [detailTarget, setDetailTarget] = useState<ScheduleRow | null>(null);

  const canWrite = ['supplier_officer', 'supervisor', 'administrator'].includes(
    actor.membership.role,
  );

  const { data: items = [], isLoading: loading } = useQuery<ScheduleRow[]>({
    queryKey: ['schedules'],
    queryFn: async () => {
      const res = await fetch('/api/v1/schedules').then((r) => r.json());
      return res.items ?? [];
    },
  });

  const { data: sites = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['master-options', 'sites'],
    queryFn: async () => {
      const res = await fetch('/api/v1/master-options').then((r) => r.json());
      return res.sites ?? [];
    },
    staleTime: 120_000,
  });

  const activeSiteId = siteId || sites[0]?.id || '';

  async function load() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['schedules'] }),
      queryClient.invalidateQueries({ queryKey: ['master-options', 'sites'] }),
    ]);
  }

  function openCreateModal() {
    setCreateError(null);
    setGradeChoice('G11');
    setCustomGrade('');
    setShowCreateModal(true);
  }

  async function createSchedule(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setError(null);
    setNotice(null);

    const resolvedGrade = (gradeChoice === OTHER_GRADE ? customGrade : gradeChoice).trim();
    const parsedTonnes = parseFormattedNumber(tonnes);

    if (!activeSiteId) {
      setCreateError('Please select a site or siding.');
      return;
    }
    if (!resolvedGrade) {
      setCreateError('Please enter a coal grade.');
      return;
    }
    if (!Number.isFinite(parsedTonnes) || parsedTonnes <= 0) {
      setCreateError('Scheduled quantity must be greater than zero tonnes.');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/v1/schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: activeSiteId,
          gradeCode: resolvedGrade,
          month,
          scheduledKg: Math.round(parsedTonnes * 1000),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create schedule.');
      setNotice(
        `Published monthly schedule for ${resolvedGrade} (${formatMonthLabel(month)} · ${parsedTonnes.toLocaleString('en-IN')} t).`,
      );
      setShowCreateModal(false);
      await load();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to save schedule.');
    } finally {
      setBusy(false);
    }
  }

  async function submitNewSite(e: React.FormEvent) {
    e.preventDefault();
    setNewSiteError(null);
    setNewSiteBusy(true);
    try {
      const res = await fetch('/api/v1/sites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newSiteName.trim(),
          code: newSiteCode.trim().toUpperCase(),
          timezone: 'Asia/Kolkata',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNewSiteError(data.message || 'Could not create site.');
        return;
      }
      const created = data.item as { id: string; name: string; code: string };
      await load();
      setSiteId(created.id);
      setNotice(`Added site "${created.name}" (${created.code}) and selected it.`);
      setShowSiteModal(false);
      setNewSiteName('');
      setNewSiteCode('');
    } catch {
      setNewSiteError('Network error creating site.');
    } finally {
      setNewSiteBusy(false);
    }
  }

  async function submitAward(e: React.FormEvent) {
    e.preventDefault();
    if (!awardTarget) return;
    setAwardError(null);
    const ref = awardRef.trim();
    const qty = parseFormattedNumber(awardTonnes);
    if (!ref) {
      setAwardError('Enter a unique e-auction award reference.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setAwardError('Award quantity must be greater than 0 tonnes.');
      return;
    }
    setAwardBusy(true);
    try {
      const res = await fetch(`/api/v1/schedules/${awardTarget.id}/awards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          awardRef: ref,
          kg: Math.round(qty * 1000),
          incremental: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add e-auction award.');
      setNotice(
        `Added e-auction award "${ref}" (+${qty.toLocaleString('en-IN')} t) to ${awardTarget.site_name} (${formatMonthLabel(awardTarget.month)}).`,
      );
      setAwardTarget(null);
      setAwardRef('');
      setAwardTonnes('500');
      await load();
    } catch (err) {
      setAwardError(err instanceof Error ? err.message : 'Unable to record award.');
    } finally {
      setAwardBusy(false);
    }
  }

  function openEditSchedule(row: ScheduleRow) {
    setEditTarget(row);
    if (GRADE_PRESETS.includes(row.grade_code)) {
      setEditGradeChoice(row.grade_code);
      setEditCustomGrade('');
    } else {
      setEditGradeChoice(OTHER_GRADE);
      setEditCustomGrade(row.grade_code);
    }
    setEditMonth(row.month);
    setEditTonnes(formatNumericInput(String(Number(row.scheduled_kg) / 1000)));
    setEditStatus(row.status);
    setEditError(null);
  }

  async function submitEditSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setEditError(null);
    setNotice(null);

    const resolvedGrade = (
      editGradeChoice === OTHER_GRADE ? editCustomGrade : editGradeChoice
    ).trim();
    const qty = parseFormattedNumber(editTonnes);

    if (!resolvedGrade) {
      setEditError('Please enter a coal grade.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setEditError('Scheduled quantity must be greater than 0 tonnes.');
      return;
    }

    setEditBusy(true);
    try {
      const res = await fetch(`/api/v1/schedules/${editTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gradeCode: resolvedGrade,
          month: editMonth,
          scheduledKg: Math.round(qty * 1000),
          status: editStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update schedule.');
      setNotice(`Updated schedule for ${editTarget.site_name} (${formatMonthLabel(editMonth)}).`);
      setEditTarget(null);
      await load();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update schedule.');
    } finally {
      setEditBusy(false);
    }
  }

  async function confirmDeleteSchedule() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/schedules/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to delete schedule.');
      setNotice(`Deleted schedule ${deleteTarget.grade_code} (${formatMonthLabel(deleteTarget.month)}).`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete schedule.');
    } finally {
      setDeleteBusy(false);
    }
  }

  const availableMonths = useMemo(
    () => Array.from(new Set(items.map((r) => r.month))).sort().reverse(),
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      if (monthFilter && r.month !== monthFilter) return false;
      if (!q) return true;
      return `${r.site_name} ${r.grade_code} ${r.month} ${r.status}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, search, monthFilter]);

  const totals = useMemo(() => {
    let scheduledKg = 0;
    let auctionKg = 0;
    for (const r of filtered) {
      scheduledKg += Number(r.scheduled_kg) || 0;
      auctionKg += Number(r.auction_kg) || 0;
    }
    return {
      scheduledKg,
      auctionKg,
      combinedKg: scheduledKg + auctionKg,
      count: filtered.length,
    };
  }, [filtered]);

  const previewNewAuctionTotalKg = awardTarget
    ? (Number(awardTarget.auction_kg) || 0) + Math.max(0, parseFormattedNumber(awardTonnes) || 0) * 1000
    : 0;
  const previewCombinedKg = awardTarget
    ? (Number(awardTarget.scheduled_kg) || 0) + previewNewAuctionTotalKg
    : 0;

  return (
    <AppShell
      actor={actor}
      title="Monthly Supply Schedules"
      subtitle="Baseline monthly coal targets and incremental e-auction awards."
      action={
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/supply"
            className="inline-flex h-10 items-center gap-2 border border-white/15 bg-black/40 px-4 text-xs font-semibold uppercase tracking-wider text-neutral-200 transition hover:border-[#f59723] hover:text-[#f59723]"
          >
            Supply Windows
            <ArrowRight size={14} />
          </Link>
          {canWrite && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-4 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f] cursor-pointer"
            >
              <Plus size={15} />
              New Schedule
            </button>
          )}
        </div>
      }
    >
      {/* Optional collapsible guide */}
      {showGuide && (
        <div className="flex items-start justify-between gap-4 border border-[#f59723]/30 bg-[#f59723]/8 px-4 py-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Info size={15} className="mt-0.5 shrink-0 text-[#f59723]" />
            <p className="leading-relaxed text-neutral-200">
              Set baseline monthly coal tonnage per site and grade using{' '}
              <strong className="text-white">New Schedule</strong>, then record incremental{' '}
              <strong className="text-[#f59723]">e-auction awards</strong> with a unique reference.
              Publish buyer-facing lifting windows from{' '}
              <Link href="/supply" className="font-semibold text-[#f59723] underline">
                Supply Windows
              </Link>
              .
            </p>
          </div>
          <button
            type="button"
            aria-label="Close guide"
            onClick={() => setShowGuide(false)}
            className="text-neutral-400 hover:text-white shrink-0 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Feedback Banners */}
      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={15} className="shrink-0" />
            {notice}
          </span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setNotice(null)}
            className="text-emerald-300/70 hover:text-emerald-200 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs font-semibold text-rose-300"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            {error}
          </span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError(null)}
            className="text-rose-300/70 hover:text-rose-200 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Compact KPI Summary */}
      <KpiGrid columns={4}>
        <KpiCard
          compact
          tone="blue"
          label="Total Scheduled"
          value={formatMtFromKg(totals.scheduledKg)}
          subtext="Baseline monthly plan"
          icon={<CalendarDays className="h-4 w-4" />}
        />
        <KpiCard
          compact
          tone="amber"
          label="E-Auction Awards"
          value={formatMtFromKg(totals.auctionKg)}
          subtext="Incremental auction lots"
          icon={<Gavel className="h-4 w-4" />}
        />
        <KpiCard
          compact
          tone="teal"
          label="Combined Supply"
          value={formatMtFromKg(totals.combinedKg)}
          subtext="Scheduled + e-auction"
          icon={<Layers className="h-4 w-4" />}
        />
        <KpiCard
          compact
          tone="emerald"
          label="Schedules Shown"
          value={totals.count}
          subtext={monthFilter ? formatMonthLabel(monthFilter) : 'All months'}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </KpiGrid>

      {/* Clean Schedules Table */}
      <div className="border border-white/10 bg-[#111111] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-white">
              Published Schedules
            </h2>
            <span className="border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[11px] font-semibold text-neutral-300">
              {filtered.length}
            </span>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-400 hover:text-[#f59723] transition cursor-pointer ml-1"
            >
              <Info size={13} />
              <span>{showGuide ? 'Hide guide' : 'Guide'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 border border-white/15 bg-[#0a0a0a] px-3 text-neutral-400 focus-within:border-[#f59723]">
              <Search size={14} className="text-neutral-500" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search site or grade…"
                className="h-9 w-44 sm:w-52 bg-transparent text-xs text-white placeholder:text-neutral-500 outline-none"
              />
            </label>
            <select
              aria-label="Filter by month"
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 border border-white/15 bg-[#0a0a0a] px-3 text-xs text-white focus:border-[#f59723] focus:outline-none"
            >
              <option value="">All months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)} ({m})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/8 text-sm">
            <thead className="bg-[#0a0a0a] text-left text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              <tr>
                <th className="px-4 py-3 text-center w-14">Sr.</th>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3">Site / Siding</th>
                <th className="px-4 py-3">Grade</th>
                <th className="px-4 py-3 text-right">Scheduled</th>
                <th className="px-4 py-3 text-right">E-Auction</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-5 py-12 text-center text-xs text-neutral-400">
                    Loading monthly schedules…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-14 text-center space-y-3">
                    <p className="text-xs text-neutral-400">
                      No monthly schedules match your filter.
                    </p>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex h-9 items-center gap-1.5 bg-[#f59723] px-4 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f] cursor-pointer"
                      >
                        <Plus size={14} />
                        Publish First Schedule
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filtered.slice((page - 1) * pageSize, page * pageSize).map((r, idx) => {
                  const srNo = (page - 1) * pageSize + idx + 1;
                  const shortId = formatShortId(r.id, 'SCH');
                  const auctionKg = Number(r.auction_kg) || 0;
                  const combinedKg = (Number(r.scheduled_kg) || 0) + auctionKg;
                  return (
                    <tr key={r.id} className="hover:bg-white/[0.025] transition">
                      <td className="px-4 py-3.5 text-center font-mono text-xs tabular-nums text-neutral-500 whitespace-nowrap">
                        {srNo}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(r)}
                          className="font-mono text-xs font-bold text-[#f59723] underline decoration-[#f59723]/40 underline-offset-2 transition hover:text-[#ffb454] hover:decoration-[#ffb454] cursor-pointer"
                        >
                          {shortId}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-semibold text-white">{formatMonthLabel(r.month)}</span>
                        <span className="ml-2 font-mono text-[11px] text-neutral-500">
                          {r.month}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-neutral-100">{r.site_name}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="border border-white/15 bg-black/40 px-2 py-0.5 text-xs font-mono text-neutral-200">
                          {r.grade_code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-neutral-300 whitespace-nowrap">
                        {formatMtFromKg(r.scheduled_kg)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {auctionKg > 0 ? (
                          <span className="text-[#f59723] font-semibold">
                            {formatMtFromKg(auctionKg)}
                          </span>
                        ) : (
                          <span className="text-neutral-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold text-white whitespace-nowrap">
                        {formatMtFromKg(combinedKg)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 border border-[#f59723]/35 bg-[#f59723]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f59723]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#f59723]" />
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="View schedule details"
                            aria-label={`View details for ${shortId}`}
                            onClick={() => setDetailTarget(r)}
                            className="inline-flex h-8 w-8 items-center justify-center border border-white/12 bg-black/30 text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                          >
                            <Eye size={13} />
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setAwardTarget(r);
                                  setAwardRef('');
                                  setAwardTonnes('500');
                                  setAwardError(null);
                                }}
                                className="inline-flex h-8 items-center gap-1.5 border border-[#f59723]/40 bg-[#f59723]/10 px-2.5 text-[11px] font-semibold text-[#f59723] transition hover:bg-[#f59723] hover:text-black cursor-pointer"
                              >
                                <Gavel size={12} />
                                Add Award
                              </button>
                              <button
                                type="button"
                                title="Edit schedule"
                                aria-label={`Edit schedule ${shortId}`}
                                onClick={() => openEditSchedule(r)}
                                className="inline-flex h-8 w-8 items-center justify-center border border-white/12 bg-black/30 text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                title="Delete schedule"
                                aria-label={`Delete schedule ${shortId}`}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(r);
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center border border-white/12 bg-black/30 text-neutral-400 transition hover:border-rose-500/50 hover:bg-rose-950/30 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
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
          page={page}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </div>

      {/* Publish New Monthly Schedule Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Publish new monthly schedule"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !busy && setShowCreateModal(false)}
        >
          <div
            className="w-full max-w-lg border border-white/15 bg-[#111111] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Supply Planning
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  Publish New Monthly Schedule
                </h3>
                <p className="mt-1 text-xs text-neutral-400">
                  Values are stored internally in integer kilograms.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowCreateModal(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {createError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {createError}
              </div>
            )}

            <form onSubmit={createSchedule} className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Site / Siding
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewSiteError(null);
                      setShowSiteModal(true);
                    }}
                    className="text-[10px] font-bold uppercase tracking-wider text-[#f59723] hover:underline cursor-pointer"
                  >
                    + Add Site
                  </button>
                </div>
                <select
                  required
                  value={activeSiteId}
                  onChange={(e) => setSiteId(e.target.value)}
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                >
                  <option value="">Select site…</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <CoalGradeSelect
                choice={gradeChoice}
                onChoiceChange={setGradeChoice}
                customValue={customGrade}
                onCustomChange={setCustomGrade}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    Target Month
                  </label>
                  <input
                    required
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    Scheduled Qty (Tonnes)
                  </label>
                  <input
                    required
                    type="text"
                    inputMode="decimal"
                    value={tonnes}
                    onChange={(e) => setTonnes(formatNumericInput(e.target.value))}
                    placeholder="e.g. 5,000"
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono tabular-nums text-white focus:border-[#f59723] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-white/10 pt-4">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowCreateModal(false)}
                  className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:border-white/35 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  disabled={busy}
                  type="submit"
                  className="inline-flex h-10 items-center justify-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f] disabled:opacity-60 cursor-pointer"
                >
                  <Plus size={15} />
                  {busy ? 'Publishing…' : 'Publish Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Site / Siding Modal */}
      {showSiteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add new site or siding"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !newSiteBusy && setShowSiteModal(false)}
        >
          <div
            className="w-full max-w-md border border-white/15 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Site Master
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  Add New Site / Siding
                </h3>
                <p className="mt-1 text-xs text-neutral-400">
                  New sites appear immediately in Monthly Schedules and Supply Listings.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowSiteModal(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {newSiteError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {newSiteError}
              </div>
            )}

            <form onSubmit={submitNewSite} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Site / Siding Name
                </label>
                <input
                  required
                  autoFocus
                  value={newSiteName}
                  onChange={(e) => setNewSiteName(e.target.value)}
                  placeholder="e.g. Hingula Open Cast Project"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Unique Site Code
                </label>
                <input
                  required
                  value={newSiteCode}
                  onChange={(e) => setNewSiteCode(e.target.value.toUpperCase())}
                  placeholder="e.g. MCL-HIN-02"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono uppercase text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2.5 pt-1">
                <Link
                  href="/admin/sites"
                  className="text-[11px] font-semibold text-neutral-400 hover:text-[#f59723]"
                >
                  Manage all sites →
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={newSiteBusy}
                    onClick={() => setShowSiteModal(false)}
                    className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:border-white/35 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={newSiteBusy}
                    className="h-10 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] disabled:opacity-60 cursor-pointer"
                  >
                    {newSiteBusy ? 'Creating…' : 'Create Site'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add E-Auction Award Modal */}
      {awardTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add incremental e-auction award"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !awardBusy && setAwardTarget(null)}
        >
          <div
            className="w-full max-w-md border border-white/15 bg-[#111111] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Incremental Award
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  Add E-Auction Tonnage
                </h3>
                <p className="mt-1 text-xs text-neutral-400">
                  {awardTarget.site_name} · {awardTarget.grade_code} ·{' '}
                  {formatMonthLabel(awardTarget.month)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setAwardTarget(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {awardError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {awardError}
              </div>
            )}

            <form onSubmit={submitAward} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Unique Award Reference
                </label>
                <input
                  required
                  autoFocus
                  value={awardRef}
                  onChange={(e) => setAwardRef(e.target.value)}
                  placeholder="e.g. EAU-2026-12-004"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Incremental Quantity (Tonnes)
                </label>
                <input
                  required
                  type="text"
                  inputMode="decimal"
                  value={awardTonnes}
                  onChange={(e) => setAwardTonnes(formatNumericInput(e.target.value))}
                  placeholder="e.g. 500"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono tabular-nums text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>

              <div className="border border-white/10 bg-[#0a0a0a] p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Baseline Scheduled</span>
                  <span className="font-mono text-white">
                    {formatMtFromKg(awardTarget.scheduled_kg)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">New E-Auction Total</span>
                  <span className="font-mono font-semibold text-[#f59723]">
                    {formatMtFromKg(previewNewAuctionTotalKg)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-1.5 font-bold">
                  <span className="text-white">Updated Combined Supply</span>
                  <span className="font-mono text-white">
                    {formatMtFromKg(previewCombinedKg)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={awardBusy}
                  onClick={() => setAwardTarget(null)}
                  className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:border-white/35 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={awardBusy}
                  className="h-10 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] disabled:opacity-60 cursor-pointer"
                >
                  {awardBusy ? 'Recording…' : 'Record Award'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Schedule Modal */}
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
                  Monthly Schedule
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  Edit Schedule
                </h3>
                <p className="mt-1 text-xs text-neutral-400">{editTarget.site_name}</p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditTarget(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            {editError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {editError}
              </div>
            )}
            <form onSubmit={submitEditSchedule} className="space-y-4">
              <CoalGradeSelect
                choice={editGradeChoice}
                onChoiceChange={setEditGradeChoice}
                customValue={editCustomGrade}
                onCustomChange={setEditCustomGrade}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    Target Month
                  </label>
                  <input
                    required
                    type="month"
                    value={editMonth}
                    onChange={(e) => setEditMonth(e.target.value)}
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    Scheduled Qty (Tonnes)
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
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                >
                  <option value="approved">Approved</option>
                  <option value="draft">Draft</option>
                  <option value="closed">Closed</option>
                </select>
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

      {/* Delete Schedule Modal */}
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
                  Delete {deleteTarget.grade_code} ({deleteTarget.month})?
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setDeleteTarget(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-neutral-300">
              Schedules with attached e-auction awards cannot be deleted.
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
                onClick={confirmDeleteSchedule}
                className="h-10 bg-rose-600 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
              >
                {deleteBusy ? 'Deleting…' : 'Delete Schedule'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* View Schedule Details Modal */}
      <RecordDetailModal
        open={Boolean(detailTarget)}
        title={detailTarget ? formatShortId(detailTarget.id, 'SCH') : ''}
        subtitle={
          detailTarget
            ? `${detailTarget.site_name} · ${formatMonthLabel(detailTarget.month)}`
            : undefined
        }
        badge={
          detailTarget ? (
            <span className="inline-flex items-center gap-1.5 border border-[#f59723]/35 bg-[#f59723]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f59723]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#f59723]" />
              {detailTarget.status}
            </span>
          ) : null
        }
        fields={
          detailTarget
            ? [
                {
                  label: 'Schedule ID',
                  value: formatShortId(detailTarget.id, 'SCH'),
                  mono: true,
                },
                {
                  label: 'Target Month',
                  value: `${formatMonthLabel(detailTarget.month)} (${detailTarget.month})`,
                },
                {
                  label: 'Site / Siding',
                  value: detailTarget.site_name,
                  fullWidth: true,
                },
                {
                  label: 'Coal Grade',
                  value: detailTarget.grade_code,
                  mono: true,
                },
                {
                  label: 'Status',
                  value: detailTarget.status.toUpperCase(),
                },
                {
                  label: 'Baseline Scheduled',
                  value: formatMtFromKg(detailTarget.scheduled_kg),
                  mono: true,
                },
                {
                  label: 'E-Auction Awards',
                  value:
                    (Number(detailTarget.auction_kg) || 0) > 0
                      ? formatMtFromKg(detailTarget.auction_kg)
                      : '—',
                  mono: true,
                },
                {
                  label: 'Combined Supply',
                  value: formatMtFromKg(
                    (Number(detailTarget.scheduled_kg) || 0) +
                      (Number(detailTarget.auction_kg) || 0),
                  ),
                  mono: true,
                },
                {
                  label: 'Scheduled (Integer kg)',
                  value: `${Number(detailTarget.scheduled_kg || 0).toLocaleString('en-IN')} kg`,
                  mono: true,
                },
                {
                  label: 'Full Reference UUID',
                  value: detailTarget.id,
                  mono: true,
                  fullWidth: true,
                },
              ]
            : []
        }
        href="/supply"
        hrefLabel="Open Supply Windows"
        onClose={() => setDetailTarget(null)}
      />
    </AppShell>
  );
}
