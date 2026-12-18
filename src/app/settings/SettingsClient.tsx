'use client';

import React, { useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';

interface MembershipRow {
  id: string;
  displayName: string;
  email: string;
  orgName: string;
  role: string;
  active: boolean;
}

const OPEN_DECISIONS = [
  { owner: 'Supplier', topic: 'Rolling 3-day vs fixed 3-day blocks (Day 4 & 5)', assumption: 'rolling_3d_v1 (30 t, 30 t) selectable per listing; never switched retroactively' },
  { owner: 'Commercial lead', topic: 'Shortfall handling (15,000 t requested vs 10,000 t left)', assumption: 'Hold head pending for documented decision; no silent partial grant' },
  { owner: 'Weighing lead', topic: 'Excess net weight & overnight open visits', assumption: 'Reject excess above hold as exception; freeze allocation on open midnight visit' },
  { owner: 'District liaison', topic: 'RTO & agency external routing', assumption: 'Manual triage & internal queues only (EXTERNAL_DELIVERY=false)' },
];

export function SettingsClient({
  isAdmin,
  initialMemberships,
}: {
  isAdmin: boolean;
  initialMemberships: MembershipRow[];
}) {
  const [memberships, setMemberships] = useState(initialMemberships);
  const [savingId, setSavingId] = useState<string | null>(null);

  async function toggleMembership(m: MembershipRow) {
    setSavingId(m.id);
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
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">Open stakeholder decisions (Pilot M5)</h2>
          <StatusBadge label="Explicit in UI" tone="caution" />
        </div>
        <div className="divide-y divide-[var(--line-soft)]">
          {OPEN_DECISIONS.map((d) => (
            <div key={d.topic} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-[var(--ink)]">{d.topic}</p>
                <p className="text-xs text-[var(--muted)]">{d.assumption}</p>
              </div>
              <StatusBadge label={`Owner: ${d.owner}`} tone="neutral" />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">Scoped memberships</h2>
          <span className="text-xs text-[var(--muted)]">{memberships.length} grants</span>
        </div>
        <div className="divide-y divide-[var(--line-soft)]">
          {memberships.map((m) => (
            <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-[var(--ink)]">{m.displayName}</span>
                  <StatusBadge label={m.active ? 'Active' : 'Revoked'} tone={m.active ? 'success' : 'blocked'} />
                </div>
                <p className="text-xs text-[var(--muted)]">
                  {m.email} · {m.role.replace('_', ' ')} · {m.orgName}
                </p>
              </div>
              {isAdmin ? (
                <button
                  type="button"
                  disabled={savingId === m.id}
                  onClick={() => void toggleMembership(m)}
                  className="min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--canvas)] disabled:opacity-50"
                >
                  {m.active ? 'Revoke access' : 'Restore access'}
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
