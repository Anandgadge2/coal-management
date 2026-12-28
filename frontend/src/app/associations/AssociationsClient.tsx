'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  MapPin,
  Users,
  CheckCircle2,
  Eye,
  Plus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import { formatShortId } from '@/domain/format';

export interface AssociationRow {
  id: string;
  code: string;
  name: string;
  associationOrgId: string;
  associationName: string;
  reportingPointCount: number;
  memberCount: number;
  active: boolean;
}

export interface OrgOption {
  id: string;
  name: string;
}

export function AssociationsClient({
  initialRows,
  orgs,
  canManage,
}: {
  initialRows: AssociationRow[];
  orgs: OrgOption[];
  canManage: boolean;
}) {
  const [rows, setRows] = useState<AssociationRow[]>(initialRows);
  const [selected, setSelected] = useState<AssociationRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<AssociationRow | null>(null);
  const [associationOrgId, setAssociationOrgId] = useState(orgs[0]?.id ?? '');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AssociationRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const activePools = rows.filter((r) => r.active).length;
  const totalPoints = rows.reduce((sum, r) => sum + r.reportingPointCount, 0);
  const totalMembers = rows.reduce((sum, r) => sum + r.memberCount, 0);

  async function refreshRows() {
    const res = await fetch('/api/v1/associations').then((r) => r.json());
    if (Array.isArray(res.items)) {
      setRows(
        res.items.map(
          (r: {
            id: string;
            code: string;
            name: string;
            association_org_id: string;
            association_name: string;
            reporting_point_count: number;
            member_count: number;
            active: boolean;
          }) => ({
            id: r.id,
            code: r.code,
            name: r.name,
            associationOrgId: r.association_org_id,
            associationName: r.association_name,
            reportingPointCount: Number(r.reporting_point_count) || 0,
            memberCount: Number(r.member_count) || 0,
            active: Boolean(r.active),
          }),
        ),
      );
    }
  }

  function openCreate() {
    setEditing(null);
    setAssociationOrgId(orgs[0]?.id ?? '');
    setCode('');
    setName('');
    setActive(true);
    setFormError(null);
    setShowModal(true);
  }

  function openEdit(r: AssociationRow) {
    setEditing(r);
    setAssociationOrgId(r.associationOrgId);
    setCode(r.code);
    setName(r.name);
    setActive(r.active);
    setFormError(null);
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);
    setBusy(true);
    try {
      const url = editing
        ? `/api/v1/associations/${editing.id}`
        : '/api/v1/associations';
      const method = editing ? 'PATCH' : 'POST';
      const payload = editing
        ? { code: code.trim().toUpperCase(), name: name.trim(), active }
        : { associationOrgId, code: code.trim().toUpperCase(), name: name.trim() };
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(
          data.message || `Could not ${editing ? 'update' : 'create'} queue pool.`,
        );
        return;
      }
      setNotice(
        editing
          ? `Updated queue pool "${name.trim()}" (${code.trim().toUpperCase()}).`
          : `Created queue pool "${name.trim()}" (${code.trim().toUpperCase()}).`,
      );
      setShowModal(false);
      setEditing(null);
      await refreshRows();
    } catch {
      setFormError('Network error saving queue pool.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/associations/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.message || 'Could not delete queue pool.');
        return;
      }
      setNotice(`Deleted queue pool "${deleteTarget.name}" (${deleteTarget.code}).`);
      setDeleteTarget(null);
      await refreshRows();
    } catch {
      setDeleteError('Network error deleting queue pool.');
    } finally {
      setDeleteBusy(false);
    }
  }

  const columns = useMemo<ColumnDef<AssociationRow>[]>(
    () => [
      {
        key: 'code',
        label: 'Pool Code',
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
        label: 'Pool Name',
        sortValue: (r) => r.name,
        render: (r) => (
          <span className="font-semibold text-slate-900">{r.name}</span>
        ),
      },
      {
        key: 'associationName',
        label: 'Association',
        sortValue: (r) => r.associationName,
        render: (r) => <span className="text-slate-700">{r.associationName}</span>,
      },
      {
        key: 'reportingPointCount',
        label: 'Points',
        align: 'right',
        sortValue: (r) => r.reportingPointCount,
        render: (r) => (
          <span className="font-mono font-semibold tabular-nums">
            {r.reportingPointCount}
          </span>
        ),
      },
      {
        key: 'memberCount',
        label: 'Members',
        align: 'right',
        sortValue: (r) => r.memberCount,
        render: (r) => (
          <span className="font-mono font-semibold tabular-nums">
            {r.memberCount}
          </span>
        ),
      },
      {
        key: 'active',
        label: 'Status',
        align: 'center',
        sortValue: (r) => (r.active ? 'Active' : 'Inactive'),
        render: (r) => (
          <StatusBadge
            label={r.active ? 'Active' : 'Inactive'}
            tone={r.active ? 'success' : 'neutral'}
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

      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Manage FIFO queue pools linked to verified transport associations.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#f59723] px-4 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f] cursor-pointer"
          >
            <Plus size={14} /> Add Queue Pool
          </button>
        </div>
      )}

      <KpiGrid columns={4}>
        <KpiCard
          tone="blue"
          label="Queue Pools"
          value={rows.length}
          subtext="Configured pools"
          icon={<Building2 className="h-4 w-4" />}
        />
        <KpiCard
          tone="emerald"
          label="Active Pools"
          value={activePools}
          subtext={`${rows.length - activePools} inactive`}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          tone="teal"
          label="Reporting Points"
          value={totalPoints}
          subtext="Active check-in points"
          icon={<MapPin className="h-4 w-4" />}
          href="/admin/reporting-points"
        />
        <KpiCard
          tone="amber"
          label="Registered Members"
          value={totalMembers}
          subtext="Active carriers & owners"
          icon={<Users className="h-4 w-4" />}
          href="/association/members"
        />
      </KpiGrid>

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        srNoLabel="Sr. No."
        pageSize={10}
        emptyMessage="No Associations or queue pools configured yet."
      />

      <RecordDetailModal
        open={selected !== null}
        title={selected ? `${selected.code} · ${selected.name}` : ''}
        subtitle={selected?.associationName}
        badge={
          selected ? (
            <StatusBadge
              label={selected.active ? 'Active' : 'Inactive'}
              tone={selected.active ? 'success' : 'neutral'}
            />
          ) : undefined
        }
        href="/admin/reporting-points"
        hrefLabel="View reporting points"
        onClose={() => setSelected(null)}
        fields={
          selected
            ? [
                { label: 'Pool ID', value: formatShortId(selected.id, 'PL'), mono: true },
                { label: 'Pool Code', value: selected.code, mono: true },
                { label: 'Status', value: selected.active ? 'Active' : 'Inactive' },
                { label: 'Pool Name', value: selected.name, fullWidth: true },
                { label: 'Association', value: selected.associationName, fullWidth: true },
                {
                  label: 'Reporting Points',
                  value: `${selected.reportingPointCount} active`,
                  mono: true,
                },
                {
                  label: 'Registered Members',
                  value: `${selected.memberCount} carriers`,
                  mono: true,
                },
              ]
            : []
        }
      />

      {/* Add / Edit Pool Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !busy && setShowModal(false)}
        >
          <div
            className="w-full max-w-md border border-white/15 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Queue Pool Master
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  {editing ? 'Edit Queue Pool' : 'Add New Queue Pool'}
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
              {!editing && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    Association Organisation
                  </label>
                  <select
                    required
                    value={associationOrgId}
                    onChange={(e) => setAssociationOrgId(e.target.value)}
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                  >
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Pool Code
                </label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. TAL-FIFO-02"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono uppercase text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Pool Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Talcher South Truck Pool"
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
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
                  Active pool
                </label>
              )}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowModal(false)}
                  className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Pool'}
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
              Queue pools with linked reporting points cannot be deleted.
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
                className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={confirmDelete}
                className="h-10 bg-rose-600 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
              >
                {deleteBusy ? 'Deleting…' : 'Delete Pool'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
