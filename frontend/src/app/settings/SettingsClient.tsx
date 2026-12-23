'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Users,
  KeyRound,
  CheckCircle2,
  Search,
  SlidersHorizontal,
  CalendarClock,
  Radio,
  CreditCard,
  Loader2,
} from 'lucide-react';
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

interface OrgSettingsState {
  gpsEnabled: boolean;
  financeEnabled: boolean;
  maxVehicles: number | null;
  maxDrivers: number | null;
  maxTripsDaily: number | null;
  quotaTimezone: string;
  revision: number;
}

interface PolicyPreviewRow {
  day: number;
  serviceDay: string;
  releasedKg: number;
  freeKg: number;
  expiredKg: number;
  expiresOn: string;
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
  defaultSiteId,
  defaultSiteName,
  initialOrgSettings,
  roles,
  initialMemberships,
}: {
  isAdmin: boolean;
  defaultSiteId: string;
  defaultSiteName: string;
  initialOrgSettings: OrgSettingsState;
  roles: RoleOption[];
  initialMemberships: MembershipRow[];
}) {
  const [memberships, setMemberships] = useState(initialMemberships);
  const [term, setTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'revoked'>('all');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Live org settings (optional flags & volume limits)
  const [orgSettings, setOrgSettings] = useState<OrgSettingsState>(initialOrgSettings);
  const [maxVehiclesInput, setMaxVehiclesInput] = useState(
    initialOrgSettings.maxVehicles ? String(initialOrgSettings.maxVehicles) : '',
  );
  const [maxDriversInput, setMaxDriversInput] = useState(
    initialOrgSettings.maxDrivers ? String(initialOrgSettings.maxDrivers) : '',
  );
  const [maxTripsInput, setMaxTripsInput] = useState(
    initialOrgSettings.maxTripsDaily ? String(initialOrgSettings.maxTripsDaily) : '',
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Policy preview state
  const [previewTonnes, setPreviewTonnes] = useState('300');
  const [previewData, setPreviewData] = useState<{
    rolling: PolicyPreviewRow[];
    fixed: PolicyPreviewRow[];
  } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  async function saveOrgSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setNotice(null);
    setError(null);
    try {
      const parseCap = (v: string) => {
        const trimmed = v.trim();
        if (!trimmed) return null;
        const n = Number(trimmed);
        return Number.isInteger(n) && n > 0 ? n : NaN;
      };
      const maxVehicles = parseCap(maxVehiclesInput);
      const maxDrivers = parseCap(maxDriversInput);
      const maxTripsDaily = parseCap(maxTripsInput);
      if (Number.isNaN(maxVehicles) || Number.isNaN(maxDrivers) || Number.isNaN(maxTripsDaily)) {
        setError('Volume limits must be positive whole numbers or left blank (uncapped).');
        return;
      }
      const res = await fetch('/api/v1/settings/org', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gpsEnabled: orgSettings.gpsEnabled,
          financeEnabled: orgSettings.financeEnabled,
          maxVehicles,
          maxDrivers,
          maxTripsDaily,
          quotaTimezone: orgSettings.quotaTimezone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not save organisation settings.');
        return;
      }
      setOrgSettings((prev) => ({
        ...prev,
        gpsEnabled: data.gpsEnabled,
        financeEnabled: data.financeEnabled,
        maxVehicles: data.maxVehicles,
        maxDrivers: data.maxDrivers,
        maxTripsDaily: data.maxTripsDaily,
        revision: data.revision,
      }));
      setNotice(`Organisation settings saved (Revision ${data.revision}).`);
    } catch {
      setError('Network error saving settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function runPolicyPreview() {
    setLoadingPreview(true);
    setError(null);
    try {
      const tonnes = Number(previewTonnes);
      if (!Number.isFinite(tonnes) || tonnes <= 0) {
        setError('Enter a positive preview quantity in tonnes.');
        return;
      }
      const res = await fetch(`/api/v1/sites/${defaultSiteId}/policies/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvedKg: Math.round(tonnes * 1000),
          startDay: '2027-06-01',
          endDay: '2027-06-30',
          previewDays: 6,
          windowDays: 3,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not compute policy preview.');
        return;
      }
      setPreviewData({ rolling: data.rolling, fixed: data.fixed });
    } catch {
      setError('Network error generating preview.');
    } finally {
      setLoadingPreview(false);
    }
  }

  async function toggleMembership(m: MembershipRow) {
    setSavingId(m.id);
    setNotice(null);
    setError(null);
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
      } else {
        setError('Could not update membership status.');
      }
    } finally {
      setSavingId(null);
    }
  }

  async function assignRole(m: MembershipRow, roleKey: string) {
    setSavingId(m.id);
    setNotice(null);
    setError(null);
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
      } else {
        setError('Could not update role assignment.');
      }
    } finally {
      setSavingId(null);
    }
  }

  const activeCount = memberships.filter((m) => m.active).length;
  const filteredMemberships = memberships.filter((m) => {
    const statusOk =
      statusFilter === 'all' || (statusFilter === 'active' ? m.active : !m.active);
    const termOk = `${m.displayName} ${m.email} ${m.roleName} ${m.orgName}`
      .toLowerCase()
      .includes(term.trim().toLowerCase());
    return statusOk && termOk;
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 4-Card Premium Tinted Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="kpi-card kpi-blue p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-900/80">
              Active grants
            </p>
            <span className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-100 text-blue-700">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold text-slate-950 tabular-nums">
            {activeCount} / {memberships.length}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs font-medium text-blue-900/70">
            Scoped memberships
          </p>
        </div>

        <Link
          href={isAdmin ? '/roles' : '/profile'}
          className="kpi-card kpi-teal block p-3.5 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-900/80">
              Configured roles
            </p>
            <span className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-100 text-teal-700">
              <KeyRound className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold text-slate-950 tabular-nums">
            {roles.length}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs font-medium text-teal-900/70">
            {roles.filter((r) => !r.isSystem).length} custom roles
          </p>
        </Link>

        <div className="kpi-card kpi-amber p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Optional GPS
            </p>
            <span className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
              <Radio className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold text-amber-950">
            {orgSettings.gpsEnabled ? 'On' : 'Off'}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs font-medium text-amber-800">
            Default off per v3
          </p>
        </div>

        <div className="kpi-card kpi-emerald p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
              Optional Finance
            </p>
            <span className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
              <CreditCard className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-bold text-emerald-950">
            {orgSettings.financeEnabled ? 'On' : 'Off'}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs font-medium text-emerald-800">
            Rev {orgSettings.revision} · {orgSettings.quotaTimezone}
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
        >
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
        >
          {error}
        </div>
      )}

      {/* Optional Modules & Configurable Volume Limits (DB-backed) */}
      <form
        onSubmit={saveOrgSettings}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={17} className="text-[var(--accent)]" />
            <h2 className="text-sm font-bold text-slate-950">
              Optional modules & configurable limits
            </h2>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-slate-600">
            Revision {orgSettings.revision}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer">
            <div>
              <p className="text-xs font-bold text-slate-900">GPS tracking module</p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Off by default. Delivery confirmation never depends on live GPS.
              </p>
            </div>
            <input
              type="checkbox"
              checked={orgSettings.gpsEnabled}
              onChange={(e) =>
                setOrgSettings((p) => ({ ...p, gpsEnabled: e.target.checked }))
              }
              className="mt-1 h-4 w-4 accent-[var(--accent)]"
            />
          </label>

          <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer">
            <div>
              <p className="text-xs font-bold text-slate-900">Finance & invoicing module</p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Off by default. Enables separate invoice/payment permissions in sandbox.
              </p>
            </div>
            <input
              type="checkbox"
              checked={orgSettings.financeEnabled}
              onChange={(e) =>
                setOrgSettings((p) => ({ ...p, financeEnabled: e.target.checked }))
              }
              className="mt-1 h-4 w-4 accent-[var(--accent)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Max active vehicles
            </span>
            <input
              type="number"
              min={1}
              placeholder="Uncapped"
              value={maxVehiclesInput}
              onChange={(e) => setMaxVehiclesInput(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-mono text-slate-900 outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Max active drivers
            </span>
            <input
              type="number"
              min={1}
              placeholder="Uncapped"
              value={maxDriversInput}
              onChange={(e) => setMaxDriversInput(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-mono text-slate-900 outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Max daily trips
            </span>
            <input
              type="number"
              min={1}
              placeholder="Uncapped"
              value={maxTripsInput}
              onChange={(e) => setMaxTripsInput(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-mono text-slate-900 outline-none focus:border-[var(--accent)]"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {savingSettings && <Loader2 size={14} className="animate-spin" />}
            Save configuration
          </button>
        </div>
      </form>

      {/* Policy Preview: Rolling vs Fixed 3-Day Comparison */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarClock size={17} className="text-[var(--accent)]" />
            <div>
              <h2 className="text-sm font-bold text-slate-950">
                3-day policy preview ({defaultSiteName})
              </h2>
              <p className="text-xs text-slate-500">
                Compare rolling vs. fixed block expiry assuming no pickup over 30 days.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              aria-label="Preview quantity in tonnes"
              value={previewTonnes}
              onChange={(e) => setPreviewTonnes(e.target.value)}
              className="h-9 w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-900 outline-none focus:border-[var(--accent)]"
            />
            <span className="text-xs font-medium text-slate-500">t</span>
            <button
              type="button"
              disabled={loadingPreview}
              onClick={runPolicyPreview}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingPreview && <Loader2 size={13} className="animate-spin" />}
              Preview schedule
            </button>
          </div>
        </div>

        {previewData && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Day</th>
                  <th className="px-4 py-2.5 text-right">Rolling free (t)</th>
                  <th className="px-4 py-2.5 text-right">Rolling expired (t)</th>
                  <th className="px-4 py-2.5 text-right">Fixed free (t)</th>
                  <th className="px-4 py-2.5 text-right">Fixed expired (t)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {previewData.rolling.map((r, i) => {
                  const f = previewData.fixed[i]!;
                  return (
                    <tr key={r.day}>
                      <td className="px-4 py-2.5 font-sans font-semibold text-slate-900">
                        Day {r.day}
                      </td>
                      <td className="px-4 py-2.5 text-right text-emerald-700 font-semibold">
                        {(r.freeKg / 1000).toFixed(1)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-amber-700">
                        {(r.expiredKg / 1000).toFixed(1)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-blue-700 font-semibold">
                        {(f.freeKg / 1000).toFixed(1)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-rose-700">
                        {(f.expiredKg / 1000).toFixed(1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Open Stakeholder Decisions */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-950">
            Open stakeholder decisions (Pilot M5)
          </h2>
          <StatusBadge label="Explicit in UI" tone="caution" />
        </div>
        <div className="divide-y divide-slate-100">
          {OPEN_DECISIONS.map((d) => (
            <div
              key={d.topic}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{d.topic}</p>
                <p className="text-xs text-slate-500">{d.assumption}</p>
              </div>
              <StatusBadge label={`Owner: ${d.owner}`} tone="neutral" />
            </div>
          ))}
        </div>
      </section>

      {/* Deduplicated, Searchable Scoped Memberships */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={17} className="text-[var(--accent)]" />
            <h2 className="text-sm font-bold text-slate-950">
              Scoped memberships{' '}
              <span className="ml-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">
                {filteredMemberships.length}
              </span>
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
              <Search size={14} className="text-slate-400" />
              <input
                type="search"
                placeholder="Search name, email or role"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="w-44 bg-transparent text-xs text-slate-900 outline-none"
              />
            </label>
            <select
              aria-label="Filter membership status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'revoked')}
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
            >
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="revoked">Revoked only</option>
            </select>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {filteredMemberships.map((m) => (
            <div
              key={m.id}
              className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-slate-900">{m.displayName}</span>
                  <StatusBadge
                    label={m.active ? 'Active' : 'Revoked'}
                    tone={m.active ? 'success' : 'blocked'}
                  />
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {m.email} · {m.roleName} · {m.orgName}
                </p>
              </div>
              {isAdmin ? (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label={`Assign role to ${m.displayName}`}
                    disabled={savingId === m.id}
                    value={m.role}
                    onChange={(e) => void assignRole(m, e.target.value)}
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800"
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
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {m.active ? 'Revoke access' : 'Restore access'}
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
