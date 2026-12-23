'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { routeComplaintCategory } from '@/domain/cases';
import type { CaseCategory } from '@/domain/types';

export function IncidentFormClient({
  defaultTripId,
  trips,
}: {
  defaultTripId: string;
  trips: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const [tripId, setTripId] = useState(defaultTripId);
  const [category, setCategory] = useState<CaseCategory>('stoppage');
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [landmark, setLandmark] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const route = routeComplaintCategory(category);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/cases', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({
          tripId,
          category,
          occurredAt: new Date(occurredAt).toISOString(),
          landmark,
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not submit incident.');
        return;
      }
      router.push(`/cases/${data.caseId}`);
      router.refresh();
    } catch {
      setError('Network error — your draft is preserved in memory.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4"
      >
        <div className="space-y-1.5">
          <label htmlFor="inc-trip" className="block text-xs font-medium text-[var(--ink)]">
            Trip *
          </label>
          <select
            id="inc-trip"
            value={tripId}
            onChange={(e) => setTripId(e.target.value)}
            className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
          >
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="inc-cat" className="block text-xs font-medium text-[var(--ink)]">
              Category *
            </label>
            <select
              id="inc-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as CaseCategory)}
              className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
            >
              <option value="stoppage">Road stoppage / blockade</option>
              <option value="violence">Violence / intimidation</option>
              <option value="revenue">Revenue / informal fee</option>
              <option value="rto">RTO / permit dispute</option>
              <option value="unclear">Other / unclear jurisdiction</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="inc-time" className="block text-xs font-medium text-[var(--ink)]">
              Time of incident *
            </label>
            <input
              id="inc-time"
              type="datetime-local"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="inc-landmark" className="block text-xs font-medium text-[var(--ink)]">
            Landmark (optional)
          </label>
          <input
            id="inc-landmark"
            type="text"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            placeholder="e.g. NH-55 near Angul Bypass"
            className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="inc-desc" className="block text-xs font-medium text-[var(--ink)]">
            Account of events *
          </label>
          <textarea
            id="inc-desc"
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened, who was involved, and any vehicle or location details..."
            className="w-full rounded-[var(--radius-control)] border border-[var(--line)] px-3 py-2 text-sm"
          />
        </div>

        {/* Privacy summary before submission */}
        <div className="rounded-[12px] border border-[#D7D0FF] bg-[var(--tint)] p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Recipient &amp; privacy summary: {route.recipientLabel}</span>
          </div>
          <p className="text-xs text-[var(--ink)]">{route.privacyNotice}</p>
        </div>

        {error ? (
          <p role="alert" className="rounded-[var(--radius-control)] bg-[var(--blocked-bg)] px-3 py-2 text-xs font-medium text-[var(--blocked-fg)]">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting || !tripId || description.trim().length < 10}
          className="w-full min-h-[48px] rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {submitting ? 'Submitting ticket...' : 'Submit private incident ticket'}
        </button>
      </form>
    </div>
  );
}
