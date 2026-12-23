'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { t, type Locale } from '@/i18n';
import type { TourDef } from '@/domain/v3';
import { Sparkles, X, ChevronLeft, ChevronRight } from 'lucide-react';

interface SpotlightTourProps {
  locale: Locale;
  externalTrigger?: number;
}

export function SpotlightTour({ locale, externalTrigger = 0 }: SpotlightTourProps) {
  const [tour, setTour] = useState<TourDef | null>(null);
  const [mode, setMode] = useState<'hidden' | 'welcome' | 'active'>('hidden');
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef(0);

  const persist = useCallback(
    async (action: 'start' | 'step' | 'complete' | 'skip' | 'replay', stepKey: string | null) => {
      if (!tour) return;
      try {
        await fetch(`/api/v1/me/tours/${encodeURIComponent(tour.tourKey)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            surface: 'web',
            version: tour.version,
            stepKey,
            action,
          }),
        });
      } catch {
        // Offline or transient error: never interrupt user workflow
      }
    },
    [tour],
  );

  // Load initial tour state for active membership
  useEffect(() => {
    let active = true;
    fetch('/api/v1/me/tours?surface=web')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.activeTour) return;
        setTour(data.activeTour as TourDef);
        const state = data.progress?.state;
        if (state === 'unseen') {
          setMode('welcome');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Support explicit replay from Help button
  useEffect(() => {
    if (externalTrigger > lastTriggerRef.current && tour) {
      lastTriggerRef.current = externalTrigger;
      setStepIdx(0);
      setMode('active');
      void persist('replay', tour.steps[0]?.step ?? null);
    }
  }, [externalTrigger, tour, persist]);

  // Recalculate cutout rectangle for active step
  useEffect(() => {
    if (mode !== 'active' || !tour) {
      setRect(null);
      return;
    }
    const step = tour.steps[stepIdx];
    if (!step) return;

    const findTarget = () => {
      const el =
        (document.querySelector(step.target) as HTMLElement | null) ??
        (document.querySelector(step.fallback) as HTMLElement | null);
      if (!el) {
        setRect(null);
        return;
      }
      el.scrollIntoView({ behavior: 'auto', block: 'nearest' });
      setRect(el.getBoundingClientRect());
    };

    findTarget();
    window.addEventListener('resize', findTarget);
    window.addEventListener('scroll', findTarget, true);
    return () => {
      window.removeEventListener('resize', findTarget);
      window.removeEventListener('scroll', findTarget, true);
    };
  }, [mode, tour, stepIdx]);

  // Escape to skip
  useEffect(() => {
    if (mode === 'hidden') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const currentStep = tour?.steps[stepIdx]?.step ?? null;
        setMode('hidden');
        void persist('skip', currentStep);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, tour, stepIdx, persist]);

  if (!tour || mode === 'hidden') return null;

  if (mode === 'welcome') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('tour.welcomeTitle', locale)}
        className="fixed bottom-5 right-5 z-50 w-[min(360px,calc(100vw-32px))] rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span className="inline-grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--tint)] text-[var(--accent)]">
            <Sparkles size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">
              {t('tour.welcomeTitle', locale)}
            </h2>
            <p className="mt-1 text-[13px] leading-5 text-[var(--muted)]">
              {t('tour.welcomeBody', locale)}
            </p>
            <p className="mt-1.5 text-[12px] font-medium text-[var(--muted)]">
              {t('tour.estimatedTime', locale)}
            </p>
          </div>
          <button
            type="button"
            aria-label={t('tour.skip', locale)}
            onClick={() => {
              setMode('hidden');
              void persist('skip', null);
            }}
            className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--canvas)] hover:text-[var(--ink)]"
          >
            <X size={16} />
          </button>
        </div>
        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('hidden');
              void persist('skip', null);
            }}
            className="min-h-[40px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)]"
          >
            {t('tour.skip', locale)}
          </button>
          <button
            type="button"
            onClick={() => {
              setStepIdx(0);
              setMode('active');
              void persist('start', tour.steps[0]?.step ?? null);
            }}
            className="min-h-[40px] rounded-[10px] bg-[var(--accent)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            {t('tour.start', locale)}
          </button>
        </div>
      </div>
    );
  }

  const step = tour.steps[stepIdx]!;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === tour.steps.length - 1;
  const pad = 8;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" ref={dialogRef}>
      <div
        className="fixed inset-0 bg-[#191b2d]/45"
        onClick={() => {
          setMode('hidden');
          void persist('skip', step.step);
        }}
      />
      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-[12px] ring-2 ring-[var(--accent)]"
          style={{
            top: Math.max(0, rect.top - pad),
            left: Math.max(0, rect.left - pad),
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: '0 0 0 9999px rgba(25, 27, 45, 0.42)',
          }}
        />
      )}
      <div
        className="fixed bottom-6 left-1/2 z-50 w-[min(390px,calc(100vw-32px))] -translate-x-1/2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between text-[12px] font-medium text-[var(--muted)]">
          <span>{t('tour.stepOf', locale, { n: stepIdx + 1, m: tour.steps.length })}</span>
          <button
            type="button"
            onClick={() => {
              setMode('hidden');
              void persist('skip', step.step);
            }}
            className="underline-offset-2 hover:text-[var(--ink)] hover:underline"
          >
            {t('tour.skip', locale)}
          </button>
        </div>
        <h3 className="mt-2 text-[16px] font-semibold text-[var(--ink)]">
          {t(step.titleKey, locale)}
        </h3>
        <p className="mt-1 text-[13px] leading-5 text-[var(--muted)]">
          {t(step.bodyKey, locale)}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <div>
            {!isFirst && (
              <button
                type="button"
                onClick={() => {
                  const prev = stepIdx - 1;
                  setStepIdx(prev);
                  void persist('step', tour.steps[prev]?.step ?? null);
                }}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)]"
              >
                <ChevronLeft size={15} />
                {t('tour.back', locale)}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (isLast) {
                setMode('hidden');
                void persist('complete', step.step);
              } else {
                const next = stepIdx + 1;
                setStepIdx(next);
                void persist('step', tour.steps[next]?.step ?? null);
              }
            }}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-[10px] bg-[var(--accent)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            {isLast ? t('tour.finish', locale) : t('tour.next', locale)}
            {!isLast && <ChevronRight size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
}
