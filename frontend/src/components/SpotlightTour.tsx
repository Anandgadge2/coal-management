'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { t, type Locale } from '@/i18n';
import type { TourDef } from '@/domain/v3';
import { Sparkles, X, ChevronLeft, ChevronRight } from 'lucide-react';

interface SpotlightTourProps {
  locale: Locale;
  externalTrigger?: number;
}

const ACTIVE_TOUR_STORAGE_KEY = 'coalflow-tour-active';

// Deduplicate tour fetch across React Strict Mode double-mount & rapid route transitions
let tourFetchPromise: Promise<{ activeTour?: TourDef; progress?: { state?: string } } | null> | null = null;
let tourFetchCachedAt = 0;

function fetchTourOnce() {
  if (tourFetchPromise && Date.now() - tourFetchCachedAt < 30_000) {
    return tourFetchPromise;
  }
  tourFetchCachedAt = Date.now();
  tourFetchPromise = fetch('/api/v1/me/tours?surface=web')
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => {
      tourFetchPromise = null;
      return null;
    });
  return tourFetchPromise;
}

export function SpotlightTour({ locale, externalTrigger = 0 }: SpotlightTourProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [tour, setTour] = useState<TourDef | null>(null);
  const [mode, setMode] = useState<'hidden' | 'welcome' | 'active'>('hidden');
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef(0);

  const saveLocalSession = (active: boolean, idx: number, key?: string) => {
    try {
      if (active && key) {
        sessionStorage.setItem(ACTIVE_TOUR_STORAGE_KEY, JSON.stringify({ key, idx }));
      } else {
        sessionStorage.removeItem(ACTIVE_TOUR_STORAGE_KEY);
      }
    } catch {}
  };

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

  // Load tour state for active membership & resume active cross-route tours seamlessly
  useEffect(() => {
    let active = true;
    fetchTourOnce()
      .then((data) => {
        if (!active || !data?.activeTour) return;
        const loaded = data.activeTour as TourDef;
        setTour(loaded);

        try {
          const raw = sessionStorage.getItem(ACTIVE_TOUR_STORAGE_KEY);
          if (raw) {
            const saved = JSON.parse(raw) as { key?: string; idx?: number };
            if (saved.key === loaded.tourKey && typeof saved.idx === 'number') {
              const clamped = Math.max(0, Math.min(loaded.steps.length - 1, saved.idx));
              setStepIdx(clamped);
              setMode('active');
              return;
            }
          }
        } catch {}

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
      saveLocalSession(true, 0, tour.tourKey);
      const firstRoute = tour.steps[0]?.route;
      if (firstRoute && pathname !== firstRoute) {
        router.push(firstRoute);
      }
      void persist('replay', tour.steps[0]?.step ?? null);
    }
  }, [externalTrigger, tour, persist, pathname, router]);

  // Smoothly track viewport and target element rectangle
  useEffect(() => {
    if (mode !== 'active' || !tour) {
      setRect(null);
      return;
    }
    const step = tour.steps[stepIdx];
    if (!step) return;

    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const el =
        (document.querySelector(step.target) as HTMLElement | null) ??
        (document.querySelector(step.fallback) as HTMLElement | null);
      if (!el) {
        setRect(null);
        return;
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      const r = el.getBoundingClientRect();
      // Only update if element has layout dimensions
      if (r.width > 0 && r.height > 0) {
        setRect(r);
      }
    };

    // Wait briefly after route change so DOM settles before gliding spotlight
    const timer1 = window.setTimeout(measure, 120);
    const timer2 = window.setTimeout(measure, 420);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [mode, tour, stepIdx, pathname]);

  // Escape to skip
  useEffect(() => {
    if (mode === 'hidden') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const currentStep = tour?.steps[stepIdx]?.step ?? null;
        setMode('hidden');
        saveLocalSession(false, 0);
        void persist('skip', currentStep);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, tour, stepIdx, persist]);

  const goToStep = (nextIdx: number) => {
    if (!tour) return;
    const clamped = Math.max(0, Math.min(tour.steps.length - 1, nextIdx));
    const targetStep = tour.steps[clamped]!;
    setStepIdx(clamped);
    saveLocalSession(true, clamped, tour.tourKey);
    if (targetStep.route && pathname !== targetStep.route) {
      router.push(targetStep.route);
    }
    void persist('step', targetStep.step);
  };

  if (!tour || mode === 'hidden') return null;

  if (mode === 'welcome') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('tour.welcomeTitle', locale)}
        className="fixed bottom-5 right-5 z-50 w-[min(370px,calc(100vw-32px))] rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl transition-all duration-200 ease-out"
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
              {t('tour.estimatedTime', locale)} · {tour.steps.length} steps
            </p>
          </div>
          <button
            type="button"
            aria-label={t('tour.skip', locale)}
            onClick={() => {
              setMode('hidden');
              saveLocalSession(false, 0);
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
              saveLocalSession(false, 0);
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
              saveLocalSession(true, 0, tour.tourKey);
              const firstRoute = tour.steps[0]?.route;
              if (firstRoute && pathname !== firstRoute) router.push(firstRoute);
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
  const progressPct = Math.round(((stepIdx + 1) / tour.steps.length) * 100);
  const pad = 8;

  const titleText =
    locale === 'en-IN' && step.title ? step.title : t(step.titleKey, locale) || step.title || '';
  const bodyText =
    locale === 'en-IN' && step.body ? step.body : t(step.bodyKey, locale) || step.body || '';

  // Compute smart anchored popover position on desktop; clean bottom sheet on narrow mobile
  const isMobile = viewport.w < 640;
  const cardW = Math.min(390, viewport.w - 32);
  let popoverStyle: React.CSSProperties;

  if (isMobile || !rect) {
    popoverStyle = {
      bottom: 20,
      left: '50%',
      transform: 'translateX(-50%)',
      width: cardW,
    };
  } else {
    const spaceBelow = viewport.h - (rect.bottom + pad);
    const spaceAbove = rect.top - pad;
    const desiredLeft = Math.max(16, Math.min(viewport.w - cardW - 16, rect.left));
    if (step.placement === 'right' && viewport.w - rect.right > cardW + 40) {
      popoverStyle = {
        top: Math.max(16, Math.min(viewport.h - 240, rect.top)),
        left: rect.right + pad + 14,
        width: cardW,
      };
    } else if (spaceBelow >= 220) {
      popoverStyle = {
        top: Math.min(viewport.h - 220, rect.bottom + pad + 12),
        left: desiredLeft,
        width: cardW,
      };
    } else if (spaceAbove >= 220) {
      popoverStyle = {
        bottom: Math.max(16, viewport.h - rect.top + pad + 12),
        left: desiredLeft,
        width: cardW,
      };
    } else {
      popoverStyle = {
        bottom: 20,
        left: '50%',
        transform: 'translateX(-50%)',
        width: cardW,
      };
    }
  }

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" ref={dialogRef}>
      {/* Soft dimming click-catcher */}
      <div
        className="fixed inset-0 transition-opacity duration-200"
        style={{ backgroundColor: rect ? 'transparent' : 'rgba(25, 27, 45, 0.48)' }}
        onClick={() => {
          setMode('hidden');
          saveLocalSession(false, 0);
          void persist('skip', step.step);
        }}
      />

      {/* Smooth gliding spotlight cutout */}
      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-[14px] ring-2 ring-[var(--accent)]"
          style={{
            top: Math.max(0, rect.top - pad),
            left: Math.max(0, rect.left - pad),
            width: Math.min(viewport.w, rect.width + pad * 2),
            height: Math.min(viewport.h, rect.height + pad * 2),
            boxShadow: '0 0 0 9999px rgba(25, 27, 45, 0.52), 0 0 0 6px rgba(83, 64, 201, 0.25)',
            transition:
              'top 280ms cubic-bezier(0.22, 1, 0.36, 1), left 280ms cubic-bezier(0.22, 1, 0.36, 1), width 280ms cubic-bezier(0.22, 1, 0.36, 1), height 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      )}

      {/* Smooth anchored popover card */}
      <div
        key={`${tour.tourKey}-${stepIdx}`}
        style={{
          ...popoverStyle,
          transition: 'top 240ms cubic-bezier(0.22, 1, 0.36, 1), left 240ms cubic-bezier(0.22, 1, 0.36, 1), bottom 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="fixed z-50 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl"
      >
        <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--canvas)] mb-3">
          <div
            className="h-full rounded-full bg-[var(--accent)]"
            style={{ width: `${progressPct}%`, transition: 'width 260ms ease-out' }}
          />
        </div>
        <div className="flex items-center justify-between text-[12px] font-medium text-[var(--muted)]">
          <span>{t('tour.stepOf', locale, { n: stepIdx + 1, m: tour.steps.length })}</span>
          <button
            type="button"
            onClick={() => {
              setMode('hidden');
              saveLocalSession(false, 0);
              void persist('skip', step.step);
            }}
            className="underline-offset-2 hover:text-[var(--ink)] hover:underline"
          >
            {t('tour.skip', locale)}
          </button>
        </div>
        <h3 className="mt-2 text-[16px] font-semibold text-[var(--ink)]">{titleText}</h3>
        <p className="mt-1 text-[13px] leading-5 text-[var(--muted)]">{bodyText}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <div>
            {!isFirst && (
              <button
                type="button"
                onClick={() => goToStep(stepIdx - 1)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--canvas)]"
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
                saveLocalSession(false, 0);
                void persist('complete', step.step);
              } else {
                goToStep(stepIdx + 1);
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
