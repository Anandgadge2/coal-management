'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Search,
  SlidersHorizontal,
  CalendarClock,
  Radio,
  CreditCard,
  Loader2,
  Users,
  ClipboardList,
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { DataTable, type ColumnDef } from '@/components/DataTable';

interface MembershipRow {
  id: string;
  displayName: string;
  email: string;
  orgName: string;
  siteName: string;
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

interface CombinedPreviewRow {
  day: number;
  serviceDay: string;
  rollingFreeKg: number;
  rollingExpiredKg: number;
  fixedFreeKg: number;
  fixedExpiredKg: number;
}

interface OpenDecisionRow {
  owner: string;
  topic: string;
  assumption: string;
}

type SettingsTab = 'modules' | 'memberships' | 'policy' | 'decisions';

const OPEN_DECISIONS: OpenDecisionRow[] = [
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
  const [activeTab, setActiveTab] = useState<SettingsTab>('modules');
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

  function switchTab(tab: SettingsTab) {
    setActiveTab(tab);
    setNotice(null);
    setError(null);
  }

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
        setNotice(`${m.displayName}'s access (${m.siteName}) ${!m.active ? 'restored' : 'revoked'}.`);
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
        setNotice(`Updated ${m.displayName} (${m.siteName}) to role "${data.roleName}".`);
      } else {
        setError('Could not update role assignment.');
      }
    } finally {
      setSavingId(null);
    }
  }

  // Defensive deduplication by membership ID
  const uniqueMemberships = useMemo(() => {
    const seen = new Set<string>();
    return memberships.filter((m) => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });
  }, [memberships]);

  const activeCount = useMemo(
    () => uniqueMemberships.filter((m) => m.active).length,
    [uniqueMemberships],
  );

  const filteredMemberships = useMemo(() => {
    const q = term.trim().toLowerCase();
    return uniqueMemberships.filter((m) => {
      const statusOk =
        statusFilter === 'all' || (statusFilter === 'active' ? m.active : !m.active);
      const termOk =
        !q ||
        `${m.displayName} ${m.email} ${m.roleName} ${m.orgName} ${m.siteName}`.toLowerCase().includes(q);
      return statusOk && termOk;
    });
  }, [uniqueMemberships, statusFilter, term]);

  const combinedPreviewRows = useMemo<CombinedPreviewRow[]>(() => {
    if (!previewData) return [];
    return previewData.rolling.map((r, i) => {
      const f = previewData.fixed[i];
      return {
        day: r.day,
        serviceDay: r.serviceDay,
        rollingFreeKg: r.freeKg,
        rollingExpiredKg: r.expiredKg,
        fixedFreeKg: f?.freeKg ?? 0,
        fixedExpiredKg: f?.expiredKg ?? 0,
      };
    });
  }, [previewData]);

  const membershipColumns = useMemo<ColumnDef<MembershipRow>[]>(() => {
    const cols: ColumnDef<MembershipRow>[] = [
      {
        key: 'member',
        label: 'Member',
        sortValue: (m) => m.displayName,
        render: (m) => (
          <div className="min-w-0">
            <p className="font-semibold text-slate-900">{m.displayName}</p>
            <p className="truncate text-[11px] text-slate-500">{m.email}</p>
          </div>
        ),
      },
      {
        key: 'orgName',
        label: 'Organisation',
        sortValue: (m) => m.orgName,
        render: (m) => <span className="text-slate-700">{m.orgName}</span>,
      },
      {
        key: 'siteName',
        label: 'Site / Scope',
        sortValue: (m) => m.siteName,
        render: (m) => (
          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
            {m.siteName}
          </span>
        ),
      },
      {
        key: 'role',
        label: 'Role',
        sortValue: (m) => m.roleName,
        render: (m) =>
          isAdmin ? (
            <select
              aria-label={`Assign role to ${m.displayName}`}
              disabled={savingId === m.id}
              value={m.role}
              onChange={(e) => void assignRole(m, e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-[var(--accent)]"
            >
              {roles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.name} {!r.isSystem ? '(Custom)' : ''}
                </option>
              ))}
            </select>
          ) : (
            <span className="font-medium text-slate-700">{m.roleName}</span>
          ),
      },
      {
        key: 'status',
        label: 'Status',
        align: 'center',
        sortValue: (m) => (m.active ? 'Active' : 'Revoked'),
        render: (m) => (
          <StatusBadge
            label={m.active ? 'Active' : 'Revoked'}
            tone={m.active ? 'success' : 'blocked'}
          />
        ),
      },
    ];

    if (isAdmin) {
      cols.push({
        key: 'actions',
        label: 'Action',
        align: 'right',
        render: (m) => (
          <button
            type="button"
            disabled={savingId === m.id}
            onClick={() => void toggleMembership(m)}
            className={`h-8 rounded-lg border px-3 text-xs font-semibold transition disabled:opacity-50 ${
              m.active
                ? 'border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            {m.active ? 'Revoke' : 'Restore'}
          </button>
        ),
      });
    }

    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, roles, savingId]);

  const previewColumns = useMemo<ColumnDef<CombinedPreviewRow>[]>(
    () => [
      {
        key: 'day',
        label: 'Day',
        sortValue: (r) => r.day,
        render: (r) => (
          <span className="font-semibold text-slate-900">Day {r.day}</span>
        ),
      },
      {
        key: 'rollingFreeKg',
        label: 'Rolling free (t)',
        align: 'right',
        sortValue: (r) => r.rollingFreeKg,
        render: (r) => (
          <span className="font-mono font-semibold text-emerald-700 tabular-nums">
            {(r.rollingFreeKg / 1000).toFixed(1)}
          </span>
        ),
      },
      {
        key: 'rollingExpiredKg',
        label: 'Rolling expired (t)',
        align: 'right',
        sortValue: (r) => r.rollingExpiredKg,
        render: (r) => (
          <span className="font-mono text-amber-700 tabular-nums">
            {(r.rollingExpiredKg / 1000).toFixed(1)}
          </span>
        ),
      },
      {
        key: 'fixedFreeKg',
        label: 'Fixed free (t)',
        align: 'right',
        sortValue: (r) => r.fixedFreeKg,
        render: (r) => (
          <span className="font-mono font-semibold text-blue-700 tabular-nums">
            {(r.fixedFreeKg / 1000).toFixed(1)}
          </span>
        ),
      },
      {
        key: 'fixedExpiredKg',
        label: 'Fixed expired (t)',
        align: 'right',
        sortValue: (r) => r.fixedExpiredKg,
        render: (r) => (
          <span className="font-mono text-rose-700 tabular-nums">
            {(r.fixedExpiredKg / 1000).toFixed(1)}
          </span>
        ),
      },
    ],
    [],
  );

  const decisionColumns = useMemo<ColumnDef<OpenDecisionRow>[]>(
    () => [
      {
        key: 'topic',
        label: 'Decision topic',
        sortValue: (d) => d.topic,
        render: (d) => <span className="font-semibold text-slate-900">{d.topic}</span>,
      },
      {
        key: 'assumption',
        label: 'Current assumption',
        render: (d) => <span className="text-slate-600">{d.assumption}</span>,
      },
      {
        key: 'owner',
        label: 'Owner',
        align: 'right',
        sortValue: (d) => d.owner,
        render: (d) => <StatusBadge label={d.owner} tone="neutral" />,
      },
    ],
    [],
  );

  const tabs: {
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    badge?: string;
  }[] = [
    { id: 'modules', label: 'Modules & Limits', icon: SlidersHorizontal },
    {
      id: 'memberships',
      label: 'Memberships',
      icon: Users,
      badge: `${activeCount}/${uniqueMemberships.length}`,
    },
    { id: 'policy', label: 'Policy Preview', icon: CalendarClock },
    {
      id: 'decisions',
      label: 'Pilot Decisions',
      icon: ClipboardList,
      badge: String(OPEN_DECISIONS.length),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Clean Single-Row Tab Navigation */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                active
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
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

      {/* Tab 1: Modules & Configurable Limits */}
      {activeTab === 'modules' && (
        <form
          onSubmit={saveOrgSettings}
          className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden"
        >
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="text-sm font-bold text-slate-950">Optional modules</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Enable or disable optional capabilities for your organisation.
            </p>
          </div>

          <div className="divide-y divide-slate-100 px-6">
            <label className="flex items-center justify-between gap-4 py-4 cursor-pointer">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
                  <Radio size={17} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">GPS tracking module</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Off by default. Delivery confirmation never depends on live GPS.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <StatusBadge
                  label={orgSettings.gpsEnabled ? 'On' : 'Off'}
                  tone={orgSettings.gpsEnabled ? 'success' : 'neutral'}
                />
                <input
                  type="checkbox"
                  checked={orgSettings.gpsEnabled}
                  onChange={(e) =>
                    setOrgSettings((p) => ({ ...p, gpsEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </div>
            </label>

            <label className="flex items-center justify-between gap-4 py-4 cursor-pointer">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <CreditCard size={17} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Finance &amp; invoicing module
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Off by default. Enables separate invoice and payment permissions in sandbox.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <StatusBadge
                  label={orgSettings.financeEnabled ? 'On' : 'Off'}
                  tone={orgSettings.financeEnabled ? 'success' : 'neutral'}
                />
                <input
                  type="checkbox"
                  checked={orgSettings.financeEnabled}
                  onChange={(e) =>
                    setOrgSettings((p) => ({ ...p, financeEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </div>
            </label>
          </div>

          <div className="border-t border-slate-100 px-6 py-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-950">Volume limits</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Leave any field blank to keep it uncapped.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Max active vehicles
                </span>
                <input
                  type="number"
                  min={1}
                  placeholder="Uncapped"
                  value={maxVehiclesInput}
                  onChange={(e) => setMaxVehiclesInput(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs font-mono text-slate-900 outline-none focus:border-[var(--accent)] focus:bg-white"
                />
              </label>
              <label className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Max active drivers
                </span>
                <input
                  type="number"
                  min={1}
                  placeholder="Uncapped"
                  value={maxDriversInput}
                  onChange={(e) => setMaxDriversInput(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs font-mono text-slate-900 outline-none focus:border-[var(--accent)] focus:bg-white"
                />
              </label>
              <label className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Max daily trips
                </span>
                <input
                  type="number"
                  min={1}
                  placeholder="Uncapped"
                  value={maxTripsInput}
                  onChange={(e) => setMaxTripsInput(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs font-mono text-slate-900 outline-none focus:border-[var(--accent)] focus:bg-white"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
            <span className="font-mono text-[11px] font-medium text-slate-500">
              Revision {orgSettings.revision} · {orgSettings.quotaTimezone}
            </span>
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
      )}

      {/* Tab 2: Scoped Memberships (DataTable with Sr. No.) */}
      {activeTab === 'memberships' && (
        <DataTable
          rows={filteredMemberships}
          columns={membershipColumns}
          rowKey={(m) => m.id}
          srNoLabel="Sr. No."
          pageSize={10}
          emptyMessage="No memberships match your current search or filter."
          headerSlot={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-950">Scoped memberships</h2>
                <p className="text-xs text-slate-500">
                  Showing {filteredMemberships.length} of {uniqueMemberships.length} members
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
                  <Search size={14} className="text-slate-400" />
                  <input
                    type="search"
                    placeholder="Search name, email or role"
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    className="w-48 bg-transparent text-xs text-slate-900 outline-none"
                  />
                </label>
                <select
                  aria-label="Filter membership status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | 'active' | 'revoked')
                  }
                  className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-[var(--accent)]"
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active only</option>
                  <option value="revoked">Revoked only</option>
                </select>
              </div>
            </div>
          }
        />
      )}

      {/* Tab 3: 3-Day Policy Preview (DataTable with Sr. No.) */}
      {activeTab === 'policy' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <h2 className="text-sm font-bold text-slate-950">
                3-day policy preview ({defaultSiteName})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Compare rolling vs. fixed block expiry assuming no pickup over 30 days.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                aria-label="Preview quantity in tonnes"
                value={previewTonnes}
                onChange={(e) => setPreviewTonnes(e.target.value)}
                className="h-9 w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-900 outline-none focus:border-[var(--accent)] focus:bg-white"
              />
              <span className="text-xs font-medium text-slate-500">t</span>
              <button
                type="button"
                disabled={loadingPreview}
                onClick={runPolicyPreview}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {loadingPreview && <Loader2 size={13} className="animate-spin" />}
                Preview schedule
              </button>
            </div>
          </div>

          <DataTable
            rows={combinedPreviewRows}
            columns={previewColumns}
            rowKey={(r) => String(r.day)}
            srNoLabel="Sr. No."
            pageSize={10}
            emptyMessage="Enter a quantity in tonnes and click Preview schedule to compare policies."
          />
        </div>
      )}

      {/* Tab 4: Open Stakeholder Decisions (DataTable with Sr. No.) */}
      {activeTab === 'decisions' && (
        <DataTable
          rows={OPEN_DECISIONS}
          columns={decisionColumns}
          rowKey={(d) => d.topic}
          srNoLabel="Sr. No."
          pageSize={10}
          headerSlot={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  Open stakeholder decisions (Pilot M5)
                </h2>
                <p className="text-xs text-slate-500">
                  Current assumptions applied until formally signed off.
                </p>
              </div>
              <StatusBadge label="Explicit in UI" tone="caution" />
            </div>
          }
        />
      )}
    </div>
  );
}
