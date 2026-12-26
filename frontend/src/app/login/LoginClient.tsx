'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, MotionConfig } from 'framer-motion';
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

const EASE = [0.22, 1, 0.36, 1] as const;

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
      const target = ROLE_HOME[match.role] || '/supply';
      router.prefetch(target);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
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
        setLoading(false);
        return;
      }
      const homePath = data.actor?.membership?.homePath;
      const targetRole = data.actor?.membership?.role || 'supplier_officer';
      const destination = homePath || ROLE_HOME[targetRole] || '/supply';
      // Hard navigation ensures the newly set HttpOnly session cookie is sent cleanly on SSR
      window.location.assign(destination);
    } catch {
      setError('Network error while signing in.');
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
    <MotionConfig reducedMotion="user">
      <main className="obsidian-app min-h-screen grid grid-cols-1 lg:grid-cols-12 obsidian-texture text-neutral-100 overflow-hidden">
        {/* Left storytelling & trust panel with Motion Ken Burns hero */}
        <section className="keep-dark-panel relative overflow-hidden lg:col-span-6 xl:col-span-7 flex flex-col justify-between bg-[#050505] text-white px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 min-h-[290px] lg:min-h-screen border-r border-white/10">
          <motion.img
            src="/haul.webp"
            alt=""
            aria-hidden="true"
            initial={{ scale: 1.08, opacity: 0.4 }}
            animate={{ scale: [1.03, 1.09, 1.03], opacity: 0.58 }}
            transition={{
              scale: { duration: 22, repeat: Infinity, ease: 'easeInOut' },
              opacity: { duration: 0.9, ease: EASE },
            }}
            className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07151c] via-[#0a1d26]/65 to-[#07151c]/85"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07151c]/90 via-[#0a1d26]/45 to-transparent"
          />
          <motion.div
            aria-hidden="true"
            animate={{ x: [0, 18, 0], y: [0, -14, 0] }}
            transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -top-28 -left-28 h-80 w-80 rounded-full bg-[var(--accent)]/30 blur-3xl"
          />

          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="relative z-10"
          >
            <Link href="/" aria-label="CoalFlow home" className="inline-flex">
              <Brand />
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
            className="relative z-10 my-10 lg:my-auto max-w-xl"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#ffbd4a]">
              Coal operations platform
            </p>
            <h1 className="mt-3 text-3xl sm:text-5xl xl:text-[56px] font-bold tracking-tight leading-[1.06]">
              From allocation
              <br />
              to <span className="text-[#ffbd4a]">dispatch.</span>
            </h1>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#e2eef3] max-w-md">
              Fair FCFS coal allocation, rolling quota ledger, digital gate passes,
              weighbridge settlement, and dynamic role-based access in one workspace.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2, ease: EASE }}
            className="relative z-10 hidden lg:grid grid-cols-3 gap-3 pt-6"
          >
            {[
              {
                icon: Shield,
                title: 'Dynamic RBAC',
                desc: 'Role-scoped access & live permissions.',
              },
              {
                icon: Layers,
                title: 'Immutable ledger',
                desc: 'Holds, lifts & expiries reconciled in kg.',
              },
              {
                icon: Clock3,
                title: 'IST Precision',
                desc: 'Talcher siding synced in Asia/Kolkata.',
              },
            ].map(({ icon: Icon, title, desc }) => (
              <motion.div
                key={title}
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="rounded-xl border border-white/15 bg-black/35 p-3.5 backdrop-blur-md transition-colors hover:border-[#ffbd4a]/45"
              >
                <Icon className="text-[#ffbd4a] mb-2" size={17} />
                <strong className="block text-xs font-semibold text-white">{title}</strong>
                <span className="mt-0.5 block text-[11px] leading-snug text-[#cadbe2]">
                  {desc}
                </span>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* Right centered clean sign-in card with Motion entrance */}
        <section className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-5 sm:p-8 lg:p-10 bg-slate-50">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1, ease: EASE }}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
                Pilot workspace
              </span>
              <Link
                href="/"
                className="text-xs font-semibold text-slate-500 transition hover:text-[var(--accent)]"
              >
                ← Back to home
              </Link>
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
                <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 transition focus-within:border-[var(--accent)] focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--accent)]/15">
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
                <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/15">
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
                <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/15">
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
                <motion.p
                  role="alert"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  {error}
                </motion.p>
              )}

              <motion.button
                type="submit"
                disabled={loading}
                whileTap={{ scale: 0.985 }}
                whileHover={{ scale: loading ? 1 : 1.005 }}
                transition={{ duration: 0.14 }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-75"
              >
                {loading && <Loader2 size={16} className="animate-spin" />}
                {loading ? 'Signing in…' : 'Sign in'}
                {!loading && <ArrowRight size={16} />}
              </motion.button>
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
          </motion.div>
        </section>
      </main>
    </MotionConfig>
  );
}
