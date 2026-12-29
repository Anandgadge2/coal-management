'use client';

import React, { useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { PaginationBar } from './PaginationBar';

export interface ColumnDef<T> {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  sortValue?: (row: T) => string | number;
  render: (row: T, index: number) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  rows: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T, index: number) => string;
  pageSize?: number;
  emptyMessage?: string;
  headerSlot?: React.ReactNode;
  srNoLabel?: string;
  showSrNo?: boolean;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  pageSize: initialPageSize = 10,
  emptyMessage = 'No records match your current filters.',
  headerSlot,
  srNoLabel = 'Sr. No.',
  showSrNo = true,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  React.useEffect(() => {
    setPage(1);
  }, [rows.length]);

  function handleSort(col: ColumnDef<T>) {
    if (!col.sortValue) return;
    setPage(1);
    if (sortKey !== col.key) {
      setSortKey(col.key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
      setSortDir('asc');
    }
  }

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return rows;
    const getter = col.sortValue;
    return [...rows].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, columns, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = useMemo(
    () => sortedRows.slice(startIdx, startIdx + pageSize),
    [sortedRows, startIdx, pageSize],
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      {headerSlot && (
        <div className="border-b border-slate-100 p-3.5 sm:p-4">{headerSlot}</div>
      )}
      {sortedRows.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">{emptyMessage}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <tr className="border-b border-slate-200">
                {showSrNo && (
                  <th className="w-16 whitespace-nowrap px-4 py-3 text-center">{srNoLabel}</th>
                )}
                {columns.map((col) => {
                  const sortable = Boolean(col.sortValue);
                  const isActive = sortKey === col.key;
                  const alignClass =
                    col.align === 'right'
                      ? 'text-right justify-end'
                      : col.align === 'center'
                        ? 'text-center justify-center'
                        : 'text-left justify-start';
                  return (
                    <th
                      key={col.key}
                      aria-sort={
                        sortable
                          ? isActive
                            ? sortDir === 'asc'
                              ? 'ascending'
                              : 'descending'
                            : 'none'
                          : undefined
                      }
                      className={`whitespace-nowrap px-4 py-3 ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'}`}
                    >
                      {sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col)}
                          className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider transition hover:text-emerald-700 ${alignClass} ${
                            isActive ? 'text-emerald-800' : 'text-slate-600'
                          }`}
                        >
                          <span>{col.label}</span>
                          {isActive ? (
                            sortDir === 'asc' ? (
                              <ArrowUp size={13} />
                            ) : (
                              <ArrowDown size={13} />
                            )
                          ) : (
                            <ArrowUpDown size={12} className="opacity-50" />
                          )}
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.map((row, i) => {
                const absoluteIndex = startIdx + i;
                return (
                  <tr
                    key={rowKey(row, absoluteIndex)}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    {showSrNo && (
                      <td className="px-4 py-3.5 text-center font-mono font-semibold text-slate-500 tabular-nums">
                        {absoluteIndex + 1}
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3.5 ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'} ${col.className ?? ''}`}
                      >
                        {col.render(row, absoluteIndex)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <PaginationBar
        page={safePage}
        pageSize={pageSize}
        totalItems={sortedRows.length}
        onPageChange={setPage}
        pageSizeOptions={[10, 15, 25, 50]}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}
