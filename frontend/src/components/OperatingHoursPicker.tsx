'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock3, X } from 'lucide-react';

interface TimeRange {
  startMinutes: number; // 0..1439
  endMinutes: number; // 0..1439
}

const MINUTES_IN_DAY = 1440;
const DIAL_SIZE = 248;
const DIAL_CENTER = DIAL_SIZE / 2;
const TRACK_RADIUS = 88;
const LABEL_RADIUS = 110;

const PRESETS: Array<{ label: string; start: number; end: number }> = [
  { label: '06–22', start: 6 * 60, end: 22 * 60 },
  { label: '06–18', start: 6 * 60, end: 18 * 60 },
  { label: '08–20', start: 8 * 60, end: 20 * 60 },
  { label: '24 Hrs', start: 0, end: 23 * 60 + 59 },
];

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatHHMM(totalMinutes: number): string {
  const m = ((Math.round(totalMinutes) % MINUTES_IN_DAY) + MINUTES_IN_DAY) % MINUTES_IN_DAY;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

function formatRangeValue(startMinutes: number, endMinutes: number): string {
  return `${formatHHMM(startMinutes)}-${formatHHMM(endMinutes)} IST`;
}

function formatDuration(startMinutes: number, endMinutes: number): {
  label: string;
  overnight: boolean;
} {
  let diff = endMinutes - startMinutes;
  let overnight = false;
  if (startMinutes === 0 && endMinutes === MINUTES_IN_DAY - 1) {
    return { label: '24h window', overnight: false };
  }
  if (diff < 0) {
    diff += MINUTES_IN_DAY;
    overnight = true;
  } else if (diff === 0) {
    diff = MINUTES_IN_DAY;
  }
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  const base = mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  return { label: overnight ? `${base} (overnight)` : base, overnight };
}

function parseTimeToken(token: string): number | null {
  const clean = token.trim().toUpperCase();
  const match = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/);
  if (!match) return null;
  let h = Number(match[1]);
  const m = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3];
  if (Number.isNaN(h) || Number.isNaN(m) || m < 0 || m > 59) return null;
  if (meridiem) {
    if (h < 1 || h > 12) return null;
    if (meridiem === 'AM' && h === 12) h = 0;
    if (meridiem === 'PM' && h !== 12) h += 12;
  } else if (h === 24 && m === 0) {
    return MINUTES_IN_DAY - 1;
  } else if (h < 0 || h > 23) {
    return null;
  }
  return h * 60 + m;
}

export function parseOperatingHours(value: string): TimeRange {
  const raw = (value || '').trim();
  if (/24\s*[x×/]\s*7|24\s*hrs?|24\s*hours/i.test(raw)) {
    return { startMinutes: 0, endMinutes: MINUTES_IN_DAY - 1 };
  }
  const stripped = raw.replace(/\bIST\b/gi, '').trim();
  const parts = stripped.split(/\s*(?:-|–|—|to)\s*/i);
  if (parts.length === 2 && parts[0] && parts[1]) {
    const start = parseTimeToken(parts[0]);
    const end = parseTimeToken(parts[1]);
    if (start !== null && end !== null) {
      return { startMinutes: start, endMinutes: end };
    }
  }
  return { startMinutes: 6 * 60, endMinutes: 22 * 60 };
}

function minutesToAngleRad(minutes: number): number {
  const norm = ((minutes % MINUTES_IN_DAY) + MINUTES_IN_DAY) % MINUTES_IN_DAY;
  return (norm / MINUTES_IN_DAY) * Math.PI * 2 - Math.PI / 2;
}

function polarToXY(radius: number, angleRad: number): { x: number; y: number } {
  return {
    x: DIAL_CENTER + radius * Math.cos(angleRad),
    y: DIAL_CENTER + radius * Math.sin(angleRad),
  };
}

