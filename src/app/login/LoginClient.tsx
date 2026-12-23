'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Search,
  Boxes,
  ShoppingBag,
  Truck,
  QrCode,
  Scale,
  ShieldCheck,
  ClipboardList,
  HardHat,
  Settings,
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

const ROLE_CATEGORY: Record<string, string> = {
  supplier_officer: 'Operations',
  supervisor: 'Operations',
  buyer: 'Commercial',
  dispatcher: 'Field & Gate',
  driver: 'Field & Gate',
  gate_officer: 'Field & Gate',
  weigh_operator: 'Field & Gate',
  case_worker: 'Admin',
  administrator: 'Admin',
};

const CATEGORIES = ['All', 'Operations', 'Commercial', 'Field & Gate', 'Admin'] as const;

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
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    () => accounts.find((a) => a.email === 'supplier@coalflow.demo')?.id ?? accounts[0]?.id ?? '',
  );
  const [email, setEmail] = useState(
    () => accounts.find((a) => a.email === 'supplier@coalflow.demo')?.email ?? accounts[0]?.email ?? 'supplier@coalflow.demo',
  );
  const [password, setPassword] = useState(demoPassword);
  const [showPassword, setShowPassword] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');

  function handleRoleSelect(accountId: string) {
    setSelectedAccountId(accountId);
    const match = accounts.find((a) => a.id === accountId);
    if (match) {
      setEmail(match.email);
      setPassword(demoPassword);
      setError(null);
    }
  }

  async function signIn(
    payload: { userId?: string; email?: string; password?: string },
    roleHint?: string,
  ) {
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
      const homePath = data.actor?.membership?.homePath;
      const targetRole = data.actor?.membership?.role || roleHint || 'supplier_officer';
      router.push(homePath || ROLE_HOME[targetRole] || '/profile');
      router.refresh();
    } catch {
      setError('Network error while signing in.');
    } finally {
      setLoadingId(null);
    }
  }

  function copyText(text: string, key: string) {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  const matches = accounts.filter((a) => {
    const cat = ROLE_CATEGORY[a.role] || 'Admin';
    const catOk = category === 'All' || cat === category;
    const termOk = [a.name, a.orgName, a.label, a.email, a.role]
      .join(' ')
      .toLowerCase()
      .includes(term.toLowerCase().trim());
    return catOk && termOk;
  });

  const icons: Record<string, typeof Boxes> = {
    supplier_officer: Boxes,
    buyer: ShoppingBag,
    dispatcher: Truck,
    driver: QrCode,
    gate_officer: ShieldCheck,
    weigh_operator: Scale,
    supervisor: HardHat,
    case_worker: ClipboardList,
    administrator: Settings,
  };

  return (
    <main className="entry">
      {/* Left storytelling & trust panel */}
      <section className="story flex flex-col justify-between">
        <div>
          <Link href="/" aria-label="CoalFlow home">
            <Brand />
          </Link>
          <div style={{ marginTop: 'clamp(40px, 8vh, 100px)' }}>
            <p className="eyebrow">Coal operations platform</p>
            <h1>
              From allocation
              <br />
              to <em>dispatch.</em>
            </h1>
            <p>
              Fair FIFO coal allocation, rolling quota ledger, digital gate passes,
              weighbridge settlement, and dynamic role-based access in one workspace.
            </p>
          </div>
        </div>

        <div className="hidden lg:grid grid-cols-1 gap-3 pt-10 max-w-md">
          <div className="flex items-center gap-3 rounded-[12px] border border-white/15 bg-white/5 px-4 py-3 backdrop-blur-sm">
            <Shield className="text-[var(--gold)] shrink-0" size={18} />
            <div className="text-xs">
              <strong className="block text-white font-semibold">Dynamic RBAC & permissions</strong>
              <span className="text-[#c5d7de]">
                Create custom roles and toggle module permissions live.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-[12px] border border-white/15 bg-white/5 px-4 py-3 backdrop-blur-sm">
            <Layers className="text-[var(--gold)] shrink-0" size={18} />
            <div className="text-xs">
              <strong className="block text-white font-semibold">Immutable quota ledger</strong>
              <span className="text-[#c5d7de]">
                Every release, gate hold, lift and expiry reconciled in kg.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-[12px] border border-white/15 bg-white/5 px-4 py-3 backdrop-blur-sm">
            <Clock3 className="text-[var(--gold)] shrink-0" size={18} />
            <div className="text-xs">
              <strong className="block text-white font-semibold">Talcher Lingaraj Siding · IST</strong>
              <span className="text-[#c5d7de]">
                All lifting windows and weigh slips recorded in Asia/Kolkata time.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Right sign-in & demo credentials panel */}
      <section className="signin">
        <div>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="pilotTag">Pilot workspace</div>
            <Link
              href="/"
              className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
            >
              ← Back to home
            </Link>
          </div>

          <h2>{currentUserId ? 'Switch account' : 'Sign in to CoalFlow'}</h2>
          <p>Select a role to auto-fill credentials, or enter your work email below.</p>

          <form
            className="flex flex-col gap-3 mt-5"
            style={{ display: 'flex', flexDirection: 'column' }}
            onSubmit={(e) => {
              e.preventDefault();
              void signIn({ email: email.trim(), password });
            }}
          >
            <label className="field" htmlFor="role-select">
              <Shield size={18} />
              <select
                id="role-select"
                aria-label="Select role to auto-fill credentials"
                value={selectedAccountId}
                onChange={(e) => handleRoleSelect(e.target.value)}
                className="w-full min-h-[44px] bg-transparent text-[var(--ink)] font-medium outline-none cursor-pointer"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} — {a.name} ({a.orgName})
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <Mail size={18} />
              <input
                required
                type="email"
                aria-label="Work email"
                placeholder="Work email address"
                value={email}
                autoComplete="email"
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <label className="field flex-1">
                <Lock size={18} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  aria-label="Password"
                  placeholder="Password"
                  value={password}
                  autoComplete="current-password"
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-[var(--muted)] hover:text-[var(--ink)] p-1"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </label>

              <button className="primary sm:px-7" disabled={!!loadingId}>
                {loadingId === 'email' ? 'Signing in…' : 'Sign in'}
                <ArrowRight size={17} />
              </button>
            </div>
          </form>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-[10px] border border-[#f8cecc] bg-[var(--blocked-bg)] px-3.5 py-2.5 text-sm text-[var(--blocked-fg)]"
            >
              {error}
            </p>
          )}

          {/* Shared Demo Credentials Banner */}
          <div className="mt-5 rounded-[12px] border border-[#bfe2dc] bg-[var(--tint)]/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[var(--ink)]">
              <KeyRound size={16} className="text-[var(--accent)] shrink-0" />
              <span>
                Demo password for all accounts:{' '}
                <code className="rounded bg-white px-2 py-0.5 font-mono font-semibold text-[var(--accent-hover)] border border-[var(--line)]">
                  {demoPassword}
                </code>
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyText(demoPassword, 'pw')}
              className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--line)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--canvas)]"
            >
              {copiedKey === 'pw' ? <Check size={13} className="text-emerald-700" /> : <Copy size={13} />}
              {copiedKey === 'pw' ? 'Copied' : 'Copy'}
            </button>
          </div>

          {/* Demo Accounts Header & Search */}
          <div className="roleHead flex-wrap gap-3">
            <h3>Demo credentials ({matches.length})</h3>
            <label className="field">
              <Search size={16} />
              <input
                type="search"
                aria-label="Find a role or person"
                placeholder="Search role or email"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </label>
          </div>

          {/* Category filter pills */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-semibold border transition ${
                  category === cat
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                    : 'bg-white text-[var(--muted)] border-[var(--line)] hover:border-[var(--accent)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="roles">
            {matches.map((a) => {
              const Icon = icons[a.role] || ShieldCheck;
              const isCurrent = a.id === currentUserId;
              return (
                <div
                  key={a.id}
                  className={`rounded-[14px] border p-3.5 transition bg-white shadow-[var(--shadow)] flex flex-col justify-between gap-2.5 ${
                    isCurrent
                      ? 'border-[var(--accent)] bg-[var(--tint)]/25'
                      : 'border-[var(--line)] hover:border-[#82b5b1]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="tile">
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <strong className="text-sm font-semibold text-[var(--ink)] truncate">
                          {a.label}
                        </strong>
                        {isCurrent && (
                          <span className="text-[10px] font-bold uppercase text-[var(--accent)]">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--muted)] truncate">{a.name}</p>
                      <p className="text-[11px] font-mono text-[var(--muted)] truncate mt-0.5">
                        {a.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--line-soft)]">
                    <button
                      type="button"
                      disabled={!!loadingId}
                      onClick={() => void signIn({ userId: a.id }, a.role)}
                      className="flex-1 min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-[var(--canvas)] hover:bg-[var(--accent)] hover:text-white text-xs font-semibold text-[var(--ink)] transition"
                    >
                      {loadingId === a.id ? 'Opening…' : 'Sign in'}
                      <ArrowRight size={13} />
                    </button>
                    <button
                      type="button"
                      title="Copy email to login form"
                      onClick={() => {
                        setSelectedAccountId(a.id);
                        setEmail(a.email);
                        setPassword(demoPassword);
                        copyText(a.email, a.id);
                      }}
                      className="min-h-[34px] px-2.5 inline-flex items-center justify-center rounded-[8px] border border-[var(--line)] bg-white hover:bg-[var(--canvas)] text-[var(--muted)]"
                    >
                      {copiedKey === a.id ? (
                        <Check size={13} className="text-emerald-700" />
                      ) : (
                        <Copy size={13} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {!matches.length && (
            <button
              type="button"
              onClick={() => {
                setTerm('');
                setCategory('All');
              }}
              className="mt-3 text-sm underline text-[var(--accent)]"
            >
              No matches. Clear search and filters
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
