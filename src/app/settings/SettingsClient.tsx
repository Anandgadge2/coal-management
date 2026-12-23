'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, ArrowRight, Users, KeyRound, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';

interface MembershipRow {
  id: string;
  displayName: string;
  email: string;
  orgName: string;
  role: string;
  roleName: string;
  active: boolean;
}

interface RoleOption {
  key: string;
  name: string;
  isSystem: boolean;
}

const OPEN_DECISIONS = [
  {
    owner: 'Supplier',
    topic: 'Rolling 3-day vs fixed 3-day blocks (Day 4 & 5)',
    assumption: 'rolling_3d_v1 selectable per listing; never switched retroactively',
  },
  {
    owner: 'Commercial lead',
    topic: 'Shortfall handling (15,000 t requested vs 10,000 t left)',
    assumption: 'Hold head pending for documented decision; no silent partial grant',
  },
  {
    owner: 'Weighing lead',
    topic: 'Excess net weight & overnight open visits',
    assumption: 'Reject excess above hold as exception; freeze allocation on open midnight visit',
  },
  {
    owner: 'District liaison',
    topic: 'RTO & agency external routing',
    assumption: 'Manual triage & internal queues only (EXTERNAL_DELIVERY=false)',
  },
];

export function SettingsClient({
  isAdmin,
  roles,
  initialMemberships,
}: {
  isAdmin: boolean;
  roles: RoleOption[];
  initialMemberships: MembershipRow[];
}) {
  const [memberships, setMemberships] = useState(initialMemberships);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function toggleMembership(m: MembershipRow) {
    setSavingId(m.id);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/settings/memberships', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ membershipId: m.id, active: !m.active }),
      });
      if (res.ok) {
        setMemberships((prev) =>
          prev.map((row) => (row.id === m.id ? { ...row, active: !m.active } : row)),
        );
        setNotice(`${m.displayName}'s access ${!m.active ? 'restored' : 'revoked'}.`);
      }
    } finally {
      setSavingId(null);
    }
  }

  async function assignRole(m: MembershipRow, roleKey: string) {
    setSavingId(m.id);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/memberships/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ membershipId: m.id, role: roleKey }),
      });
      if (res.ok) {
        const data = await res.json();
        setMemberships((prev) =>
          prev.map((row) =>
            row.id === m.id ? { ...row, role: roleKey, roleName: data.roleName } : row,
          ),
        );
        setNotice(`Updated ${m.displayName} to role "${data.roleName}".`);
      }
    } finally {
      setSavingId(null);
    }
  }

  const activeCount = memberships.filter((m) => m.active).length;

  return (
    <div className="space-y-6">
      {/* Quick summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 flex items-center gap-4 shadow-[var(--shadow)]">
          <span className="tile">
            <Users size={20} />
          </span>
          <div>
            <p className="text-xs text-[var(--muted)]">Active memberships</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
              {activeCount} / {memberships.length}
            </p>
          </div>
        </div>
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 flex items-center gap-4 shadow-[var(--shadow)]">
          <span className="tile" style={{ background: '#e9f2ff', color: '#2862ad' }}>
            <KeyRound size={20} />
          </span>
          <div>
            <p className="text-xs text-[var(--muted)]">Configured roles</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
              {roles.length}{' '}
              <span className="text-xs font-medium text-[var(--muted)]">
                ({roles.filter((r) => !r.isSystem).length} custom)
              </span>
            </p>
          </div>
        </div>
        <Link
          href={isAdmin ? '/roles' : '/profile'}
          className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] p-5 flex items-center justify-between gap-3 shadow-[var(--shadow)] transition"
        >
          <div className="flex items-center gap-3">
            <span className="tile" style={{ background: '#fff3da', color: '#ab6003' }}>
              <ShieldCheck size={20} />
            </span>
            <div>
              <p className="text-sm font-bold text-[var(--ink)]">
                {isAdmin ? 'Roles & RBAC' : 'My permissions'}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {isAdmin ? 'Edit permissions matrix' : 'View your role scope'}
              </p>
            </div>
          </div>
          <ArrowRight size={18} className="text-[var(--muted)]" />
        </Link>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[12px] border border-[#bbf7d0] bg-[#dcfce7] px-4 py-3 text-sm text-[#14532d]"
        >
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden shadow-[var(--shadow)]">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Open stakeholder decisions (Pilot M5)
          </h2>
          <StatusBadge label="Explicit in UI" tone="caution" />
        </div>
        <div className="divide-y divide-[var(--line-soft)]">
          {OPEN_DECISIONS.map((d) => (
            <div
              key={d.topic}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="text-sm font-medium text-[var(--ink)]">{d.topic}</p>
                <p className="text-xs text-[var(--muted)]">{d.assumption}</p>
              </div>
              <StatusBadge label={`Owner: ${d.owner}`} tone="neutral" />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden shadow-[var(--shadow)]">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">Scoped memberships</h2>
          <span className="text-xs text-[var(--muted)]">{memberships.length} grants</span>
        </div>
        <div className="divide-y divide-[var(--line-soft)]">
          {memberships.map((m) => (
            <div
              key={m.id}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-[var(--ink)]">{m.displayName}</span>
                  <StatusBadge
                    label={m.active ? 'Active' : 'Revoked'}
                    tone={m.active ? 'success' : 'blocked'}
                  />
                </div>
                <p className="text-xs text-[var(--muted)]">
                  {m.email} · {m.roleName} · {m.orgName}
                </p>
              </div>
              {isAdmin ? (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Assign role to ${m.displayName}`}
                    disabled={savingId === m.id}
                    value={m.role}
                    onChange={(e) => void assignRole(m, e.target.value)}
                    className="min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-3 text-xs font-medium text-[var(--ink)]"
                  >
                    {roles.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.name} {!r.isSystem ? '(Custom)' : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingId === m.id}
                    onClick={() => void toggleMembership(m)}
                    className="min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--canvas)] disabled:opacity-50"
                  >
                    {m.active ? 'Revoke access' : 'Restore access'}
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
