'use client';

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export function DecisionDialog({
  open,
  title,
  description,
  buyer,
  site,
  quantityLabel,
  effectSummary,
  confirmLabel,
  confirmTone = 'accent',
  reasonRequired = false,
  reason,
  onReasonChange,
  saving,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  buyer: string;
  site: string;
  quantityLabel: string;
  effectSummary: string;
  confirmLabel: string;
  confirmTone?: 'accent' | 'blocked';
  reasonRequired?: boolean;
  reason: string;
  onReasonChange: (val: string) => void;
  saving: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const onCloseRef = useRef(onClose);
  const savingRef = useRef(saving);

  useEffect(() => {
    onCloseRef.current = onClose;
    savingRef.current = saving;
  });

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    (textareaRef.current ?? closeBtnRef.current)?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingRef.current) onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#191B2D]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="decision-dialog-title"
    >
      <div className="w-full max-w-md rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="decision-dialog-title" className="text-lg font-semibold text-[var(--ink)]">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
            ) : null}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[var(--radius-control)] text-[var(--muted)] hover:bg-[var(--canvas)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-4 space-y-2 rounded-[12px] border border-[var(--line-soft)] bg-[var(--canvas)] p-4 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-[var(--muted)]">Buyer</dt>
            <dd className="font-medium text-right text-[var(--ink)]">{buyer}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[var(--muted)]">Site</dt>
            <dd className="font-medium text-right text-[var(--ink)]">{site}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[var(--muted)]">Quantity</dt>
            <dd className="font-semibold tabular-nums text-right text-[var(--ink)]">
              {quantityLabel}
            </dd>
          </div>
          <div className="border-t border-[var(--line-soft)] pt-2 text-xs text-[var(--muted)]">
            {effectSummary}
          </div>
        </dl>

        <div className="mt-4 space-y-1.5">
          <label htmlFor="decision-reason" className="block text-xs font-medium text-[var(--ink)]">
            Decision reason {reasonRequired ? <span className="text-[var(--blocked-fg)]">*</span> : '(optional)'}
          </label>
          <textarea
            ref={textareaRef}
            id="decision-reason"
            rows={3}
            disabled={saving}
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder={
              reasonRequired
                ? 'State the reason shown to the buyer (min 3 characters)...'
                : 'Optional note for audit trail...'
            }
            className="w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {error ? (
          <p role="alert" className="mt-3 rounded-[var(--radius-control)] bg-[var(--blocked-bg)] px-3 py-2 text-xs font-medium text-[var(--blocked-fg)]">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] hover:bg-[var(--canvas)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || (reasonRequired && reason.trim().length < 3)}
            onClick={onConfirm}
            className={`min-h-[44px] rounded-[var(--radius-control)] px-4 text-sm font-medium text-white disabled:opacity-50 ${
              confirmTone === 'blocked'
                ? 'bg-[var(--blocked-fg)] hover:opacity-90'
                : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
            }`}
          >
            {saving ? 'Saving...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