function describeArc(startMinutes: number, endMinutes: number, radius: number): string {
  const isFull =
    (startMinutes === 0 && endMinutes === MINUTES_IN_DAY - 1) ||
    startMinutes === endMinutes;
  if (isFull) {
    const top = polarToXY(radius, -Math.PI / 2);
    const bottom = polarToXY(radius, Math.PI / 2);
    return `M ${top.x} ${top.y} A ${radius} ${radius} 0 1 1 ${bottom.x} ${bottom.y} A ${radius} ${radius} 0 1 1 ${top.x} ${top.y}`;
  }
  const startAngle = minutesToAngleRad(startMinutes);
  const endAngle = minutesToAngleRad(endMinutes);
  const start = polarToXY(radius, startAngle);
  const end = polarToXY(radius, endAngle);
  const diff = (endMinutes - startMinutes + MINUTES_IN_DAY) % MINUTES_IN_DAY;
  const largeArcFlag = diff > MINUTES_IN_DAY / 2 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}

function pointToMinutes(clientX: number, clientY: number, svgEl: SVGSVGElement): number {
  const rect = svgEl.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * DIAL_SIZE - DIAL_CENTER;
  const y = ((clientY - rect.top) / rect.height) * DIAL_SIZE - DIAL_CENTER;
  let angle = Math.atan2(y, x) + Math.PI / 2;
  if (angle < 0) angle += Math.PI * 2;
  const rawMinutes = (angle / (Math.PI * 2)) * MINUTES_IN_DAY;
  // Snap to 15-minute steps on dial drag
  const snapped = Math.round(rawMinutes / 15) * 15;
  return ((snapped % MINUTES_IN_DAY) + MINUTES_IN_DAY) % MINUTES_IN_DAY;
}

function circularMinuteDistance(a: number, b: number): number {
  const diff = Math.abs(a - b);
  return Math.min(diff, MINUTES_IN_DAY - diff);
}

