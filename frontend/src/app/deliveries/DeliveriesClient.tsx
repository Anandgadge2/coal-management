'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, RefreshCw, Eye } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { DataTable, type ColumnDef } from '@/components/DataTable';
import { RecordDetailModal } from '@/components/RecordDetailModal';
import { StatusBadge } from '@/components/StatusBadge';
import type { ActorSession } from '@/server/auth';

interface DeliveryRow {
  id: string;
  trip_code: string;
  plate_no: string;
  expected_kg: string;
  received_kg: string;
  state: string;
  discrepancy_reason: string | null;
  arrived_at: string;
}

function stateTone(state: string): 'success' | 'caution' | 'blocked' | 'neutral' {
  if (state === 'delivered' || state === 'accepted') return 'success';
  if (state === 'disputed') return 'blocked';
  if (state === 'awaiting_receipt') return 'caution';
  return 'neutral';
}

function formatState(state: string): string {
  return state.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function DeliveriesClient({ actor }: { actor: ActorSession }) {
  const [items, setItems] = useState<DeliveryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<DeliveryRow | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/deliveries');
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load deliveries.');
      setItems(data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load deliveries.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function decide(id: string, action: 'accept' | 'dispute') {
    const reason =
      action === 'dispute'
        ? window.prompt('Enter shortage/discrepancy reason:')
        : undefined;
    if (action === 'dispute' && !reason?.trim()) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/deliveries/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, discrepancyReason: reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Action failed.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update delivery.');
    } finally {
      setBusyId(null);
    }
  }

  const canDecide = ['buyer', 'supervisor', 'administrator'].includes(
    actor.membership.role,
  );

  const columns = useMemo<ColumnDef<DeliveryRow>[]>(
    () => [
      {
        key: 'trip_code',
        label: 'Trip ID',
        sortValue: (r) => r.trip_code,
        render: (r) => (
          <button
            type="button"
            onClick={() => setSelected(r)}
            className="font-mono font-bold text-[#f59723] hover:underline cursor-pointer"
          >
            {r.trip_code}
          </button>
        ),
      },
      {
        key: 'plate_no',
        label: 'Vehicle',
        sortValue: (r) => r.plate_no,
        render: (r) => (
          <span className="font-medium text-slate-900">{r.plate_no}</span>
        ),
      },
      {
        key: 'expected_kg',
        label: 'Expected',
        align: 'right',
        sortValue: (r) => Number(r.expected_kg),
        render: (r) => (
          <span className="font-mono tabular-nums text-slate-800">
            {(Number(r.expected_kg) / 1000).toFixed(3)} t
          </span>
        ),
      },
      {
        key: 'received_kg',
        label: 'Received',
        align: 'right',
        sortValue: (r) => Number(r.received_kg),
        render: (r) => (
          <span className="font-mono font-semibold tabular-nums text-slate-900">
            {(Number(r.received_kg) / 1000).toFixed(3)} t
          </span>
        ),
      },
      {
        key: 'state',
        label: 'State',
        align: 'center',
        sortValue: (r) => r.state,
        render: (r) => (
          <StatusBadge label={formatState(r.state)} tone={stateTone(r.state)} />
        ),
      },
      {
        key: 'discrepancy_reason',
        label: 'Reason / Note',
        render: (r) => (
          <span className="text-xs text-slate-600">
            {r.discrepancy_reason || '—'}
          </span>
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'right',
        render: (r) => (
          <div className="inline-flex items-center justify-end gap-2">
            {canDecide && r.state === 'awaiting_receipt' && (
              <>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void decide(r.id, 'accept')}
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 size={13} /> Accept
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void decide(r.id, 'dispute')}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                >
                  <AlertTriangle size={13} /> Dispute
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setSelected(r)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723] cursor-pointer"
            >
              <Eye size={13} /> View
            </button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canDecide, busyId],
  );

  const selectedVarianceTonnes = selected
    ? (Number(selected.received_kg) - Number(selected.expected_kg)) / 1000
    : 0;

  return (
    <AppShell
      actor={actor}
      title="Incoming Deliveries & Disputes"
      subtitle="Independent destination confirmation. Short receipts open disputes without modifying posted mine lift."
      action={
        <button
          type="button"
          onClick={load}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      }
    >
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <DataTable
        rows={items}
        columns={columns}
        rowKey={(r) => r.id}
        srNoLabel="Sr. No."
        pageSize={10}
        emptyMessage={
          loading
            ? 'Loading deliveries…'
            : 'No delivery arrivals awaiting confirmation.'
        }
      />

      <RecordDetailModal
        open={selected !== null}
        title={selected ? `${selected.trip_code} · ${selected.plate_no}` : ''}
        subtitle={
          selected
            ? `Arrived ${new Date(selected.arrived_at).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
              })}`
            : undefined
        }
        badge={
          selected ? (
            <StatusBadge
              label={formatState(selected.state)}
              tone={stateTone(selected.state)}
            />
          ) : undefined
        }
        onClose={() => setSelected(null)}
        fields={
          selected
            ? [
                {
                  label: 'Delivery ID',
                  value: selected.id,
                  mono: true,
                  fullWidth: true,
                },
                { label: 'Trip ID', value: selected.trip_code, mono: true },
                { label: 'Vehicle Plate', value: selected.plate_no, mono: true },
                {
                  label: 'Expected Quantity',
                  value: `${(Number(selected.expected_kg) / 1000).toFixed(3)} t`,
                  mono: true,
                },
                {
                  label: 'Received Quantity',
                  value: `${(Number(selected.received_kg) / 1000).toFixed(3)} t`,
                  mono: true,
                },
                {
                  label: 'Variance',
                  value: `${selectedVarianceTonnes >= 0 ? '+' : ''}${selectedVarianceTonnes.toFixed(3)} t`,
                  mono: true,
                },
                {
                  label: 'Arrived At',
                  value: new Date(selected.arrived_at).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  }),
                  mono: true,
                },
                {
                  label: 'Reason / Note',
                  value: selected.discrepancy_reason || '—',
                  fullWidth: true,
                },
              ]
            : []
        }
      />
    </AppShell>
  );
}
