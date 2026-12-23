'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function PaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
  className = '',
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line-soft)] px-4 py-3 text-[13px] text-[var(--muted)] ${className}`}
    >
      <span className="tabular-nums">
        Showing <strong className="text-[var(--ink)]">{start}–{end}</strong> of{' '}
        <strong className="text-[var(--ink)]">{totalItems}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-[10px] border border-[var(--line)] bg-white px-3 text-[12px] font-medium text-[var(--ink)] disabled:opacity-45"
        >
          <ChevronLeft size={14} />
          Prev
        </button>
        <span className="px-2 tabular-nums text-[12px] font-semibold text-[var(--ink)]">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-[10px] border border-[var(--line)] bg-white px-3 text-[12px] font-medium text-[var(--ink)] disabled:opacity-45"
        >
          Next
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