export function OperatingHoursPicker({
  value,
  onChange,
  id,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  id?: string;
}) {
  const parsed = useMemo(() => parseOperatingHours(value), [value]);
  const [open, setOpen] = useState(false);
  const [activeHandle, setActiveHandle] = useState<'start' | 'end'>('start');
  const [dragging, setDragging] = useState<'start' | 'end' | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const duration = formatDuration(parsed.startMinutes, parsed.endMinutes);
  const startPos = polarToXY(TRACK_RADIUS, minutesToAngleRad(parsed.startMinutes));
  const endPos = polarToXY(TRACK_RADIUS, minutesToAngleRad(parsed.endMinutes));
  const arcPath = describeArc(parsed.startMinutes, parsed.endMinutes, TRACK_RADIUS);

  const startHour = Math.floor(parsed.startMinutes / 60);
  const startMin = parsed.startMinutes % 60;
  const endHour = Math.floor(parsed.endMinutes / 60);
  const endMin = parsed.endMinutes % 60;

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  function updateRange(nextStart: number, nextEnd: number) {
    onChange(formatRangeValue(nextStart, nextEnd));
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!svgRef.current) return;
    e.preventDefault();
    const clickedMinutes = pointToMinutes(e.clientX, e.clientY, svgRef.current);
    const distStart = circularMinuteDistance(clickedMinutes, parsed.startMinutes);
    const distEnd = circularMinuteDistance(clickedMinutes, parsed.endMinutes);
    const target: 'start' | 'end' = distStart <= distEnd ? 'start' : 'end';
    setActiveHandle(target);
    setDragging(target);
    svgRef.current.setPointerCapture(e.pointerId);
    if (target === 'start') {
      updateRange(clickedMinutes, parsed.endMinutes);
    } else {
      updateRange(parsed.startMinutes, clickedMinutes);
    }
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragging || !svgRef.current) return;
    const mins = pointToMinutes(e.clientX, e.clientY, svgRef.current);
    if (dragging === 'start') {
      updateRange(mins, parsed.endMinutes);
    } else {
      updateRange(parsed.startMinutes, mins);
    }
  }

  function handlePointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragging) return;
    if (svgRef.current && svgRef.current.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    setDragging(null);
  }

  const hoursList = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const minutesList = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex h-10 w-full items-center justify-between gap-2 border border-white/15 bg-[#0a0a0a] px-3 text-left text-sm font-mono text-white transition hover:border-white/35 focus:border-[#f59723] focus:outline-none cursor-pointer"
      >
        <span className="flex items-center gap-2 truncate">
          <Clock3 size={15} className="shrink-0 text-[#f59723]" />
          <span className="truncate">
            {formatHHMM(parsed.startMinutes)}–{formatHHMM(parsed.endMinutes)}{' '}
            <span className="text-neutral-400">IST</span>
          </span>
        </span>
        <span className="shrink-0 text-[10px] font-sans font-bold uppercase tracking-wider text-[#f59723]">
          {duration.label}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select operating hours range"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
        >
          <div
            className="w-full max-w-sm border border-white/15 bg-[#111111] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Operating Window · IST
                </p>
                <h4 className="mt-0.5 text-sm font-bold uppercase tracking-wide text-white">
                  Select Time Range
                </h4>
              </div>
              <button
                type="button"
                aria-label="Close clock picker"
                onClick={() => setOpen(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            {/* Start / End readout tabs */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setActiveHandle('start')}
                className={`border px-3 py-2 text-left transition cursor-pointer ${
                  activeHandle === 'start'
                    ? 'border-[#f59723] bg-[#f59723]/10'
                    : 'border-white/15 bg-[#0a0a0a] hover:border-white/30'
                }`}
              >
                <span className="block text-[9px] font-bold uppercase tracking-widest text-neutral-400">
                  Opens (From)
                </span>
                <span className="mt-0.5 block font-mono text-lg font-bold text-white tabular-nums">
                  {formatHHMM(parsed.startMinutes)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveHandle('end')}
                className={`border px-3 py-2 text-left transition cursor-pointer ${
                  activeHandle === 'end'
                    ? 'border-[#f59723] bg-[#f59723]/10'
                    : 'border-white/15 bg-[#0a0a0a] hover:border-white/30'
                }`}
              >
                <span className="block text-[9px] font-bold uppercase tracking-widest text-neutral-400">
                  Closes (To)
                </span>
                <span className="mt-0.5 block font-mono text-lg font-bold text-[#f59723] tabular-nums">
                  {formatHHMM(parsed.endMinutes)}
                </span>
              </button>
            </div>

            {/* Interactive 24-hour range clock dial */}
            <div className="flex flex-col items-center">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
                className="h-[240px] w-[240px] select-none touch-none cursor-pointer"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                aria-label="24-hour operating range clock dial"
              >
                {/* Dial background */}
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r={TRACK_RADIUS + 12}
                  fill="#0a0a0a"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={1}
                />

                {/* Base track ring */}
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r={TRACK_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth={14}
                />

                {/* Active range arc */}
                <path
                  d={arcPath}
                  fill="none"
                  stroke="#f59723"
                  strokeWidth={14}
                  strokeLinecap="round"
                />

                {/* 24-hour tick marks */}
                {Array.from({ length: 24 }, (_, hour) => {
                  const angle = minutesToAngleRad(hour * 60);
                  const isMajor = hour % 3 === 0;
                  const inner = polarToXY(TRACK_RADIUS - (isMajor ? 18 : 13), angle);
                  const outer = polarToXY(TRACK_RADIUS - 10, angle);
                  return (
                    <line
                      key={hour}
                      x1={inner.x}
                      y1={inner.y}
                      x2={outer.x}
                      y2={outer.y}
                      stroke={isMajor ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.2)'}
                      strokeWidth={isMajor ? 1.75 : 1}
                    />
                  );
                })}

                {/* Major hour labels (00, 03, 06, 09, 12, 15, 18, 21) */}
                {[0, 3, 6, 9, 12, 15, 18, 21].map((hour) => {
                  const pos = polarToXY(LABEL_RADIUS, minutesToAngleRad(hour * 60));
                  return (
                    <text
                      key={hour}
                      x={pos.x}
                      y={pos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="rgba(255,255,255,0.65)"
                      fontSize={10}
                      fontFamily="monospace"
                      fontWeight={700}
                    >
                      {pad2(hour)}
                    </text>
                  );
                })}

                {/* Center summary */}
                <text
                  x={DIAL_CENTER}
                  y={DIAL_CENTER - 9}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="rgba(255,255,255,0.45)"
                  fontSize={9}
                  fontWeight={700}
                  letterSpacing={1.4}
                >
                  DURATION
                </text>
                <text
                  x={DIAL_CENTER}
                  y={DIAL_CENTER + 9}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  fontSize={15}
                  fontFamily="monospace"
                  fontWeight={700}
                >
                  {duration.label.replace(' (overnight)', '')}
                </text>
                {duration.overnight && (
                  <text
                    x={DIAL_CENTER}
                    y={DIAL_CENTER + 24}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#f59723"
                    fontSize={9}
                    fontWeight={700}
                    letterSpacing={0.8}
                  >
                    OVERNIGHT
                  </text>
                )}

                {/* Start knob */}
                <circle
                  cx={startPos.x}
                  cy={startPos.y}
                  r={activeHandle === 'start' || dragging === 'start' ? 11 : 9}
                  fill="#0a0a0a"
                  stroke="#ffffff"
                  strokeWidth={3}
                />

                {/* End knob */}
                <circle
                  cx={endPos.x}
                  cy={endPos.y}
                  r={activeHandle === 'end' || dragging === 'end' ? 11 : 9}
                  fill="#f59723"
                  stroke="#0a0a0a"
                  strokeWidth={2.5}
                />
              </svg>
              <p className="text-[10px] text-neutral-500">
                Drag handles on the 24-hour dial (white = start, amber = end)
              </p>
            </div>

            {/* Exact Hour / Minute fine controls */}
            <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
              <div>
                <span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                  Start (HH : MM)
                </span>
                <div className="flex items-center gap-1">
                  <select
                    aria-label="Start hour"
                    value={startHour}
                    onChange={(e) =>
                      updateRange(Number(e.target.value) * 60 + startMin, parsed.endMinutes)
                    }
                    className="h-8 flex-1 border border-white/15 bg-[#0a0a0a] px-1.5 font-mono text-xs text-white focus:border-[#f59723] focus:outline-none"
                  >
                    {hoursList.map((h) => (
                      <option key={h} value={h}>
                        {pad2(h)}
                      </option>
                    ))}
                  </select>
                  <span className="font-mono text-xs text-neutral-400">:</span>
                  <select
                    aria-label="Start minute"
                    value={startMin}
                    onChange={(e) =>
                      updateRange(startHour * 60 + Number(e.target.value), parsed.endMinutes)
                    }
                    className="h-8 flex-1 border border-white/15 bg-[#0a0a0a] px-1.5 font-mono text-xs text-white focus:border-[#f59723] focus:outline-none"
                  >
                    {minutesList.map((m) => (
                      <option key={m} value={m}>
                        {pad2(m)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                  End (HH : MM)
                </span>
                <div className="flex items-center gap-1">
                  <select
                    aria-label="End hour"
                    value={endHour}
                    onChange={(e) =>
                      updateRange(parsed.startMinutes, Number(e.target.value) * 60 + endMin)
                    }
                    className="h-8 flex-1 border border-white/15 bg-[#0a0a0a] px-1.5 font-mono text-xs text-white focus:border-[#f59723] focus:outline-none"
                  >
                    {hoursList.map((h) => (
                      <option key={h} value={h}>
                        {pad2(h)}
                      </option>
                    ))}
                  </select>
                  <span className="font-mono text-xs text-neutral-400">:</span>
                  <select
                    aria-label="End minute"
                    value={endMin}
                    onChange={(e) =>
                      updateRange(parsed.startMinutes, endHour * 60 + Number(e.target.value))
                    }
                    className="h-8 flex-1 border border-white/15 bg-[#0a0a0a] px-1.5 font-mono text-xs text-white focus:border-[#f59723] focus:outline-none"
                  >
                    {minutesList.map((m) => (
                      <option key={m} value={m}>
                        {pad2(m)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Quick presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESETS.map((preset) => {
                const isActive =
                  parsed.startMinutes === preset.start && parsed.endMinutes === preset.end;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateRange(preset.start, preset.end)}
                    className={`border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                      isActive
                        ? 'border-[#f59723] bg-[#f59723] text-black'
                        : 'border-white/15 bg-[#0a0a0a] text-neutral-300 hover:border-white/35 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Done button */}
            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
              <span className="font-mono text-xs text-neutral-300">
                {formatRangeValue(parsed.startMinutes, parsed.endMinutes)}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-9 bg-[#f59723] px-4 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
