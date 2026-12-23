'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Check,
  Copy,
  KeyRound,
  Clock3,
  Layers,
  Shield,
  Loader2,
} from 'lucide-react';
import { Brand } from '@/components/Brand';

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
  demoPassword,
  accounts,
}: {
  currentUserId: string | null;
  demoPassword: string;
  accounts: DemoAccount[];
}) {
  const router = useRouter();
  const defaultAccount =
    accounts.find((a) => a.email === 'supplier@coalflow.demo') ?? accounts[0];

  const [selectedAccountId, setSelectedAccountId] = useState<string>(defaultAccount?.id ?? '');
  const [email, setEmail] = useState(defaultAccount?.email ?? 'supplier@coalflow.demo');
  const [password, setPassword] = useState(demoPassword);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPw, setCopiedPw] = useState(false);

  function handleRoleSelect(accountId: string) {
    setSelectedAccountId(accountId);
    const match = accounts.find((a) => a.id === accountId);
    if (match) {
      setEmail(match.email);
      setPassword(demoPassword);
      setError(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Sign-in failed.');
        return;
      }
      const homePath = data.actor?.membership?.homePath;
      const targetRole = data.actor?.membership?.role || 'supplier_officer';
      router.push(homePath || ROLE_HOME[targetRole] || '/supply');
      router.refresh();
    } catch {
      setError('Network error while signing in.');
    } finally {
      setLoading(false);
    }
  }

  function copyPassword() {
    void navigator.clipboard?.writeText(demoPassword);
    setCopiedPw(true);
    setTimeout(() => setCopiedPw(false), 1500);
  }

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 overflow-hidden">
      {/* Left storytelling & trust panel with visible mine artwork and subtle animations */}
      <section className="relative overflow-hidden lg:col-span-6 xl:col-span-7 flex flex-col justify-between bg-[#0a202a] text-white px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 min-h-[300px] lg:min-h-screen">
        {/* Visible mine illustration background */}
        <img
          src="/mine.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute right-0 bottom-0 w-[92%] max-w-[780px] h-auto opacity-85 lg:opacity-90 object-contain object-right-bottom animate-float-slow"
        />
        {/* Crisp vignette gradient so text always keeps high contrast while keeping the artwork clear */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0a202a] via-[#0a202a]/70 to-[#0a202a]/20 lg:bg-gradient-to-r lg:from-[#0a202a] lg:via-[#0a202a]/78 lg:to-transparent"
        />
        {/* Soft ambient brand glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[var(--accent)]/25 blur-3xl animate-float-slow"
        />

        <div className="relative z-10">
          <Link href="/" aria-label="CoalFlow home" className="inline-flex animate-fade-up">
            <Brand />
          </Link>
          <div className="mt-8 sm:mt-14 lg:mt-20 max-w-xl animate-fade-up-delay-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#ffbd4a]">
              Coal operations platform
            </p>
            <h1 className="mt-3 text-3xl sm:text-5xl xl:text-[54px] font-bold tracking-tight leading-[1.06]">
              From allocation
              <br />
              to <span className="text-[#ffbd4a]">dispatch.</span>
            </h1>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#d9e8ee] max-w-md">
              Fair FCFS coal allocation, rolling quota ledger, digital gate passes,
              weighbridge settlement, and dynamic role-based access in one workspace.
            </p>
          </div>
        </div>

        <div className="relative z-10 hidden lg:grid grid-cols-1 gap-2.5 pt-10 max-w-md animate-fade-up-delay-2">
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#0a202a]/65 px-4 py-3 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-[#ffbd4a]/40 hover:bg-[#0a202a]/80">
            <Shield className="text-[#ffbd4a] shrink-0" size={18} />
            <div className="text-xs">
              <strong className="block text-white font-semibold">Dynamic RBAC & permissions</strong>
              <span className="text-[#c5d7de]">
                Create custom roles and toggle module permissions live.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#0a202a]/65 px-4 py-3 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-[#ffbd4a]/40 hover:bg-[#0a202a]/80">
            <Layers className="text-[#ffbd4a] shrink-0" size={18} />
            <div className="text-xs">
              <strong className="block text-white font-semibold">Immutable quota ledger</strong>
              <span className="text-[#c5d7de]">
                Every release, gate hold, lift and expiry reconciled in kg.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#0a202a]/65 px-4 py-3 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-[#ffbd4a]/40 hover:bg-[#0a202a]/80">
            <Clock3 className="text-[#ffbd4a] shrink-0" size={18} />
            <div className="text-xs">
              <strong className="block text-white font-semibold">Talcher Lingaraj Siding · IST</strong>
              <span className="text-[#c5d7de]">
                All lifting windows and weigh slips recorded in Asia/Kolkata time.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Right centered clean sign-in card */}
      <section className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-5 sm:p-8 lg:p-10 bg-slate-50">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm animate-fade-up-delay-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
              Pilot workspace
            </span>
            {currentUserId && (
              <span className="rounded-full bg-[var(--tint)] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-hover)]">
                Signed in
              </span>
            )}
          </div>

          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
            {currentUserId ? 'Switch role' : 'Sign in to CoalFlow'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pick a role to auto-fill credentials, then click Sign in.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="role-select" className="block text-xs font-semibold text-slate-700">
                Select role
              </label>
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:border-[var(--accent)] focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--accent)]/15">
                <Shield size={16} className="shrink-0 text-slate-500" />
                <select
                  id="role-select"
                  value={selectedAccountId}
                  onChange={(e) => handleRoleSelect(e.target.value)}
                  className="h-11 w-full bg-transparent text-sm font-medium text-slate-900 outline-none cursor-pointer"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label} — {a.name}
                    </option>
                  ))}
                </select>
              </div>
              {selectedAccount && (
                <p className="text-[11px] text-slate-500 truncate">
                  {selectedAccount.orgName}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
                Work email
              </label>
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/15">
                <Mail size={16} className="shrink-0 text-slate-400" />
                <input
                  id="login-email"
                  required
                  type="email"
                  placeholder="Work email address"
                  value={email}
                  autoComplete="email"
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full bg-transparent text-sm text-slate-900 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/15">
                <Lock size={16} className="shrink-0 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  autoComplete="current-password"
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full bg-transparent text-sm font-mono text-slate-900 outline-none"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? 'Signing in…' : 'Sign in'}
              {!loading && <ArrowRight size={16} />}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <KeyRound size={14} className="shrink-0 text-[var(--accent)]" />
              <span className="truncate">
                Demo password:{' '}
                <code className="font-mono font-semibold text-slate-900">{demoPassword}</code>
              </span>
            </span>
            <button
              type="button"
              onClick={copyPassword}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              {copiedPw ? <Check size={12} className="text-emerald-700" /> : <Copy size={12} />}
              {copiedPw ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
