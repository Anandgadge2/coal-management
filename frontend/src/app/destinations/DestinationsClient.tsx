'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Trash2, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import type { ActorSession } from '@/server/auth';

interface DestRow {
  id: string;
  name: string;
  buyer_name: string;
  address: string;
  district_code: string | null;
  active: boolean;
}

export function DestinationsClient({ actor }: { actor: ActorSession }) {
  const [items, setItems] = useState<DestRow[]>([]);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [districtCode, setDistrictCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editing, setEditing] = useState<DestRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editDistrictCode, setEditDistrictCode] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<DestRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canCreate = ['buyer', 'supervisor', 'administrator'].includes(actor.membership.role);

  async function load() {
    const res = await fetch('/api/v1/destinations').then((r) => r.json());
    setItems(res.items ?? []);
  }

  useEffect(() => {
    load().catch(() => setError('Unable to load destinations.'));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/destinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, address, districtCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to save destination.');
      setNotice(`Added destination "${name.trim()}".`);
      setName('');
      setAddress('');
      setDistrictCode('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  }

  function openEdit(d: DestRow) {
    setEditing(d);
    setEditName(d.name);
    setEditAddress(d.address);
    setEditDistrictCode(d.district_code ?? '');
    setEditActive(d.active);
    setEditError(null);
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setEditBusy(true);
    setEditError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/destinations/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          address: editAddress.trim(),
          districtCode: editDistrictCode.trim().toUpperCase() || null,
          active: editActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update destination.');
      setNotice(`Updated destination "${editName.trim()}".`);
      setEditing(null);
      await load();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setEditBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/destinations/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to delete destination.');
      setNotice(`Deleted destination "${deleteTarget.name}".`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeleteBusy(false);
    }
  }

  const columns = useMemo<ColumnDef<DestRow>[]>(() => {
    const base: ColumnDef<DestRow>[] = [
      {
        key: 'name',
        label: 'Name',
        sortValue: (d) => d.name,
        render: (d) => <span className="font-semibold">{d.name}</span>,
      },
      {
        key: 'buyer_name',
        label: 'Buyer',
        sortValue: (d) => d.buyer_name,
        render: (d) => d.buyer_name,
      },
      {
        key: 'address',
        label: 'Address',
        sortValue: (d) => d.address,
        render: (d) => <span className="text-xs">{d.address}</span>,
      },
      {
        key: 'district_code',
        label: 'District',
        sortValue: (d) => d.district_code ?? '',
        render: (d) => <span className="text-xs">{d.district_code || '—'}</span>,
      },
      {
        key: 'active',
        label: 'Status',
        sortValue: (d) => (d.active ? 'Active' : 'Inactive'),
        render: (d) => (d.active ? 'Active' : 'Inactive'),
      },
    ];

    if (canCreate) {
      base.push({
        key: 'actions',
        label: 'Actions',
        align: 'right',
        className: 'whitespace-nowrap',
        render: (d) => (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openEdit(d)}
              title="Edit destination"
              aria-label={`Edit ${d.name}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setDeleteTarget(d);
              }}
              title="Delete destination"
              aria-label={`Delete ${d.name}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ),
      });
    }

    return base;
  }, [canCreate]);

  return (
    <AppShell actor={actor} title="Delivery Destinations" subtitle="Buyer-controlled power plants and unloading yards.">
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {canCreate && (
        <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Plant / destination name" className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
          <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Full address" className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
          <input value={districtCode} onChange={(e) => setDistrictCode(e.target.value)} placeholder="District code (e.g. OD-ANGUL)" className="h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase" />
          <button disabled={busy} type="submit" className="h-10 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer">
            {busy ? 'Saving…' : 'Add Destination'}
          </button>
        </form>
      )}
      <DataTable
        rows={items}
        columns={columns}
        rowKey={(d) => d.id}
        srNoLabel="Sr. No."
        pageSize={10}
        emptyMessage="No destinations added yet."
      />

      {/* Edit Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => !editBusy && setEditing(null)}
        >
          <div
            className="w-full max-w-md border border-white/15 bg-[#111111] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f59723]">
                  Destination Master
                </p>
                <h3 className="mt-1 text-base font-bold uppercase tracking-wide text-white">
                  Edit Destination
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditing(null)}
                className="text-neutral-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            {editError && (
              <div className="border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {editError}
              </div>
            )}
            <form onSubmit={submitEdit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Plant / Destination Name
                </label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Full Address
                </label>
                <input
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm text-white focus:border-[#f59723] focus:outline-none"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2 items-end">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                    District Code
                  </label>
                  <input
                    value={editDistrictCode}
                    onChange={(e) => setEditDistrictCode(e.target.value.toUpperCase())}
                    placeholder="OD-ANGUL"
                    className="h-10 w-full border border-white/15 bg-[#0a0a0a] px-3 text-sm font-mono uppercase text-white focus:border-[#f59723] focus:outline-none"
                  />
                </div>
                <label className="flex h-10 items-center gap-2 border border-white/15 bg-[#0a0a0a] px-3 text-xs font-semibold text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                    className="h-4 w-4 accent-[#f59723]"
                  />
                  Active
                </label>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={editBusy}
                  onClick={() => setEditing(null)}
                  className="h-10 border border-white/15 bg-black/40 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="h-10 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f] disabled:opacity-60 cursor-pointer"
                >
                  {editBusy ? 'Saving…' : 'Save Changes'}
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
              Destinations referenced by transport bookings cannot be deleted.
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
                {deleteBusy ? 'Deleting…' : 'Delete Destination'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
