'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
  className?: string;
}

export function PaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
  pageSizeOptions,
  onPageSizeChange,
  className = '',
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  if (totalItems === 0 || (totalItems <= pageSize && !onPageSizeChange)) return null;

  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const btnCls =
    'inline-flex h-8 min-w-[32px] items-center justify-center gap-1 rounded-[4px] border border-white/15 bg-[#141414] px-2.5 text-[12px] font-medium text-neutral-200 transition hover:border-[#f59723] hover:text-[#f59723] disabled:pointer-events-none disabled:opacity-40 cursor-pointer';

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-3 text-[12px] text-neutral-400 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          Showing{' '}
          <strong className="font-semibold text-white">
            {start}–{end}
          </strong>{' '}
          of <strong className="font-semibold text-white">{totalItems}</strong>
        </span>
        {onPageSizeChange && pageSizeOptions && pageSizeOptions.length > 0 ? (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400">
            <span>Rows</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              className="h-8 rounded-[4px] border border-white/15 bg-[#0a0a0a] px-2 text-[12px] font-medium text-white outline-none focus:border-[#f59723]"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center gap-1.5" role="navigation" aria-label="Pagination">
          <button
            type="button"
            aria-label="First page"
            disabled={safePage <= 1}
            onClick={() => onPageChange(1)}
            className={btnCls}
          >
            <ChevronsLeft size={14} />
          </button>
          <button
            type="button"
            aria-label="Previous page"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className={btnCls}
          >
            <ChevronLeft size={14} />
            <span className="hidden sm:inline">Prev</span>
          </button>
          <span className="px-2 tabular-nums text-[12px] font-semibold text-white">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className={btnCls}
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight size={14} />
          </button>
          <button
            type="button"
            aria-label="Last page"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(totalPages)}
            className={btnCls}
          >
            <ChevronsRight size={14} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
