'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Pencil, Plus, Trash2, UserPlus, X } from 'lucide-react';

export interface OrgOption {
  id: string;
  name: string;
  kind: string;
  status: string;
  member_count?: number;
  site_count?: number;
  vehicle_count?: number;
  driver_count?: number;
}

export interface RoleOption {
  key: string;
  name: string;
}

export function SettingsOnboardingPanel({
  orgs: initialOrgs,
  roles,
  canManage,
}: {
  orgs: OrgOption[];
  roles: RoleOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [orgs, setOrgs] = useState<OrgOption[]>(initialOrgs);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add/Edit Organisation modal
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<OrgOption | null>(null);
  const [orgName, setOrgName] = useState('');
  const [orgKind, setOrgKind] = useState<'supplier' | 'buyer' | 'transporter' | 'authority'>('transporter');
  const [orgBusy, setOrgBusy] = useState(false);

  // Add User modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userOrgId, setUserOrgId] = useState(initialOrgs[0]?.id ?? '');
  const [userRole, setUserRole] = useState('dispatcher');
  const [driverCode, setDriverCode] = useState('');
  const [contactRef, setContactRef] = useState('');
  const [userBusy, setUserBusy] = useState(false);

  async function refreshOrgs() {
    const res = await fetch('/api/v1/organisations', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { items?: OrgOption[] };
      setOrgs(data.items ?? []);
    }
    router.refresh();
  }

  function openNewOrg() {
    setEditingOrg(null);
    setOrgName('');
    setOrgKind('transporter');
    setError(null);
    setOrgModalOpen(true);
  }

  function openEditOrg(o: OrgOption) {
    setEditingOrg(o);
    setOrgName(o.name);
    setOrgKind((o.kind as 'supplier' | 'buyer' | 'transporter' | 'authority') || 'transporter');
    setError(null);
    setOrgModalOpen(true);
  }

  async function saveOrg(e: React.FormEvent) {
    e.preventDefault();
    setOrgBusy(true);
    setError(null);
    setNotice(null);
    try {
      const url = editingOrg ? `/api/v1/organisations/${editingOrg.id}` : '/api/v1/organisations';
      const method = editingOrg ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: orgName, kind: orgKind }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || 'Could not save organisation.');
        return;
      }
      setNotice(editingOrg ? `Updated "${orgName}".` : `Added organisation "${orgName}".`);
      setOrgModalOpen(false);
      await refreshOrgs();
    } catch {
      setError('Network error saving organisation.');
    } finally {
      setOrgBusy(false);
    }
  }

  async function deleteOrg(o: OrgOption) {
    if (!window.confirm(`Delete organisation "${o.name}"?`)) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/organisations/${o.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || 'Could not delete organisation.');
        return;
      }
      setNotice(`Deleted "${o.name}".`);
      await refreshOrgs();
    } catch {
      setError('Network error deleting organisation.');
    }
  }

  async function saveUser(e: React.FormEvent) {
    e.preventDefault();
    setUserBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: userName,
          email: userEmail,
          orgId: userOrgId || orgs[0]?.id,
          role: userRole,
          driverCode: userRole === 'driver' ? driverCode : undefined,
          contactRef: userRole === 'driver' ? contactRef : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || 'Could not add user.');
        return;
      }
      setNotice(
        `Added ${userName} (${userRole.replaceAll('_', ' ')}) — login password uses the pilot default.`,
      );
      setUserName('');
      setUserEmail('');
      setDriverCode('');
      setContactRef('');
      setUserModalOpen(false);
      await refreshOrgs();
    } catch {
      setError('Network error creating user.');
    } finally {
      setUserBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
              <Building2 size={16} className="text-[var(--accent)]" />
              Organisations & Onboarding
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Add suppliers, buyers, transporters/carriers, and users for any role.
            </p>
          </div>
          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openNewOrg}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
              >
                <Plus size={14} /> Add Organisation
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setUserOrgId(orgs[0]?.id ?? '');
                  setUserModalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-3.5 text-xs font-bold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                <UserPlus size={14} /> Add User / Driver
              </button>
            </div>
          )}
        </div>

        {notice && (
          <div className="rounded-[8px] border border-emerald-500/35 bg-[var(--success-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--success-fg)]">
            {notice}
          </div>
        )}
        {error && !orgModalOpen && !userModalOpen && (
          <div className="rounded-[8px] border border-rose-500/35 bg-[var(--blocked-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--blocked-fg)]">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[var(--line-soft)] text-xs">
            <thead className="bg-[var(--surface-elevated)] text-left font-bold uppercase tracking-wider text-[var(--muted)]">
              <tr>
                <th className="px-3 py-2.5">Organisation</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5 text-right">Members</th>
                <th className="px-3 py-2.5 text-right">Sites</th>
                <th className="px-3 py-2.5 text-right">Fleet</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line-soft)]">
              {orgs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-[var(--muted)]">
                    No organisations found.
                  </td>
                </tr>
              ) : (
                orgs.map((o) => {
                  const totalLinks =
                    (o.member_count ?? 0) +
                    (o.site_count ?? 0) +
                    (o.vehicle_count ?? 0) +
                    (o.driver_count ?? 0);
                  return (
                    <tr key={o.id} className="hover:bg-[var(--surface-elevated)]/60">
                      <td className="px-3 py-2.5 font-semibold text-[var(--ink)]">{o.name}</td>
                      <td className="px-3 py-2.5 uppercase font-mono text-[11px] text-[var(--muted)]">
                        {o.kind}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--ink)]">
                        {o.member_count ?? 0}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--ink)]">
                        {o.site_count ?? 0}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--ink)]">
                        {(o.vehicle_count ?? 0) + (o.driver_count ?? 0)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {canManage && (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditOrg(o)}
                              title="Edit organisation"
                              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                            >
                              <Pencil size={12} />
                            </button>
                            {totalLinks === 0 && (
                              <button
                                type="button"
                                onClick={() => deleteOrg(o)}
                                title="Delete organisation"
                                className="inline-flex h-7 w-7 items-center justify-center rounded border border-rose-500/35 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Organisation Modal */}
      {orgModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => !orgBusy && setOrgModalOpen(false)}
        >
          <form
            onSubmit={saveOrg}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[12px] border border-[var(--line)] bg-[var(--surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
              <h3 className="text-base font-bold text-[var(--ink)]">
                {editingOrg ? 'Edit Organisation' : 'Add Organisation'}
              </h3>
              <button
                type="button"
                onClick={() => setOrgModalOpen(false)}
                className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-4 px-5 py-4">
              {error && (
                <div className="rounded-[8px] border border-rose-500/35 bg-[var(--blocked-bg)] px-3 py-2 text-xs font-semibold text-[var(--blocked-fg)]">
                  {error}
                </div>
              )}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">Name</label>
                <input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  required
                  placeholder="e.g. Kalinga Fleet Logistics"
                  className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">Type</label>
                <select
                  value={orgKind}
                  onChange={(e) =>
                    setOrgKind(
                      e.target.value as 'supplier' | 'buyer' | 'transporter' | 'authority',
                    )
                  }
                  className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                >
                  <option value="transporter">Transporter / Carrier</option>
                  <option value="buyer">Buyer</option>
                  <option value="supplier">Supplier</option>
                  <option value="authority">Authority / Association</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--line)] bg-[var(--surface-elevated)] px-5 py-3.5">
              <button
                type="button"
                disabled={orgBusy}
                onClick={() => setOrgModalOpen(false)}
                className="h-9 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={orgBusy}
                className="h-9 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
              >
                {orgBusy ? 'Saving…' : editingOrg ? 'Save Changes' : 'Add Organisation'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add User / Dispatcher / Driver Modal */}
      {userModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => !userBusy && setUserModalOpen(false)}
        >
          <form
            onSubmit={saveUser}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[12px] border border-[var(--line)] bg-[var(--surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[var(--ink)]">Add User / Driver</h3>
                <p className="text-xs text-[var(--muted)]">
                  Selecting role Driver automatically creates their linked driver profile.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">Full Name</label>
                  <input
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    required
                    placeholder="e.g. Ramesh Pradhan"
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">Email</label>
                  <input
                    type="email"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    required
                    placeholder="name@company.com"
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Organisation
                  </label>
                  <select
                    value={userOrgId}
                    onChange={(e) => setUserOrgId(e.target.value)}
                    required
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                  >
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.kind})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink)]">Role</label>
                  <select
                    value={userRole}
                    onChange={(e) => setUserRole(e.target.value)}
                    required
                    className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                  >
                    {roles.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {userRole === 'driver' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-[var(--line-soft)] pt-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      Driver Code (optional)
                    </label>
                    <input
                      value={driverCode}
                      onChange={(e) => setDriverCode(e.target.value)}
                      placeholder="Auto-generated if blank"
                      className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      Phone / Contact Ref
                    </label>
                    <input
                      value={contactRef}
                      onChange={(e) => setContactRef(e.target.value)}
                      placeholder="+91-98XXXXXXXX"
                      className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)]"
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--line)] bg-[var(--surface-elevated)] px-5 py-3.5">
              <button
                type="button"
                disabled={userBusy}
                onClick={() => setUserModalOpen(false)}
                className="h-9 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={userBusy}
                className="h-9 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
              >
                {userBusy ? 'Adding…' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
