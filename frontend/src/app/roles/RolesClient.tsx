'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Plus,
  Save,
  Trash2,
  Users,
  Lock,
  CheckCircle2,
  AlertCircle,
  X,
  KeyRound,
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import {
  ROLE_GROUPS,
  ROLE_HOME_OPTIONS,
  getMainRoleCategory,
  slugifyRoleKey,
} from '@/domain/rbac';

export interface RoleItem {
  key: string;
  name: string;
  description: string;
  homePath: string;
  isSystem: boolean;
  memberCount: number;
  permissions: string[];
}

export interface PermissionItem {
  key: string;
  module: string;
  label: string;
  description: string;
}

export interface MemberItem {
  id: string;
  displayName: string;
  email: string;
  orgName: string;
  role: string;
  active: boolean;
}

export function RolesClient({
  initialRoles,
  permissions,
  initialMembers,
}: {
  initialRoles: RoleItem[];
  permissions: PermissionItem[];
  initialMembers: MemberItem[];
}) {
  const router = useRouter();
  const [roles, setRoles] = useState<RoleItem[]>(initialRoles);
  const [members, setMembers] = useState<MemberItem[]>(initialMembers);
  const [selectedKey, setSelectedKey] = useState<string>(initialRoles[0]?.key ?? '');
  const [tab, setTab] = useState<'matrix' | 'assignments'>('matrix');

  const selectedRole = useMemo(
    () => roles.find((r) => r.key === selectedKey) ?? roles[0] ?? null,
    [roles, selectedKey],
  );

  const [editName, setEditName] = useState(selectedRole?.name ?? '');
  const [editDesc, setEditDesc] = useState(selectedRole?.description ?? '');
  const [editHome, setEditHome] = useState(selectedRole?.homePath ?? '/profile');
  const [editPerms, setEditPerms] = useState<string[]>(selectedRole?.permissions ?? []);

  const [saving, setSaving] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newHome, setNewHome] = useState('/reports');
  const [newPerms, setNewPerms] = useState<string[]>(['reports.view', 'schedule.view']);

  const groupedPermissions = useMemo(() => {
    const map = new Map<string, PermissionItem[]>();
    for (const p of permissions) {
      const list = map.get(p.module) ?? [];
      list.push(p);
      map.set(p.module, list);
    }
    return Array.from(map.entries());
  }, [permissions]);

  function selectRole(role: RoleItem) {
    setSelectedKey(role.key);
    setEditName(role.name);
    setEditDesc(role.description);
    setEditHome(role.homePath);
    setEditPerms(role.permissions);
    setNotice(null);
    setError(null);
  }

  function togglePerm(permKey: string) {
    if (selectedRole?.key === 'administrator' && permKey === 'roles.manage') return;
    setEditPerms((prev) =>
      prev.includes(permKey) ? prev.filter((k) => k !== permKey) : [...prev, permKey],
    );
  }

  function toggleModuleAll(modulePerms: PermissionItem[]) {
    const keys = modulePerms.map((p) => p.key);
    const allSelected = keys.every((k) => editPerms.includes(k));
    if (allSelected) {
      setEditPerms((prev) =>
        prev.filter((k) => {
          if (selectedRole?.key === 'administrator' && k === 'roles.manage') return true;
          return !keys.includes(k);
        }),
      );
    } else {
      setEditPerms((prev) => Array.from(new Set([...prev, ...keys])));
    }
  }

  const isDirty = useMemo(() => {
    if (!selectedRole) return false;
    if (editName !== selectedRole.name) return true;
    if (editDesc !== selectedRole.description) return true;
    if (editHome !== selectedRole.homePath) return true;
    const a = [...editPerms].sort().join(',');
    const b = [...selectedRole.permissions].sort().join(',');
    return a !== b;
  }, [selectedRole, editName, editDesc, editHome, editPerms]);

  async function handleSaveRole() {
    if (!selectedRole) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/v1/roles/${encodeURIComponent(selectedRole.key)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim(),
          homePath: editHome,
          permissions: editPerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not update role.');
        return;
      }
      setRoles((prev) =>
        prev.map((r) =>
          r.key === selectedRole.key
            ? {
                ...r,
                name: data.role.name,
                description: data.role.description,
                homePath: data.role.homePath,
                permissions: data.role.permissions,
              }
            : r,
        ),
      );
      setEditPerms(data.role.permissions);
      setNotice(`Saved "${data.role.name}" with ${data.role.permissions.length} permission(s).`);
      router.refresh();
    } catch {
      setError('Network error while saving role.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/v1/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          key: newKey.trim() || slugifyRoleKey(newName),
          description: newDesc.trim(),
          homePath: newHome,
          permissions: newPerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not create role.');
        return;
      }
      const created: RoleItem = data.role;
      setRoles((prev) => [...prev, created]);
      selectRole(created);
      setShowCreate(false);
      setNewName('');
      setNewKey('');
      setNewDesc('');
      setNewPerms(['reports.view', 'schedule.view']);
      setNotice(`Created custom role "${created.name}". You can now assign users to it.`);
      router.refresh();
    } catch {
      setError('Network error while creating role.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRole(role: RoleItem) {
    if (role.isSystem) return;
    if (!window.confirm(`Delete custom role "${role.name}"? This cannot be undone.`)) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/v1/roles/${encodeURIComponent(role.key)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not delete role.');
        return;
      }
      const remaining = roles.filter((r) => r.key !== role.key);
      setRoles(remaining);
      if (remaining[0]) selectRole(remaining[0]);
      setNotice(`Deleted custom role "${role.name}".`);
      router.refresh();
    } catch {
      setError('Network error while deleting role.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignRole(member: MemberItem, nextRoleKey: string) {
    setAssigningId(member.id);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/v1/memberships/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ membershipId: member.id, role: nextRoleKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not reassign role.');
        return;
      }
      const prevRole = member.role;
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, role: nextRoleKey } : m)),
      );
      setRoles((prev) =>
        prev.map((r) => {
          if (r.key === prevRole && r.key !== nextRoleKey) {
            return { ...r, memberCount: Math.max(0, r.memberCount - 1) };
          }
          if (r.key === nextRoleKey && prevRole !== nextRoleKey) {
            return { ...r, memberCount: r.memberCount + 1 };
          }
          return r;
        }),
      );
      setNotice(`Assigned ${member.displayName} to "${data.roleName}".`);
      router.refresh();
    } catch {
      setError('Network error while assigning role.');
    } finally {
      setAssigningId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top KPI summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 flex items-center gap-4 shadow-[var(--shadow)]">
          <span className="tile">
            <ShieldCheck size={20} />
          </span>
          <div>
            <p className="text-xs text-[var(--muted)]">Active roles</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
              {roles.length}{' '}
              <span className="text-xs font-medium text-[var(--muted)]">
                ({roles.filter((r) => !r.isSystem).length} custom)
              </span>
            </p>
          </div>
        </div>
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 flex items-center gap-4 shadow-[var(--shadow)]">
          <span className="tile" style={{ background: '#e9f2ff', color: '#2862ad' }}>
            <KeyRound size={20} />
          </span>
          <div>
            <p className="text-xs text-[var(--muted)]">Permission keys</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
              {permissions.length}
            </p>
          </div>
        </div>
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 flex items-center gap-4 shadow-[var(--shadow)]">
          <span className="tile" style={{ background: '#fff3da', color: '#ab6003' }}>
            <Users size={20} />
          </span>
          <div>
            <p className="text-xs text-[var(--muted)]">Assigned users</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
              {members.filter((m) => m.active).length}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs + Create CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-1 shadow-[var(--shadow)]">
          <button
            type="button"
            onClick={() => setTab('matrix')}
            className={`min-h-[38px] rounded-[7px] px-4 text-sm font-semibold transition ${
              tab === 'matrix'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            Role matrix
          </button>
          <button
            type="button"
            onClick={() => setTab('assignments')}
            className={`min-h-[38px] rounded-[7px] px-4 text-sm font-semibold transition ${
              tab === 'assignments'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            User assignments
          </button>
        </div>

        <button
          type="button"
          className="primary"
          onClick={() => {
            setShowCreate((v) => !v);
            setNotice(null);
            setError(null);
          }}
        >
          {showCreate ? <X size={16} /> : <Plus size={16} />}
          {showCreate ? 'Close form' : 'New custom role'}
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[12px] border border-[#bbf7d0] bg-[#dcfce7] px-4 py-3 text-sm text-[#14532d]"
        >
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[12px] border border-[#f8cecc] bg-[var(--blocked-bg)] px-4 py-3 text-sm text-[var(--blocked-fg)]"
        >
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Create Custom Role Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateRole}
          className="rounded-[var(--radius)] border border-[var(--accent)]/40 bg-[var(--surface)] p-6 space-y-5 shadow-[var(--shadow)]"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-[var(--ink)]">Create custom role</h2>
              <p className="text-xs text-[var(--muted)]">
                Define a new role key, default workspace page, and starting permissions.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1.5 text-xs font-medium text-[var(--ink)]">
              Role display name
              <input
                type="text"
                required
                placeholder="e.g. Safety Auditor"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setNewKey(slugifyRoleKey(e.target.value));
                }}
                className="w-full min-h-[42px] rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-3 text-sm"
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-[var(--ink)]">
              Role key (unique slug)
              <input
                type="text"
                required
                placeholder="safety_auditor"
                value={newKey}
                onChange={(e) => setNewKey(slugifyRoleKey(e.target.value))}
                className="w-full min-h-[42px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm font-mono"
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-[var(--ink)]">
              Default landing page
              <select
                value={newHome}
                onChange={(e) => setNewHome(e.target.value)}
                className="w-full min-h-[42px] rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-3 text-sm"
              >
                {ROLE_HOME_OPTIONS.map((opt) => (
                  <option key={opt.path} value={opt.path}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5 text-xs font-medium text-[var(--ink)]">
            Description
            <input
              type="text"
              placeholder="Briefly describe what this role is responsible for."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full min-h-[42px] rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-3 text-sm"
            />
          </label>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--ink)]">
              Initial permissions ({newPerms.length} selected)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {permissions.map((p) => {
                const checked = newPerms.includes(p.key);
                return (
                  <label
                    key={p.key}
                    className={`flex items-start gap-2.5 rounded-[10px] border p-2.5 text-xs cursor-pointer ${
                      checked
                        ? 'border-[var(--accent)] bg-[var(--tint)]/50'
                        : 'border-[var(--line-soft)] bg-white hover:bg-[var(--canvas)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setNewPerms((prev) =>
                          prev.includes(p.key)
                            ? prev.filter((k) => k !== p.key)
                            : [...prev, p.key],
                        )
                      }
                      className="mt-0.5 accent-[var(--accent)]"
                    />
                    <span>
                      <strong className="block text-[var(--ink)]">{p.label}</strong>
                      <span className="text-[var(--muted)] font-mono text-[11px]">{p.key}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className="primary">
              <Plus size={16} />
              {saving ? 'Creating…' : 'Create role'}
            </button>
          </div>
        </form>
      )}

      {tab === 'matrix' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Role List Grouped by 5 Main Roles */}
          <aside className="lg:col-span-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden shadow-[var(--shadow)]">
            <div className="px-5 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--ink)]">Roles ({roles.length})</h2>
              <span className="text-[11px] text-[var(--muted)]">Grouped by tenant</span>
            </div>
            <div>
              {[
                ...ROLE_GROUPS.map((g) => ({
                  id: g.id,
                  label: g.label,
                  items: roles.filter((r) => getMainRoleCategory(r.key) === g.id),
                })),
                {
                  id: 'custom',
                  label: 'Custom Dynamic Roles',
                  items: roles.filter((r) => getMainRoleCategory(r.key) === 'custom'),
                },
              ]
                .filter((g) => g.items.length > 0)
                .map((group) => (
                  <div key={group.id}>
                    <div className="px-5 py-2 bg-[var(--canvas)] border-y border-[var(--line-soft)] text-[10px] font-bold uppercase tracking-[0.16em] text-[#f59723]">
                      {group.label} ({group.items.length})
                    </div>
                    <div className="divide-y divide-[var(--line-soft)]">
                      {group.items.map((r) => {
                        const active = selectedRole?.key === r.key;
                        return (
                          <button
                            key={r.key}
                            type="button"
                            onClick={() => selectRole(r)}
                            className={`w-full text-left px-5 py-3.5 transition flex items-start justify-between gap-3 cursor-pointer ${
                              active
                                ? 'bg-[var(--tint)]/60 border-l-4 border-[var(--accent)]'
                                : 'hover:bg-[var(--canvas)] border-l-4 border-transparent'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <strong className="text-sm font-semibold text-[var(--ink)]">
                                  {r.name}
                                </strong>
                                {r.isSystem ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                                    <Lock size={10} /> System
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded-full bg-[#fff3da] px-2 py-0.5 text-[10px] font-semibold text-[#864500]">
                                    Custom
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] font-mono text-[var(--muted)] truncate">
                                {r.key}
                              </p>
                              <p className="mt-1 text-xs text-[var(--muted)]">
                                {r.permissions.length} permissions · {r.memberCount} user
                                {r.memberCount === 1 ? '' : 's'}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          </aside>

          {/* Selected Role Editor & Permission Matrix */}
          {selectedRole && (
            <section className="lg:col-span-8 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden shadow-[var(--shadow)]">
              <div className="p-6 border-b border-[var(--line-soft)] space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-bold text-[var(--ink)]">{selectedRole.name}</h2>
                      <StatusBadge
                        label={selectedRole.isSystem ? 'System role' : 'Custom role'}
                        tone={selectedRole.isSystem ? 'neutral' : 'caution'}
                      />
                    </div>
                    <p className="text-xs font-mono text-[var(--muted)] mt-0.5">
                      Key: {selectedRole.key} · {selectedRole.memberCount} assigned user
                      {selectedRole.memberCount === 1 ? '' : 's'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {!selectedRole.isSystem && (
                      <button
                        type="button"
                        disabled={saving || selectedRole.memberCount > 0}
                        title={
                          selectedRole.memberCount > 0
                            ? 'Reassign members before deleting this role'
                            : 'Delete custom role'
                        }
                        onClick={() => void handleDeleteRole(selectedRole)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-xs font-semibold text-[var(--blocked-fg)] hover:bg-[var(--blocked-bg)] disabled:opacity-40"
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving || !isDirty}
                      onClick={() => void handleSaveRole()}
                      className="primary"
                    >
                      <Save size={15} />
                      {saving ? 'Saving…' : isDirty ? 'Save changes' : 'Saved'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1 text-xs font-medium text-[var(--ink)]">
                    Display name
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-3 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium text-[var(--ink)]">
                    Default workspace home
                    <select
                      value={editHome}
                      onChange={(e) => setEditHome(e.target.value)}
                      className="w-full min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-3 text-sm"
                    >
                      {ROLE_HOME_OPTIONS.map((opt) => (
                        <option key={opt.path} value={opt.path}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1 text-xs font-medium text-[var(--ink)]">
                  Role description
                  <input
                    type="text"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-3 text-sm"
                  />
                </label>
              </div>

              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--ink)]">
                    Permissions matrix ({editPerms.length} / {permissions.length} enabled)
                  </h3>
                  {isDirty && (
                    <span className="text-xs font-semibold text-[var(--caution-fg)]">
                      Unsaved changes
                    </span>
                  )}
                </div>

                {groupedPermissions.map(([moduleName, modPerms]) => {
                  const selectedInMod = modPerms.filter((p) => editPerms.includes(p.key)).length;
                  const allInMod = selectedInMod === modPerms.length;
                  return (
                    <div
                      key={moduleName}
                      className="rounded-[12px] border border-[var(--line-soft)] overflow-hidden"
                    >
                      <div className="px-4 py-2.5 bg-[var(--canvas)]/70 border-b border-[var(--line-soft)] flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--ink)]">
                          {moduleName}{' '}
                          <span className="font-normal text-[var(--muted)]">
                            ({selectedInMod}/{modPerms.length})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleModuleAll(modPerms)}
                          className="text-xs font-semibold text-[var(--accent)] hover:underline"
                        >
                          {allInMod ? 'Clear module' : 'Select all'}
                        </button>
                      </div>
                      <div className="divide-y divide-[var(--line-soft)]">
                        {modPerms.map((p) => {
                          const checked = editPerms.includes(p.key);
                          const locked =
                            selectedRole.key === 'administrator' && p.key === 'roles.manage';
                          return (
                            <label
                              key={p.key}
                              className={`flex items-start gap-3 px-4 py-3 text-sm ${
                                locked
                                  ? 'bg-[var(--canvas)]/40 cursor-not-allowed'
                                  : 'cursor-pointer hover:bg-[var(--canvas)]/40'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={locked}
                                onChange={() => togglePerm(p.key)}
                                className="mt-1 size-4 accent-[var(--accent)]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-[var(--ink)]">
                                    {p.label}
                                  </span>
                                  <code className="rounded bg-[var(--canvas)] px-1.5 py-0.5 text-[11px] text-[var(--muted)]">
                                    {p.key}
                                  </code>
                                  {locked && (
                                    <span className="text-[10px] font-semibold text-[var(--muted)]">
                                      (Required)
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[var(--muted)] mt-0.5">
                                  {p.description}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        <section className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden shadow-[var(--shadow)]">
          <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)]">
                User role assignments
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Assign any active user to a system or custom role. Changes apply immediately on next request.
              </p>
            </div>
            <span className="text-xs text-[var(--muted)]">{members.length} members</span>
          </div>
          <div className="divide-y divide-[var(--line-soft)]">
            {members.map((m) => (
              <div
                key={m.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--ink)]">{m.displayName}</span>
                    <StatusBadge
                      label={m.active ? 'Active' : 'Revoked'}
                      tone={m.active ? 'success' : 'blocked'}
                    />
                  </div>
                  <p className="text-xs text-[var(--muted)]">
                    {m.email} · {m.orgName}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Role for ${m.displayName}`}
                    disabled={assigningId === m.id}
                    value={m.role}
                    onChange={(e) => void handleAssignRole(m, e.target.value)}
                    className="min-h-[40px] rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-3 text-sm font-medium text-[var(--ink)]"
                  >
                    {roles.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.name} {!r.isSystem ? '(Custom)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
