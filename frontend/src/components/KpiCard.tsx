import React from 'react';
import Link from 'next/link';

export type KpiTone = 'blue' | 'teal' | 'emerald' | 'amber' | 'rose' | 'slate';

const TONE_STYLES: Record<
  KpiTone,
  {
    card: string;
    active: string;
    label: string;
    icon: string;
    value: string;
    subtext: string;
    focus: string;
  }
> = {
  blue: {
    card: 'kpi-tone-blue',
    active: 'border-blue-400/70 ring-1 ring-blue-400/50',
    label: 'kpi-label-blue',
    icon: 'kpi-icon-blue',
    value: 'kpi-value-blue',
    subtext: 'kpi-sub-blue',
    focus: 'focus-visible:ring-blue-500',
  },
  teal: {
    card: 'kpi-tone-teal',
    active: 'border-teal-400/70 ring-1 ring-teal-400/50',
    label: 'kpi-label-teal',
    icon: 'kpi-icon-teal',
    value: 'kpi-value-teal',
    subtext: 'kpi-sub-teal',
    focus: 'focus-visible:ring-teal-500',
  },
  emerald: {
    card: 'kpi-tone-emerald',
    active: 'border-emerald-400/70 ring-1 ring-emerald-400/50',
    label: 'kpi-label-emerald',
    icon: 'kpi-icon-emerald',
    value: 'kpi-value-emerald',
    subtext: 'kpi-sub-emerald',
    focus: 'focus-visible:ring-emerald-500',
  },
  amber: {
    card: 'kpi-tone-amber',
    active: 'border-amber-400/70 ring-1 ring-amber-400/50',
    label: 'kpi-label-amber',
    icon: 'kpi-icon-amber',
    value: 'kpi-value-amber',
    subtext: 'kpi-sub-amber',
    focus: 'focus-visible:ring-amber-500',
  },
  rose: {
    card: 'kpi-tone-rose',
    active: 'border-rose-400/70 ring-1 ring-rose-400/50',
    label: 'kpi-label-rose',
    icon: 'kpi-icon-rose',
    value: 'kpi-value-rose',
    subtext: 'kpi-sub-rose',
    focus: 'focus-visible:ring-rose-500',
  },
  slate: {
    card: 'kpi-tone-slate',
    active: 'border-neutral-400/70 ring-1 ring-neutral-400/40',
    label: 'kpi-label-slate',
    icon: 'kpi-icon-slate',
    value: 'kpi-value-slate',
    subtext: 'kpi-sub-slate',
    focus: 'focus-visible:ring-neutral-400',
  },
};

export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: KpiTone;
  active?: boolean;
  compact?: boolean;
  onClick?: () => void;
  href?: string;
  className?: string;
  dataTour?: string;
}

export function KpiCard({
  label,
  value,
  subtext,
  icon,
  tone = 'blue',
  active = false,
  compact = false,
  onClick,
  href,
  className = '',
  dataTour,
}: KpiCardProps) {
  const s = TONE_STYLES[tone];
  const baseClass = [
    'kpi-card',
    s.card,
    compact ? 'p-3.5 sm:p-4' : 'p-3.5 sm:p-5',
    'text-left w-full block',
    onClick || href
      ? `kpi-card-interactive cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${s.focus}`
      : '',
    active ? s.active : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-[11px] font-bold uppercase tracking-wider truncate ${s.label}`}>
          {label}
        </p>
        {icon ? (
          <span
            className={`inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg ${s.icon}`}
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p
        className={`mt-2 font-mono font-bold tabular-nums leading-tight ${
          compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
        } ${s.value}`}
      >
        {value}
      </p>
      {subtext ? (
        <p className={`mt-1 text-[11px] font-medium sm:text-xs truncate ${s.subtext}`}>
          {subtext}
        </p>
      ) : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} prefetch={true} className={baseClass} data-tour={dataTour}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={baseClass}
        data-tour={dataTour}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={baseClass} data-tour={dataTour}>
      {content}
    </div>
  );
}

const GRID_COLS: Record<2 | 3 | 4 | 6, string> = {
  2: 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4',
  3: 'grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4',
  4: 'grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4',
  6: 'grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6',
};

export function KpiGrid({
  columns = 4,
  className = '',
  children,
}: {
  columns?: 2 | 3 | 4 | 6;
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`${GRID_COLS[columns]} ${className}`}>{children}</div>;
}
