'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Plus, Trash2, Truck, Users, X } from 'lucide-react';

export interface FleetVehicleRow {
  id: string;
  carrier_id?: string;
  carrier_name?: string;
  plate: string;
  capacity_kg: string;
  active: boolean;
  trip_count: number;
  queue_count: number;
}

export interface FleetDriverRow {
  id: string;
  carrier_id?: string;
  carrier_name?: string;
  driver_code: string;
  full_name: string;
  contact_ref: string;
  active: boolean;
  trip_count: number;
  queue_count: number;
}

export interface CarrierOption {
  id: string;
  name: string;
}

export function FleetMasterPanel({
  initialVehicles,
  initialDrivers,
  carriers,
  isDispatcher,
}: {
  initialVehicles: FleetVehicleRow[];
  initialDrivers: FleetDriverRow[];
  carriers: CarrierOption[];
  isDispatcher: boolean;
}) {
  const router = useRouter();
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [drivers, setDrivers] = useState(initialDrivers);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Vehicle modal
  const [vehOpen, setVehOpen] = useState(false);
  const [editingVeh, setEditingVeh] = useState<FleetVehicleRow | null>(null);
  const [plate, setPlate] = useState('');
  const [capacityT, setCapacityT] = useState('25');
  const [vehCarrierId, setVehCarrierId] = useState(carriers[0]?.id ?? '');
  const [vehBusy, setVehBusy] = useState(false);

  // Driver modal
  const [drvOpen, setDrvOpen] = useState(false);
  const [editingDrv, setEditingDrv] = useState<FleetDriverRow | null>(null);
  const [fullName, setFullName] = useState('');
  const [driverCode, setDriverCode] = useState('');
  const [contactRef, setContactRef] = useState('');
  const [drvCarrierId, setDrvCarrierId] = useState(carriers[0]?.id ?? '');
  const [drvBusy, setDrvBusy] = useState(false);

  async function refresh() {
    const [vRes, dRes] = await Promise.all([
      fetch('/api/v1/vehicles', { cache: 'no-store' }),
      fetch('/api/v1/drivers', { cache: 'no-store' }),
    ]);
    if (vRes.ok) {
      const vd = (await vRes.json()) as { items?: FleetVehicleRow[] };
      setVehicles(vd.items ?? []);
    }
    if (dRes.ok) {
      const dd = (await dRes.json()) as { items?: FleetDriverRow[] };
      setDrivers(dd.items ?? []);
    }
    router.refresh();
  }

  async function saveVehicle(e: React.FormEvent) {
    e.preventDefault();
    setVehBusy(true);
    setError(null);
    setNotice(null);
    try {
      const capacityKg = Math.round(Number(capacityT) * 1000);
      const url = editingVeh ? `/api/v1/vehicles/${editingVeh.id}` : '/api/v1/vehicles';
      const method = editingVeh ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plate,
          capacityKg,
          carrierId: isDispatcher ? undefined : vehCarrierId || carriers[0]?.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || 'Could not save vehicle.');
        return;
      }
      setNotice(editingVeh ? `Updated vehicle "${plate}".` : `Added vehicle "${plate}".`);
      setVehOpen(false);
      await refresh();
    } catch {
      setError('Network error saving vehicle.');
    } finally {
      setVehBusy(false);
    }
  }

  async function deleteVehicle(v: FleetVehicleRow) {
    if (!window.confirm(`Delete vehicle "${v.plate}"?`)) return;
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/v1/vehicles/${v.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message || 'Could not delete vehicle.');
      return;
    }
    setNotice(`Deleted vehicle "${v.plate}".`);
    await refresh();
  }

  async function saveDriver(e: React.FormEvent) {
    e.preventDefault();
    setDrvBusy(true);
    setError(null);
    setNotice(null);
    try {
      const url = editingDrv ? `/api/v1/drivers/${editingDrv.id}` : '/api/v1/drivers';
      const method = editingDrv ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          driverCode,
          contactRef,
          carrierId: isDispatcher ? undefined : drvCarrierId || carriers[0]?.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || 'Could not save driver.');
        return;
      }
      setNotice(editingDrv ? `Updated driver "${fullName}".` : `Added driver "${fullName}".`);
      setDrvOpen(false);
      await refresh();
    } catch {
      setError('Network error saving driver.');
    } finally {
      setDrvBusy(false);
    }
  }

  async function deleteDriver(d: FleetDriverRow) {
    if (!window.confirm(`Delete driver "${d.full_name}"?`)) return;
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/v1/drivers/${d.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message || 'Could not delete driver.');
      return;
    }
    setNotice(`Deleted driver "${d.full_name}".`);
    await refresh();
  }

  return (
    <div className="space-y-4">
      {notice && (
        <div className="rounded-[8px] border border-emerald-500/35 bg-[var(--success-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--success-fg)]">
          {notice}
        </div>
      )}
      {error && !vehOpen && !drvOpen && (
        <div className="rounded-[8px] border border-rose-500/35 bg-[var(--blocked-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--blocked-fg)]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Vehicles Card */}
        <div className="overflow-hidden rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)]">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
              <Truck size={14} className="text-[var(--accent)]" />
              Vehicles ({vehicles.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingVeh(null);
                setPlate('');
                setCapacityT('25');
                setVehCarrierId(carriers[0]?.id ?? '');
                setError(null);
                setVehOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-control)] bg-[var(--accent)] px-3 text-xs font-bold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Plus size={13} /> Add Vehicle
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[var(--line-soft)] text-xs">
              <thead className="bg-[var(--surface-elevated)] text-left font-bold uppercase text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-2.5">Plate</th>
                  <th className="px-3 py-2.5 text-right">Capacity</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-soft)]">
                {vehicles.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-[var(--muted)]">
                      No vehicles added yet.
                    </td>
                  </tr>
                ) : (
                  vehicles.map((v) => {
                    const inUse = v.trip_count > 0 || v.queue_count > 0;
                    return (
                      <tr key={v.id} className="hover:bg-[var(--surface-elevated)]/60">
                        <td className="px-3 py-2.5">
                          <div className="font-mono font-bold text-[var(--ink)]">{v.plate}</div>
                          {v.carrier_name && (
                            <div className="text-[10px] text-[var(--muted)]">{v.carrier_name}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--ink)]">
                          {(Number(v.capacity_kg) / 1000).toFixed(1)} t
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVeh(v);
                                setPlate(v.plate);
                                setCapacityT((Number(v.capacity_kg) / 1000).toString());
                                setVehCarrierId(v.carrier_id ?? carriers[0]?.id ?? '');
                                setError(null);
                                setVehOpen(true);
                              }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                              title="Edit vehicle"
                            >
                              <Pencil size={12} />
                            </button>
                            {!inUse && (
                              <button
                                type="button"
                                onClick={() => deleteVehicle(v)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded border border-rose-500/35 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                title="Delete vehicle"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Drivers Card */}
        <div className="overflow-hidden rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)]">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
              <Users size={14} className="text-[var(--accent)]" />
              Drivers ({drivers.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingDrv(null);
                setFullName('');
                setDriverCode('');
                setContactRef('');
                setDrvCarrierId(carriers[0]?.id ?? '');
                setError(null);
                setDrvOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-control)] bg-[var(--accent)] px-3 text-xs font-bold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Plus size={13} /> Add Driver
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[var(--line-soft)] text-xs">
              <thead className="bg-[var(--surface-elevated)] text-left font-bold uppercase text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-2.5">Driver</th>
                  <th className="px-3 py-2.5">Code</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-soft)]">
                {drivers.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-[var(--muted)]">
                      No drivers added yet.
                    </td>
                  </tr>
                ) : (
                  drivers.map((d) => {
                    const inUse = d.trip_count > 0 || d.queue_count > 0;
                    return (
                      <tr key={d.id} className="hover:bg-[var(--surface-elevated)]/60">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[var(--ink)]">{d.full_name}</div>
                          <div className="text-[10px] text-[var(--muted)]">{d.contact_ref}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[var(--muted)]">
                          {d.driver_code}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDrv(d);
                                setFullName(d.full_name);
                                setDriverCode(d.driver_code);
                                setContactRef(d.contact_ref);
                                setDrvCarrierId(d.carrier_id ?? carriers[0]?.id ?? '');
                                setError(null);
                                setDrvOpen(true);
                              }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                              title="Edit driver"
                            >
                              <Pencil size={12} />
                            </button>
                            {!inUse && (
                              <button
                                type="button"
                                onClick={() => deleteDriver(d)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded border border-rose-500/35 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                title="Delete driver"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Vehicle Modal */}
      {vehOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => !vehBusy && setVehOpen(false)}
        >
          <form
            onSubmit={saveVehicle}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[12px] border border-[var(--line)] bg-[var(--surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
              <h3 className="text-base font-bold text-[var(--ink)]">
                {editingVeh ? 'Edit Vehicle' : 'Add Vehicle'}
              </h3>
              <button
                type="button"
                onClick={() => setVehOpen(false)}
                className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3.5 px-5 py-4">
              {error && (
                <div className="rounded-[8px] border border-rose-500/35 bg-[var(--blocked-bg)] px-3 py-2 text-xs font-semibold text-[var(--blocked-fg)]">
                  {error}
                </div>
              )}
              {!isDispatcher && carriers.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">Carrier</label>
                  <select
                    value={vehCarrierId}
                    onChange={(e) => setVehCarrierId(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                  >
                    {carriers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">
                  Registration Plate
                </label>
                <input
                  value={plate}
                  onChange={(e) => setPlate(e.target.value)}
                  required
                  placeholder="OD-19-AB-5510"
                  className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm uppercase text-[var(--ink)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">
                  Capacity (tonnes)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  value={capacityT}
                  onChange={(e) => setCapacityT(e.target.value)}
                  required
                  className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--line)] bg-[var(--surface-elevated)] px-5 py-3.5">
              <button
                type="button"
                disabled={vehBusy}
                onClick={() => setVehOpen(false)}
                className="h-9 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={vehBusy}
                className="h-9 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
              >
                {vehBusy ? 'Saving…' : editingVeh ? 'Save Changes' : 'Add Vehicle'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Driver Modal */}
      {drvOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => !drvBusy && setDrvOpen(false)}
        >
          <form
            onSubmit={saveDriver}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[12px] border border-[var(--line)] bg-[var(--surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
              <h3 className="text-base font-bold text-[var(--ink)]">
                {editingDrv ? 'Edit Driver' : 'Add Driver'}
              </h3>
              <button
                type="button"
                onClick={() => setDrvOpen(false)}
                className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3.5 px-5 py-4">
              {error && (
                <div className="rounded-[8px] border border-rose-500/35 bg-[var(--blocked-bg)] px-3 py-2 text-xs font-semibold text-[var(--blocked-fg)]">
                  {error}
                </div>
              )}
              {!isDispatcher && carriers.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">Carrier</label>
                  <select
                    value={drvCarrierId}
                    onChange={(e) => setDrvCarrierId(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                  >
                    {carriers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">Full Name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder="e.g. Ramesh Pradhan"
                  className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Driver Code
                  </label>
                  <input
                    value={driverCode}
                    onChange={(e) => setDriverCode(e.target.value)}
                    placeholder="Auto if blank"
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm uppercase text-[var(--ink)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">Contact</label>
                  <input
                    value={contactRef}
                    onChange={(e) => setContactRef(e.target.value)}
                    required
                    placeholder="+91-98XXXXXXXX"
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--line)] bg-[var(--surface-elevated)] px-5 py-3.5">
              <button
                type="button"
                disabled={drvBusy}
                onClick={() => setDrvOpen(false)}
                className="h-9 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={drvBusy}
                className="h-9 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
              >
                {drvBusy ? 'Saving…' : editingDrv ? 'Save Changes' : 'Add Driver'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
