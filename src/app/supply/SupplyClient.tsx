'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Send } from 'lucide-react';
import { QuantityField } from '@/components/QuantityField';
import { StatusBadge } from '@/components/StatusBadge';
import { formatTonnes, parseTonnesToKg } from '@/domain/format';

interface ListingItem {
  id: string;
  siteId: string;
  siteName: string;
  grade: string;
  openAt: string;
  closeAt: string;
  startDay: string;
  endDay: string;
  totalKg: number;
  approvedKg: number;
  status: string;
  policyVersion: string;
  version: number;
  pendingCount: number;
}

export function SupplyClient({
  sites,
  initialListings,
}: {
  sites: Array<{ id: string; name: string; code: string }>;
  initialListings: ListingItem[];
}) {
  const router = useRouter();
  const [listings, setListings] = useState(initialListings);
  const [showForm, setShowForm] = useState(false);
  const [siteId, setSiteId] = useState(sites[0]?.id ?? '');
  const [grade, setGrade] = useState('G-11 Thermal Coal');
  const [tonnes, setTonnes] = useState('100000');
  const [startDay, setStartDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDay, setEndDay] = useState(() => {
    const d = new Date(Date.now() + 29 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [policyVersion, setPolicyVersion] = useState<'rolling_3d_v1' | 'fixed_3d_v1'>('rolling_3d_v1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleCreateDraft(e: React.FormEvent) {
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
      const openAt = new Date().toISOString();
      const closeAt = new Date(Date.now() + 20 * 86400_000).toISOString();
      const res = await fetch('/api/v1/listings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({
          siteId,
          grade,
          totalKg: parsed.kg,
          openAt,
          closeAt,
          startDay,
          endDay,
          policyVersion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not save draft.');
        return;
      }
      setNotice(
        data.overlapWarning
          ? 'Draft saved. Note: dates overlap an existing listing at this site — review before publishing.'
          : 'Draft listing saved. Preview and publish when ready.',
      );
      setShowForm(false);
      router.refresh();
      const listRes = await fetch('/api/v1/listings');
      if (listRes.ok) {
        const listData = await listRes.json();
        setListings(
          listData.items.map((x: ListingItem) => ({ ...x, pendingCount: x.pendingCount ?? 0 })),
        );
      }
    } catch {
      setError('Network error saving draft.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish(item: ListingItem) {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/listings/${item.id}/publish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ version: item.version }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Failed to publish.');
        return;
      }
      setListings((prev) =>
        prev.map((l) => (l.id === item.id ? { ...l, status: 'published', version: data.version } : l)),
      );
      setNotice(`Listing published for ${item.siteName}. Buyers can now submit FCFS requests.`);
      router.refresh();
    } catch {
      setError('Network error publishing listing.');
    } finally {
      setSaving(false);
    }
  }

  const totalPublishedKg = listings
    .filter((l) => l.status === 'published')
    .reduce((s, l) => s + l.totalKg, 0);
  const totalApprovedKg = listings
    .filter((l) => l.status === 'published')
    .reduce((s, l) => s + l.approvedKg, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 hero-ink-panel rounded-[var(--radius)] p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#C7CADB]">Published supply remaining</p>
            <p className="mt-2 text-[44px] sm:text-[52px] leading-[56px] font-semibold tabular-nums text-white">
              {formatTonnes(totalPublishedKg - totalApprovedKg)}
            </p>
            <p className="mt-2 text-xs text-[#C7CADB]">
              Total published: {formatTonnes(totalPublishedKg)} · Approved: {formatTonnes(totalApprovedKg)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" />
            <span>{showForm ? 'Close form' : 'New supply draft'}</span>
          </button>
        </div>

        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--muted)]">Next action</p>
            <p className="mt-1 text-base font-semibold text-[var(--ink)]">Review arrival queue</p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Approve or reject pending requests strictly in receipt sequence order.
            </p>
          </div>
          <Link
            href="/queue"
            className="mt-4 min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-control)] border border-[var(--line)] px-4 text-sm font-medium text-[var(--ink)] hover:bg-[var(--canvas)]"
          >
            Open request queue
          </Link>
        </div>
      </div>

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

      {showForm ? (
        <form
          onSubmit={handleCreateDraft}
          className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[var(--ink)]">Create monthly supply draft</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="supply-site" className="block text-xs font-medium text-[var(--ink)]">
                Site
              </label>
              <select
                id="supply-site"
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="supply-grade" className="block text-xs font-medium text-[var(--ink)]">
                Coal grade
              </label>
              <input
                id="supply-grade"
                type="text"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              />
            </div>
            <QuantityField
              label="Total supply"
              value={tonnes}
              onChange={setTonnes}
              required
            />
            <div className="space-y-1.5">
              <label htmlFor="supply-policy" className="block text-xs font-medium text-[var(--ink)]">
                Lifting policy version
              </label>
              <select
                id="supply-policy"
                value={policyVersion}
                onChange={(e) => setPolicyVersion(e.target.value as 'rolling_3d_v1' | 'fixed_3d_v1')}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="rolling_3d_v1">Rolling 3-day window (rolling_3d_v1)</option>
                <option value="fixed_3d_v1">Fixed 3-day blocks (fixed_3d_v1)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="supply-start" className="block text-xs font-medium text-[var(--ink)]">
                Lifting start day (IST)
              </label>
              <input
                id="supply-start"
                type="date"
                value={startDay}
                onChange={(e) => setStartDay(e.target.value)}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="supply-end" className="block text-xs font-medium text-[var(--ink)]">
                Lifting end day (IST)
              </label>
              <input
                id="supply-end"
                type="date"
                value={endDay}
                onChange={(e) => setEndDay(e.target.value)}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-4 text-sm font-medium text-[var(--ink)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--accent)] px-5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save draft'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">Site listings</h2>
          <span className="text-xs text-[var(--muted)]">{listings.length} total</span>
        </div>

        {listings.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--muted)]">
            No listings yet. Create a supply draft above to open monthly requests.
          </div>
        ) : (
          <div className="divide-y divide-[var(--line-soft)]">
            {listings.map((item) => {
              const remainingKg = item.totalKg - item.approvedKg;
              return (
                <div
                  key={item.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[var(--ink)]">{item.siteName}</span>
                      <StatusBadge
                        label={item.status}
                        tone={item.status === 'published' ? 'success' : 'caution'}
                      />
                      <span className="text-xs text-[var(--muted)]">{item.policyVersion}</span>
                    </div>
                    <p className="text-xs text-[var(--muted)]">
                      {item.grade} · Period {item.startDay} to {item.endDay} · Pending requests: {item.pendingCount}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-semibold tabular-nums text-[var(--ink)]">
                        {formatTonnes(remainingKg)} available
                      </p>
                      <p className="text-xs tabular-nums text-[var(--muted)]">
                        of {formatTonnes(item.totalKg)}
                      </p>
                    </div>
                    {item.status === 'draft' ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handlePublish(item)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Publish</span>
                      </button>
                    ) : (
                      <Link
                        href={`/queue?listingId=${item.id}`}
                        className="min-h-[44px] inline-flex items-center rounded-[var(--radius-control)] border border-[var(--line)] px-4 text-sm font-medium text-[var(--ink)] hover:bg-[var(--canvas)]"
                      >
                        Review queue
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
