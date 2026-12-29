'use client';

import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Truck,
  Layers,
  Clock3,
  Eye,
  Plus,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import { OperatingHoursPicker } from '@/components/OperatingHoursPicker';
import { formatShortId } from '@/domain/format';

export interface ReportingPointItem {
  id: string;
  poolId: string;
  code: string;
  name: string;
  poolName: string;
  districtCode: string;
  address: string;
  hours: string;
  active: boolean;
  waitingCount: number;
}

export interface PoolOption {
  id: string;
  code: string;
  name: string;
}

export function ReportingPointsClient({
  initialRows,
  pools,
  canManage,
}: {
  initialRows: ReportingPointItem[];
  pools: PoolOption[];
  canManage: boolean;
}) {
  const [rows, setRows] = useState<ReportingPointItem[]>(initialRows);
  const [selected, setSelected] = useState<ReportingPointItem | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  // Add / Edit modal state
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ReportingPointItem | null>(null);
  const [poolId, setPoolId] = useState(pools[0]?.id ?? '');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [districtCode, setDistrictCode] = useState('OD-ANGUL');
  const [address, setAddress] = useState('');
  const [hours, setHours] = useState('06:00-22:00 IST');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<ReportingPointItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const totalWaiting = rows.reduce((sum, r) => sum + r.waitingCount, 0);
  const distinctPools = new Set(rows.map((r) => r.poolName)).size;
  const distinctDistricts = new Set(rows.map((r) => r.districtCode)).size;

  const loadTone = (count: number): 'blocked' | 'caution' | 'success' =>
    count >= 5 ? 'blocked' : count > 0 ? 'caution' : 'success';

  const loadLabel = (count: number): string =>
    count >= 5 ? 'Busy' : count > 0 ? 'Active' : 'Clear';

  async function refreshRows() {
    const res = await fetch('/api/v1/reporting-points').then((r) => r.json());
    if (Array.isArray(res.items)) {
      setRows(
        res.items.map(
          (r: {
            id: string;
            pool_id: string;
            code: string;
            name: string;
            pool_name: string;
            district_code: string;
            address: string;
            hours: string;
            active: boolean;
            waiting_count: number;
          }) => ({
            id: r.id,
            poolId: r.pool_id,
            code: r.code,
            name: r.name,
            poolName: r.pool_name,
            districtCode: r.district_code,
            address: r.address,
            hours: r.hours,
            active: r.active,
            waitingCount: Number(r.waiting_count) || 0,
          }),
        ),
      );
    }
  }

  function openCreate() {
    setEditing(null);
    setPoolId(pools[0]?.id ?? '');
    setCode('');
    setName('');
    setDistrictCode('OD-ANGUL');
    setAddress('');
    setHours('06:00-22:00 IST');
    setActive(true);
    setFormError(null);
    setShowModal(true);
  }

  function openEdit(r: ReportingPointItem) {
    setEditing(r);
    setPoolId(r.poolId);
    setCode(r.code);
    setName(r.name);
    setDistrictCode(r.districtCode);
    setAddress(r.address);
    setHours(r.hours);
    setActive(r.active);
    setFormError(null);
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);
    setPageError(null);
    if (!poolId) {
      setFormError('Please select a queue pool.');
      return;
    }
    setBusy(true);
    try {
      const url = editing
        ? `/api/v1/reporting-points/${editing.id}`
        : '/api/v1/reporting-points';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          poolId,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          districtCode: districtCode.trim().toUpperCase(),
          address: address.trim(),
          hours: hours.trim() || '06:00-22:00 IST',
          active,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(
          data.message ||
            `Could not ${editing ? 'update' : 'create'} reporting point.`,
        );
        return;
      }
      setNotice(
        editing
          ? `Updated reporting point "${name.trim()}" (${code.trim().toUpperCase()}).`
          : `Added reporting point "${name.trim()}" (${code.trim().toUpperCase()}).`,
      );
      setShowModal(false);
      setEditing(null);
      await refreshRows();
    } catch {
      setFormError('Network error saving reporting point.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError(null);
    setNotice(null);
    setPageError(null);
    try {
      const res = await fetch(`/api/v1/reporting-points/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.message || 'Could not delete reporting point.');
        return;
      }
      setNotice(
        `Deleted reporting point "${deleteTarget.name}" (${deleteTarget.code}).`,
      );
      setDeleteTarget(null);
      await refreshRows();
    } catch {
      setDeleteError('Network error deleting reporting point.');
    } finally {
      setDeleteBusy(false);
    }
  }

  const columns = useMemo<ColumnDef<ReportingPointItem>[]>(
    () => [
      {
        key: 'code',
        label: 'Code',
        sortValue: (r) => r.code,
        render: (r) => (
          <button
            type="button"
            onClick={() => setSelected(r)}
            className="font-mono font-bold text-[#f59723] hover:underline cursor-pointer"
          >
            {r.code}
          </button>
        ),
      },
      {
        key: 'name',
        label: 'Point Name',
        sortValue: (r) => r.name,
        render: (r) => (
          <div>
            <p className="font-semibold text-slate-900">{r.name}</p>
            {r.address && (
              <p className="text-[11px] text-slate-500">{r.address}</p>
            )}
          </div>
        ),
      },
      {
        key: 'poolName',
        label: 'Pool',
        sortValue: (r) => r.poolName,
        render: (r) => <span className="text-slate-700">{r.poolName}</span>,
      },
      {
        key: 'districtCode',
        label: 'District',
        sortValue: (r) => r.districtCode,
        render: (r) => (
          <span className="font-mono text-slate-700">{r.districtCode}</span>
        ),
      },
      {
        key: 'hours',
        label: 'Hours',
        render: (r) => (
          <span className="text-xs text-slate-600">{r.hours}</span>
        ),
      },
      {
        key: 'waitingCount',
        label: 'Waiting Trucks',
        align: 'right',
        sortValue: (r) => r.waitingCount,
        render: (r) => (
          <span className="font-mono font-bold tabular-nums">
            {r.waitingCount}
          </span>
        ),
      },
      {
        key: 'load',
        label: 'Load',
        align: 'center',
        sortValue: (r) => r.waitingCount,
        render: (r) => (
          <StatusBadge
            label={r.active ? loadLabel(r.waitingCount) : 'Inactive'}
            tone={r.active ? loadTone(r.waitingCount) : 'neutral'}
          />
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'right',
        render: (r) => (
          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
            <button
              type="button"
              onClick={() => setSelected(r)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
            >
              <Eye size={13} /> View
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => openEdit(r)}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
                >
                  <Pencil size={12} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteTarget(r);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </>
            )}
          </div>
        ),
      },
    ],
    [canManage],
  );

  return (
    <div className="space-y-5">
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
        >
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {pageError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
        >
          <AlertCircle size={16} className="shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Configure check-in checkpoints linked to association FIFO queue pools.
          </p>
          <button
            type="button"
            onClick={openCreate}
            disabled={pools.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#f59723] px-4 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f] disabled:opacity-50 cursor-pointer"
          >
            <Plus size={14} /> Add Reporting Point
          </button>
        </div>
      )}

      <KpiGrid columns={4}>
        <KpiCard
          tone="blue"
          label="Reporting Points"
          value={rows.length}
          subtext="Configured checkpoints"
          icon={<MapPin className="h-4 w-4" />}
        />
        <KpiCard
          tone="amber"
          label="Trucks Waiting"
          value={totalWaiting}
          subtext="Across all checkpoints"
          icon={<Truck className="h-4 w-4" />}
          href="/association/queue"
        />
        <KpiCard
          tone="teal"
          label="Queue Pools"
          value={distinctPools}
          subtext="Represented pools"
          icon={<Layers className="h-4 w-4" />}
          href="/associations"
        />
        <KpiCard
          tone="slate"
          label="Districts Covered"
          value={distinctDistricts}
          subtext="Active district codes"
          icon={<Clock3 className="h-4 w-4" />}
        />
      </KpiGrid>

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        srNoLabel="Sr. No."
        pageSize={10}
        emptyMessage="No reporting points configured yet. Click Add Reporting Point to create one."
      />

      <RecordDetailModal
        open={selected !== null}
        title={selected ? `${selected.code} · ${selected.name}` : ''}
        subtitle={selected?.poolName}
        badge={
          selected ? (
            <StatusBadge
              label={selected.active ? loadLabel(selected.waitingCount) : 'Inactive'}
              tone={selected.active ? loadTone(selected.waitingCount) : 'neutral'}
            />
          ) : undefined
        }
        href="/association/queue"
        hrefLabel="Open truck queue"
        onClose={() => setSelected(null)}
        fields={
          selected
            ? [
                { label: 'Point ID', value: formatShortId(selected.id, 'PT'), mono: true },
                { label: 'Code', value: selected.code, mono: true },
                { label: 'District Code', value: selected.districtCode, mono: true },
                { label: 'FIFO Pool', value: selected.poolName, fullWidth: true },
                {
                  label: 'Address',
                  value: selected.address || '—',
                  fullWidth: true,
                },
                { label: 'Operating Hours', value: selected.hours, mono: true },
                {
                  label: 'Waiting Trucks',
                  value: `${selected.waitingCount}`,
                  mono: true,
                },
              ]
            : []
        }
      />

      {/* Add / Edit Reporting Point Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit reporting point' : 'Add reporting point'}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !busy && setShowModal(false)}
        >
          <div
            className="w-full max-w-lg border border-white/15 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Queue Checkpoint
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  {editing ? 'Edit Reporting Point' : 'Add New Reporting Point'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowModal(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Queue Pool
                </label>
                <select
                  required
                  value={poolId}
                  onChange={(e) => setPoolId(e.target.value)}
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                >
                  <option value="">Select pool…</option>
                  {pools.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    Unique Code
                  </label>
                  <input
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. RP-ANG-02"
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono uppercase text-white focus:border-[#f59723] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    District Code
                  </label>
                  <input
                    required
                    value={districtCode}
                    onChange={(e) => setDistrictCode(e.target.value.toUpperCase())}
                    placeholder="e.g. OD-ANGUL"
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono uppercase text-white focus:border-[#f59723] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Reporting Point Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Talcher North Check-in Yard"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Address
                </label>
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. NH-53 Bypass, Angul, Odisha"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>

              <div className={`grid gap-4 items-end ${editing ? 'sm:grid-cols-2' : ''}`}>
                <div>
                  <label
                    htmlFor="operating-hours-picker"
                    className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5"
                  >
                    Operating Hours
                  </label>
                  <OperatingHoursPicker
                    id="operating-hours-picker"
                    value={hours}
                    onChange={setHours}
                  />
                </div>
                {editing && (
                  <label className="flex h-10 items-center gap-2 border border-white/15 bg-[#0a0a0a] px-3 text-xs font-semibold text-neutral-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                      className="h-4 w-4 accent-[#f59723]"
                    />
                    Active checkpoint
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowModal(false)}
                  className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:border-white/35 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] disabled:opacity-60 cursor-pointer"
                >
                  {busy
                    ? 'Saving…'
                    : editing
                      ? 'Save Changes'
                      : 'Create Point'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete reporting point confirmation"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !deleteBusy && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md border border-rose-500/35 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-rose-400">
                  Confirm Deletion
                </p>
                <h3 className="mt-1 text-base font-bold text-white">
                  Delete {deleteTarget.name}?
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setDeleteTarget(null)}
                className="text-neutral-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-neutral-300">
              This will permanently remove reporting point{' '}
              <strong className="font-mono text-white">{deleteTarget.code}</strong>.
              Checkpoints with linked truck queue entries cannot be deleted.
            </p>
            {deleteError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {deleteError}
              </div>
            )}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeleteTarget(null)}
                className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:border-white/35 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={confirmDelete}
                className="h-10 bg-rose-600 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
              >
                {deleteBusy ? 'Deleting…' : 'Delete Point'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
