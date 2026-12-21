'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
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
  Check,
} from 'lucide-react';
import Link from 'next/link';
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
  accounts,
}: {
  currentUserId: string | null;
  accounts: DemoAccount[];
}) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signIn(
    payload: { userId?: string; email?: string },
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
      const targetRole = data.actor?.membership?.role || roleHint || 'offers';
      router.push(ROLE_HOME[targetRole] || '/');
      router.refresh();
    } catch {
      setError('Network error while signing in.');
    } finally {
      setLoadingId(null);
    }
  }

  const [term, setTerm] = useState('');
  const matches = accounts.filter((a) =>
    [a.name, a.orgName, a.label, a.email]
      .join(' ')
      .toLowerCase()
      .includes(term.toLowerCase().trim()),
  );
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
      <section className="story">
        <Link href="/" aria-label="CoalFlow home">
          <Brand />
        </Link>
        <div>
          <p className="eyebrow">Coal operations platform</p>
          <h1>
            From allocation
            <br />
            to <em>dispatch.</em>
          </h1>
          <p>
            Manage supply, coordinate vehicle movements and verify every lift in
            one workspace.
          </p>
        </div>
      </section>
      <section className="signin">
        <div>
          <div className="pilotTag">Pilot workspace</div>
          <h2>{currentUserId ? 'Switch account' : 'Welcome back'}</h2>
          <p>Continue with your registered work email.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void signIn({ email: email.trim() });
            }}
          >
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
            <button className="primary" disabled={!!loadingId}>
              {loadingId === 'email' ? 'Signing in…' : 'Continue'}
              <ArrowRight size={18} />
            </button>
          </form>
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
          <div className="roleHead">
            <h3>Pilot accounts</h3>
            <label className="field">
              <Search size={16} />
              <input
                type="search"
                aria-label="Find a role or person"
                placeholder="Find account"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </label>
          </div>
          <div className="roles">
            {matches.map((a) => {
              const Icon = icons[a.role] || Boxes;
              return (
                <button
                  key={a.id}
                  disabled={!!loadingId}
                  title={a.orgName}
                  onClick={() => void signIn({ userId: a.id }, a.role)}
                >
                  <span className="tile">
                    <Icon size={20} />
                  </span>
                  <span>
                    <strong>{a.label}</strong>
                    <small>
                      {loadingId === a.id ? 'Opening workspace…' : a.name}
                    </small>
                  </span>
                  {a.id === currentUserId ? (
                    <Check size={16} />
                  ) : (
                    <ArrowRight size={16} />
                  )}
                </button>
              );
            })}
          </div>
          {!matches.length && (
            <button onClick={() => setTerm('')} className="underline">
              No matches. Clear search
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
