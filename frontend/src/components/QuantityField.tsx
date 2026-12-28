'use client';

import React, { useId } from 'react';
import { parseTonnesToKg, formatKg, formatNumericInput } from '@/domain/format';

export function QuantityField({
  label,
  value,
  onChange,
  hint,
  disabled,
  required,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  hint?: string;
  disabled?: boolean;
  required?: boolean;
}) {
  const id = useId();
  const parsed = value.trim() ? parseTonnesToKg(value) : null;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-[var(--ink)]">
        {label}
        {required ? <span className="text-[var(--blocked-fg)]"> *</span> : null}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(formatNumericInput(e.target.value))}
          placeholder="0.000"
          aria-invalid={parsed && !parsed.ok ? 'true' : 'false'}
          className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 pr-10 text-sm tabular-nums text-[var(--ink)] placeholder:text-[var(--muted)] disabled:bg-[var(--canvas)] disabled:opacity-60"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 text-xs font-medium text-[var(--muted)]"
        >
          t
        </span>
      </div>
      <div className="flex items-center justify-between text-xs">
        {parsed && !parsed.ok ? (
          <span role="alert" className="text-[var(--blocked-fg)] font-medium">
            {parsed.error}
          </span>
        ) : (
          <span className="text-[var(--muted)]">{hint || 'Up to 3 decimal places (en-IN)'}</span>
        )}
        {parsed && parsed.ok ? (
          <span className="tabular-nums font-medium text-[var(--ink)]">
            = {formatKg(parsed.kg)}
          </span>
        ) : null}
      </div>
    </div>
  );
}
