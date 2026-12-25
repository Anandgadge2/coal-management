'use client';

import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export type ThemeMode = 'dark' | 'light';

const STORAGE_KEY = 'coalflow-theme';
const EVENT_NAME = 'coalflow-theme-change';

function readTheme(): ThemeMode {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function applyTheme(mode: ThemeMode) {
  document.documentElement.dataset.theme = mode;
  document.documentElement.style.colorScheme = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {}
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: mode }));
}

export function ThemeToggle({
  variant = 'icon',
  className = '',
}: {
  variant?: 'icon' | 'compact';
  className?: string;
}) {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTheme(readTheme());
    setMounted(true);

    const onChange = (e: Event) => {
      const next = (e as CustomEvent<ThemeMode>).detail;
      if (next === 'dark' || next === 'light') setTheme(next);
      else setTheme(readTheme());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next: ThemeMode = e.newValue === 'light' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        document.documentElement.style.colorScheme = next;
        setTheme(next);
      }
    };
    window.addEventListener(EVENT_NAME, onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVENT_NAME, onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
  const label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      onClick={() => applyTheme(next)}
      aria-label={label}
      title={label}
      className={`theme-toggle inline-flex shrink-0 items-center justify-center gap-1.5 border transition cursor-pointer ${
        variant === 'compact' ? 'h-9 px-3 text-xs font-semibold' : 'h-9 w-9'
      } ${className}`}
    >
      {mounted && theme === 'light' ? (
        <>
          <Moon size={15} className="shrink-0" />
          {variant === 'compact' ? <span>Dark</span> : null}
        </>
      ) : (
        <>
          <Sun size={15} className="shrink-0" />
          {variant === 'compact' ? <span>Light</span> : null}
        </>
      )}
    </button>
  );
}
