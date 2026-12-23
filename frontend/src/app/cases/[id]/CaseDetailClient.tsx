'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StatusBadge } from '@/components/StatusBadge';
import type { CaseQueue } from '@/domain/types';

interface CaseEvent {
  id: string;
  action: string;
  publicUpdate: string | null;
  privateNote: string | null;
  deliveryState: string;
  createdAt: string;
  actorName: string;
}

export function CaseDetailClient({
  isCaseWorker,
  caseData,
  initialEvents,
}: {
  isCaseWorker: boolean;
  caseData: {
    id: string;
    ticketCode: string;
    category: string;
    jurisdiction: string;
    landmark: string | null;
    narrative: string;
    ownerQueue: string;
    status: string;
    occurredAt: string;
  };
  initialEvents: CaseEvent[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(caseData.status);
  const [ownerQueue, setOwnerQueue] = useState(caseData.ownerQueue);
  const [events, setEvents] = useState(initialEvents);
  const [action, setAction] = useState<'acknowledge' | 'in_review' | 'transfer' | 'resolve' | 'reopen'>(
    'in_review',
  );
  const [targetQueue, setTargetQueue] = useState<CaseQueue>('sp_review_queue');
  const [publicUpdate, setPublicUpdate] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAction(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/cases/${caseData.id}/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({
          action,
          targetQueue: action === 'transfer' ? targetQueue : undefined,
          publicUpdate,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not update case.');
        return;
      }
      setStatus(data.status);
      setOwnerQueue(data.ownerQueue);
      setEvents((prev) => [
        ...prev,
        {
          id: data.eventId,
          action,
          publicUpdate: publicUpdate || `Status updated to ${data.status}`,
          privateNote: reason || null,
          deliveryState: 'queued',
          createdAt: new Date().toISOString(),
          actorName: 'Case Worker',
        },
      ]);
      setPublicUpdate('');
      setReason('');
      router.refresh();
    } catch {
      setError('Network error updating case.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-6">
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge
              label={status.replace('_', ' ')}
              tone={status === 'resolved' ? 'success' : 'accent'}
            />
            <span className="text-xs text-[var(--muted)]">
              Queue: {ownerQueue.replace(/_/g, ' ')} · External delivery: Queued (pilot off)
            </span>
          </div>
          <p className="text-sm text-[var(--ink)]">{caseData.narrative}</p>
          {caseData.landmark ? (
            <p className="text-xs text-[var(--muted)]">Landmark: {caseData.landmark}</p>
          ) : null}
        </div>

        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--line-soft)]">
            <h2 className="text-base font-semibold text-[var(--ink)]">Case timeline</h2>
          </div>
          <div className="divide-y divide-[var(--line-soft)]">
            {events.map((ev) => (
              <div key={ev.id} className="p-5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink)] capitalize">
                    {ev.action.replace('_', ' ')} · {ev.actorName}
                  </span>
                  <StatusBadge label={`Delivery: ${ev.deliveryState}`} tone="neutral" />
                </div>
                {ev.publicUpdate ? (
                  <p className="text-sm text-[var(--ink)]">{ev.publicUpdate}</p>
                ) : null}
                {isCaseWorker && ev.privateNote ? (
                  <p className="rounded bg-[var(--canvas)] px-2.5 py-1.5 text-xs text-[var(--muted)]">
                    Private note: {ev.privateNote}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>

      {isCaseWorker ? (
        <div className="lg:col-span-5">
          <form
            onSubmit={handleAction}
            className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-[var(--ink)]">Case worker action</h2>
            <div className="space-y-1.5">
              <label htmlFor="case-action" className="block text-xs font-medium text-[var(--ink)]">
                Action
              </label>
              <select
                id="case-action"
                value={action}
                onChange={(e) => setAction(e.target.value as typeof action)}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
              >
                <option value="acknowledge">Acknowledge / Assign</option>
                <option value="in_review">Mark In Review</option>
                <option value="transfer">Transfer Queue (requires reason)</option>
                <option value="resolve">Resolve Case</option>
                <option value="reopen">Reopen Case (requires reason)</option>
              </select>
            </div>

            {action === 'transfer' ? (
              <div className="space-y-1.5">
                <label htmlFor="case-queue" className="block text-xs font-medium text-[var(--ink)]">
                  Target queue
                </label>
                <select
                  id="case-queue"
                  value={targetQueue}
                  onChange={(e) => setTargetQueue(e.target.value as CaseQueue)}
                  className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm"
                >
                  <option value="revenue_queue">Revenue Queue</option>
                  <option value="sp_review_queue">Proposed SP Review Queue</option>
                  <option value="manual_triage">Manual Triage</option>
                </select>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="case-pub" className="block text-xs font-medium text-[var(--ink)]">
                Public update (visible to driver)
              </label>
              <textarea
                id="case-pub"
                rows={2}
                value={publicUpdate}
                onChange={(e) => setPublicUpdate(e.target.value)}
                className="w-full rounded-[var(--radius-control)] border border-[var(--line)] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="case-priv" className="block text-xs font-medium text-[var(--ink)]">
                Private note / reason
              </label>
              <textarea
                id="case-priv"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-[var(--radius-control)] border border-[var(--line)] px-3 py-2 text-sm"
              />
            </div>

            {error ? (
              <p role="alert" className="rounded-[var(--radius-control)] bg-[var(--blocked-bg)] px-3 py-2 text-xs font-medium text-[var(--blocked-fg)]">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Record case update'}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
