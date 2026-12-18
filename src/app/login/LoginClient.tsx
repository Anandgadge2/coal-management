'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';

interface DemoAccount {
  id: string;
  name: string;
  email: string;
  role: string;
  orgName: string;
  label: string;
}

const ROLE_HOME: Record<string, string> = {
  supplier_officer: '/supply',
  buyer: '/offers',
  dispatcher: '/fleet',
  driver: '/driver',
  gate_officer: '/gate',
  weigh_operator: '/weights',
  supervisor: '/queue',
  case_worker: '/cases',
  administrator: '/settings',
};

export function LoginClient({
  currentUserId,
  accounts,
}: {
  currentUserId: string | null;
  accounts: DemoAccount[];
}) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signIn(payload: { userId?: string; email?: string }, roleHint?: string) {
    setError(null);
    setLoadingId(payload.userId || 'email');
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Sign-in failed.');
        return;
      }
      const targetRole = data.actor?.membership?.role || roleHint || 'offers';
      router.push(ROLE_HOME[targetRole] || '/');
      router.refresh();
    } catch {
      setError('Network error while signing in.');
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--canvas)] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 hero-ink-panel rounded-[var(--radius)] p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--accent)] text-white text-xs font-bold">
                CF
              </span>
              <span className="text-base font-semibold tracking-tight text-white">CoalFlow</span>
            </div>
            <h1 className="mt-6 text-[28px] leading-[34px] font-semibold tracking-tight text-white">
              Coal allocation, dispatch &amp; gate operations
            </h1>
            <p className="mt-3 text-sm text-[#C7CADB]">
              Server-enforced quota buckets, first-come request queues, vehicle pass verification, weighbridge settlement, and private driver incident routing.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 space-y-2 text-xs text-[#C7CADB]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#A59BFF] shrink-0" />
              <span>Site timezone: Asia/Kolkata (IST)</span>
            </div>
            <p>All mutations use signed session cookies, server-derived balances, and PostgreSQL transactions.</p>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-[var(--ink)]">Sign in to workspace</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Enter a registered work email or select a seeded pilot role below.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void signIn({ email });
            }}
            className="mt-4 flex flex-col sm:flex-row gap-2.5"
          >
            <label htmlFor="login-email" className="sr-only">
              Work email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. vedanta@coalflow.demo"
              className="flex-1 min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
            />
            <button
              type="submit"
              disabled={loadingId !== null}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {error ? (
            <p role="alert" className="mt-3 rounded-[var(--radius-control)] bg-[var(--blocked-bg)] px-3 py-2 text-xs font-medium text-[var(--blocked-fg)]">
              {error}
            </p>
          ) : null}

          <div className="mt-6">
            <h3 className="text-xs font-semibold text-[var(--muted)] mb-3">
              Pilot role accounts (Talcher Lingaraj Siding)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {accounts.map((acc) => {
                const isCurrent = acc.id === currentUserId;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={loadingId !== null}
                    onClick={() => void signIn({ userId: acc.id }, acc.role)}
                    className={`min-h-[56px] text-left rounded-[12px] border p-3 transition-opacity hover:bg-[var(--canvas)] disabled:opacity-50 ${
                      isCurrent
                        ? 'border-[var(--accent)] bg-[var(--tint)]'
                        : 'border-[var(--line-soft)] bg-[var(--surface)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[var(--ink)] truncate">
                        {acc.label}
                      </span>
                      {isCurrent ? <StatusBadge label="Active" tone="accent" /> : null}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--muted)] truncate">
                      {acc.name} · {acc.orgName}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
