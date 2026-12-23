'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { QrCode, Ban } from 'lucide-react';
import { QuantityField } from '@/components/QuantityField';
import { StatusBadge } from '@/components/StatusBadge';
import { formatTonnes, parseTonnesToKg } from '@/domain/format';

interface TripRow {
  id: string;
  plate: string;
  driverName: string;
  driverCode: string;
  siteName: string;
  plannedKg: number;
  serviceDay: string;
  state: string;
  passId: string | null;
  shortRef: string | null;
  passRevoked: boolean;
  passConsumed: boolean;
}

export function FleetClient({
  today,
  nominations,
  vehicles,
  drivers,
  initialTrips,
}: {
  today: string;
  nominations: Array<{ id: string; allocationId: string; label: string }>;
  vehicles: Array<{ id: string; plate: string; capacityKg: number }>;
  drivers: Array<{ id: string; name: string; code: string }>;
  initialTrips: TripRow[];
}) {
  const router = useRouter();
  const [trips, setTrips] = useState(initialTrips);
  const [nominationId, setNominationId] = useState(nominations[0]?.id ?? '');
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? '');
  const [driverId, setDriverId] = useState(drivers[0]?.id ?? '');
  const [serviceDay, setServiceDay] = useState(today);
  const [tonnes, setTonnes] = useState('10');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleCreateTrip(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const parsed = parseTonnesToKg(tonnes);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/v1/trips', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({
          nominationId,
          vehicleId,
          driverId,
          serviceDay,
          plannedKg: parsed.kg,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not assign trip.');
        return;
      }
      setNotice('Trip assigned. Issue a pass to share with the driver.');
      router.refresh();
      window.location.reload();
    } catch {
      setError('Network error assigning trip.');
    } finally {
      setSaving(false);
    }
  }

  async function handleIssuePass(tripId: string) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/trips/${tripId}/pass`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not issue pass.');
        return;
      }
      setTrips((prev) =>
        prev.map((t) =>
          t.id === tripId
            ? {
                ...t,
                state: 'pass_issued',
                passId: data.passId,
                shortRef: data.shortRef,
                passRevoked: false,
                passConsumed: false,
              }
            : t,
        ),
      );
      setNotice(`Pass ${data.shortRef} issued. Driver can now present QR at the gate.`);
      router.refresh();
    } catch {
      setError('Network error issuing pass.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRevokePass(passId: string) {
    const reason = window.prompt('Reason for revoking pass (e.g. Truck breakdown before entry):');
    if (!reason || reason.trim().length < 3) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/passes/${passId}/revoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not revoke pass.');
        return;
      }
      setTrips((prev) =>
        prev.map((t) =>
          t.passId === passId ? { ...t, state: 'cancelled', passRevoked: true } : t,
        ),
      );
      setNotice('Pass revoked and trip cancelled. You may now assign another vehicle.');
      router.refresh();
    } catch {
      setError('Network error revoking pass.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {notice ? (
        <div role="status" className="rounded-[12px] border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-3 text-sm text-[#14532D]">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="rounded-[12px] border border-[#F8CECC] bg-[var(--blocked-bg)] px-4 py-3 text-sm text-[var(--blocked-fg)]">
          {error}
        </div>
      ) : null}

      <form
        onSubmit={handleCreateTrip}
        className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-[var(--ink)]">Assign truck &amp; driver</h2>
        {nominations.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            No active buyer nominations found for your fleet yet.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <label htmlFor="trip-nom" className="block text-xs font-medium text-[var(--ink)]">
                  Allocation nomination
                </label>
                <select
                  id="trip-nom"
                  value={nominationId}
                  onChange={(e) => setNominationId(e.target.value)}
                  className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
                >
                  {nominations.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="trip-veh" className="block text-xs font-medium text-[var(--ink)]">
                  Truck plate
                </label>
                <select
                  id="trip-veh"
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} (max {formatTonnes(v.capacityKg)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="trip-drv" className="block text-xs font-medium text-[var(--ink)]">
                  Driver
                </label>
                <select
                  id="trip-drv"
                  value={driverId}
                  onChange={(e) => setDriverId(e.target.value)}
                  className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
                >
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
              <QuantityField
                label="Planned load"
                value={tonnes}
                onChange={setTonnes}
                required
              />
              <div className="space-y-1.5">
                <label htmlFor="trip-day" className="block text-xs font-medium text-[var(--ink)]">
                  Service day (IST)
                </label>
                <input
                  id="trip-day"
                  type="date"
                  value={serviceDay}
                  onChange={(e) => setServiceDay(e.target.value)}
                  className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--accent)] px-5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {saving ? 'Assigning...' : 'Assign trip'}
              </button>
            </div>
          </>
        )}
      </form>

      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">Fleet trips &amp; passes</h2>
          <span className="text-xs text-[var(--muted)]">{trips.length} trips</span>
        </div>

        <div className="divide-y divide-[var(--line-soft)]">
          {trips.map((t) => (
            <div
              key={t.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold tracking-wide text-[var(--ink)]">
                    {t.plate}
                  </span>
                  <StatusBadge
                    label={t.state.replace('_', ' ')}
                    tone={
                      t.state === 'completed'
                        ? 'success'
                        : t.state === 'pass_issued' || t.state === 'admitted'
                          ? 'accent'
                          : t.state === 'cancelled' || t.state === 'exception'
                            ? 'blocked'
                            : 'neutral'
                    }
                  />
                  {t.shortRef && !t.passRevoked ? (
                    <span className="rounded bg-[var(--canvas)] px-2 py-0.5 text-xs font-mono font-semibold text-[var(--ink)]">
                      {t.shortRef}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-[var(--muted)]">
                  Driver: {t.driverName} ({t.driverCode}) · {t.siteName} · {t.serviceDay} ·{' '}
                  {formatTonnes(t.plannedKg)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(t.state === 'assigned' || t.state === 'pass_issued') && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleIssuePass(t.id)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-3.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>{t.passId ? 'Reissue pass' : 'Issue pass'}</span>
                  </button>
                )}
                {t.passId && !t.passRevoked && !t.passConsumed && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleRevokePass(t.passId!)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] px-3.5 text-xs font-medium text-[var(--blocked-fg)] hover:bg-[var(--blocked-bg)] disabled:opacity-50"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    <span>Revoke</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
