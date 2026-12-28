'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { X, ArrowUpRight } from 'lucide-react';

export interface DetailField {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  fullWidth?: boolean;
}

interface RecordDetailModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  fields: DetailField[];
  href?: string;
  hrefLabel?: string;
  onClose: () => void;
}

export function RecordDetailModal({
  open,
  title,
  subtitle,
  badge,
  fields,
  href,
  hrefLabel = 'Open full page',
  onClose,
}: RecordDetailModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="obsidian-app fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-white/15 bg-[#111111] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-mono text-base font-bold text-white">
                {title}
              </h2>
              {badge}
            </div>
            {subtitle ? (
              <p className="text-xs text-neutral-400 truncate">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close details"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/15 bg-[#141414] text-neutral-300 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-5 py-5 max-h-[65vh] overflow-y-auto">
          {fields.map((f) => (
            <div
              key={f.label}
              className={f.fullWidth ? 'sm:col-span-2' : ''}
            >
              <dt className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                {f.label}
              </dt>
              <dd
                className={`mt-1 text-sm font-medium text-white break-words ${
                  f.mono ? 'font-mono tabular-nums' : ''
                }`}
              >
                {f.value ?? '—'}
              </dd>
            </div>
          ))}
        </dl>

        {href ? (
          <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-[#0a0a0a] px-5 py-3">
            <Link
              href={href}
              onClick={onClose}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#f59723] px-3.5 text-xs font-bold text-black transition hover:bg-[#e0820f]"
            >
              {hrefLabel}
              <ArrowUpRight size={14} />
            </Link>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
