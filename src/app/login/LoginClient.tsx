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
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50">
      {/* Left storytelling & trust panel */}
      <section className="lg:col-span-6 xl:col-span-7 flex flex-col justify-between bg-[#0c2530] text-white px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12">
        <div>
          <Link href="/" aria-label="CoalFlow home" className="inline-flex">
            <Brand />
          </Link>
          <div className="mt-8 sm:mt-14 lg:mt-24 max-w-xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#ffbd4a]">
              Coal operations platform
            </p>
            <h1 className="mt-3 text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
              From allocation
              <br />
              to <span className="text-[#ffbd4a]">dispatch.</span>
            </h1>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#d4e4ea] max-w-md">
              Fair FCFS coal allocation, rolling quota ledger, digital gate passes,
              weighbridge settlement, and dynamic role-based access in one workspace.
            </p>
          </div>
        </div>

        <div className="hidden lg:grid grid-cols-1 gap-3 pt-10 max-w-md">
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3">
            <Shield className="text-[#ffbd4a] shrink-0" size={18} />
            <div className="text-xs">
              <strong className="block text-white font-semibold">Dynamic RBAC & permissions</strong>
              <span className="text-[#c5d7de]">
                Create custom roles and toggle module permissions live.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3">
            <Layers className="text-[#ffbd4a] shrink-0" size={18} />
            <div className="text-xs">
              <strong className="block text-white font-semibold">Immutable quota ledger</strong>
              <span className="text-[#c5d7de]">
                Every release, gate hold, lift and expiry reconciled in kg.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3">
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
      <section className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-5 sm:p-8 lg:p-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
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
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {loading ? 'Signing in…' : 'Sign in'}
              <ArrowRight size={16} />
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
