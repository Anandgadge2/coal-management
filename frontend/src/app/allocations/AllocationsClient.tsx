'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock3,
  Info,
  Layers,
  Search,
  X,
} from 'lucide-react';
import { PaginationBar } from '@/components/PaginationBar';

export interface AllocationRow {
  id: string;
  site_name: string;
  buyer_name: string;
  approved_kg: string;
  held_kg: string;
  lifted_kg: string;
  expired_kg: string;
  start_day: string;
  end_day: string;
  policy_version: string;
}

function fmtMt(kg: number): string {
  const mt = kg / 1000;
  const hasDec = Math.abs(mt - Math.round(mt)) > 0.001;
  return `${mt.toLocaleString('en-IN', {
    minimumFractionDigits: hasDec ? 1 : 0,
    maximumFractionDigits: 3,
  })} t`;
}

function policyLabel(p: string): string {
  return p.toLowerCase().includes('fixed') ? 'Fixed 3-Day' : 'Rolling 3-Day';
}

export function AllocationsClient({ rows }: { rows: AllocationRow[] }) {
  const [search, setSearch] = useState('');
  const [policyFilter, setPolicyFilter] = useState('');
  const [showGuide, setShowGuide] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (policyFilter && !r.policy_version.toLowerCase().includes(policyFilter)) {
        return false;
      }
      if (!q) return true;
      return `${r.site_name} ${r.buyer_name} ${r.policy_version}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, search, policyFilter]);

  const totals = useMemo(() => {
    let approved = 0;
    let held = 0;
    let lifted = 0;
    let expired = 0;
    for (const r of filtered) {
      approved += Number(r.approved_kg) || 0;
      held += Number(r.held_kg) || 0;
      lifted += Number(r.lifted_kg) || 0;
      expired += Number(r.expired_kg) || 0;
    }
    const free = Math.max(0, approved - held - lifted - expired);
    return { approved, held, lifted, expired, free };
  }, [filtered]);

  return (
    <div className="space-y-5">
      {showGuide && (
        <div className="flex items-start justify-between gap-4 border border-[#f59723]/35 bg-[#f59723]/10 px-4 py-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Info size={16} className="mt-0.5 shrink-0 text-[#f59723]" />
            <p className="leading-relaxed text-neutral-200">
              <strong className="font-bold text-white">Quota ledger identity:</strong>{' '}
              Every approved entitlement reconciles cleanly across daily buckets:{' '}
              <span className="font-mono text-[#f59723]">
                Approved = Held + Lifted + Expired + Free
              </span>
              . Click <strong>Open</strong> to nominate carriers or inspect day-by-day buckets.
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss guide"
            onClick={() => setShowGuide(false)}
            className="text-neutral-400 hover:text-white shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Total Approved
            </p>
            <Boxes size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold tabular-nums text-white">
            {fmtMt(totals.approved)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {filtered.length} allocation{filtered.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Held at Gate
            </p>
            <Clock3 size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#f59723]">
            {fmtMt(totals.held)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Reserved for active trucks</p>
        </div>
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Lifted &amp; Settled
            </p>
            <CheckCircle2 size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold tabular-nums text-white">
            {fmtMt(totals.lifted)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {totals.approved > 0
              ? `${((totals.lifted / totals.approved) * 100).toFixed(1)}% completed`
              : '0% completed'}
          </p>
        </div>
        <div className="kpi-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Free Balance
            </p>
            <Layers size={16} className="text-[#f59723]" />
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#f59723]">
            {fmtMt(totals.free)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            Expired: {fmtMt(totals.expired)}
          </p>
        </div>
      </div>

      {/* Filterable Table */}
      <div className="border border-white/10 bg-[#111111] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-white">
              Approved Allocations
            </h2>
            <span className="border border-[#f59723]/40 bg-[#f59723]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#f59723]">
              {filtered.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 border border-white/15 bg-[#0a0a0a] px-3 text-neutral-400 focus-within:border-[#f59723]">
              <Search size={14} className="text-[#f59723]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search site or buyer…"
                className="h-9 bg-transparent text-xs text-white placeholder:text-neutral-500 outline-none"
              />
            </label>
            <select
              aria-label="Filter policy"
              value={policyFilter}
              onChange={(e) => {
                setPolicyFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 border border-white/15 bg-[#0a0a0a] px-3 text-xs text-white focus:border-[#f59723] focus:outline-none"
            >
              <option value="">All policies</option>
              <option value="rolling">Rolling 3-Day</option>
              <option value="fixed">Fixed 3-Day</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0a0a0a] text-left text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              <tr>
                <th className="px-5 py-3.5">Site / Buyer</th>
                <th className="px-5 py-3.5">Policy &amp; Period</th>
                <th className="px-5 py-3.5 text-right">Approved</th>
                <th className="px-5 py-3.5 text-right">Held</th>
                <th className="px-5 py-3.5 text-right">Lifted</th>
                <th className="px-5 py-3.5 min-w-[160px]">Progress</th>
                <th className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-xs text-neutral-400">
                    No allocations match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.slice((page - 1) * pageSize, page * pageSize).map((r) => {
                  const approved = Number(r.approved_kg) || 0;
                  const held = Number(r.held_kg) || 0;
                  const lifted = Number(r.lifted_kg) || 0;
                  const expired = Number(r.expired_kg) || 0;
                  const pct = approved > 0 ? Math.min(100, Math.round((lifted / approved) * 100)) : 0;
                  return (
                    <tr key={r.id} className="hover:bg-white/[0.03] transition">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-white">{r.site_name}</p>
                        <p className="text-xs text-neutral-400">{r.buyer_name}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className="border border-white/15 bg-black/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-200">
                          {policyLabel(r.policy_version)}
                        </span>
                        <p className="mt-1 font-mono text-[11px] text-neutral-400 whitespace-nowrap">
                          {String(r.start_day).slice(0, 10)} → {String(r.end_day).slice(0, 10)}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-right font-mono font-bold tabular-nums text-white">
                        {fmtMt(approved)}
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums text-[#f59723]">
                        {fmtMt(held)}
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums text-neutral-200">
                        {fmtMt(lifted)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-between text-[11px] font-mono mb-1">
                          <span className="text-neutral-400">Exp: {fmtMt(expired)}</span>
                          <span className="font-bold text-[#f59723]">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-white/10 overflow-hidden">
                          <div className="h-full bg-[#f59723]" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <Link
                          href={`/allocations/${r.id}`}
                          className="inline-flex h-8 items-center gap-1.5 border border-[#f59723]/45 bg-[#f59723]/10 px-3 text-[11px] font-bold uppercase tracking-wider text-[#f59723] transition hover:bg-[#f59723] hover:text-black"
                        >
                          Open <ArrowRight size={12} />
                        </Link>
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
    </div>
  );
}
