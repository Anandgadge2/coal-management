'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QuantityField } from '@/components/QuantityField';
import { StatusBadge } from '@/components/StatusBadge';
import { formatTonnes, parseTonnesToKg } from '@/domain/format';

interface OfferItem {
  id: string;
  siteName: string;
  grade: string;
  closeAt: string;
  startDay: string;
  endDay: string;
  availableKg: number;
  policyVersion: string;
}

interface BuyerRequest {
  id: string;
  listingId: string;
  siteName: string;
  seq: number;
  requestedKg: number;
  state: 'pending' | 'approved' | 'rejected';
  receivedAt: string;
  reason: string | null;
  allocationId: string | null;
}

export function OffersClient({
  listings,
  initialRequests,
}: {
  listings: OfferItem[];
  initialRequests: BuyerRequest[];
}) {
  const router = useRouter();
  const [requests, setRequests] = useState(initialRequests);
  const [selectedListingId, setSelectedListingId] = useState(
    listings[0]?.id ?? '',
  );
  const [tonnes, setTonnes] = useState('500');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    seq: number;
    siteName: string;
  } | null>(null);

  const selectedOffer =
    listings.find((l) => l.id === selectedListingId) ?? listings[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOffer) return;
    setError(null);
    setReceipt(null);

    const parsed = parseTonnesToKg(tonnes);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/listings/${selectedOffer.id}/requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ requestedKg: parsed.kg }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not submit request.');
        return;
      }

      setReceipt({ seq: data.seq, siteName: selectedOffer.siteName });
      setRequests((prev) => [
        {
          id: data.id,
          listingId: selectedOffer.id,
          siteName: selectedOffer.siteName,
          seq: data.seq,
          requestedKg: data.requestedKg,
          state: 'pending',
          receivedAt: data.receivedAt,
          reason: null,
          allocationId: null,
        },
        ...prev,
      ]);
      router.refresh();
    } catch {
      setError('Network error submitting request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Published site offers
          </h2>
          {listings.length === 0 ? (
            <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--muted)]">
              No published coal listings available right now.
            </div>
          ) : (
            listings.map((offer) => (
              <div
                id={'listing-' + offer.id}
                key={offer.id}
                onClick={() => setSelectedListingId(offer.id)}
                className={`cursor-pointer rounded-[var(--radius)] border p-5 transition-opacity ${
                  selectedListingId === offer.id
                    ? 'border-[var(--accent)] bg-[var(--surface)]'
                    : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--muted)]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[var(--ink)]">
                      {offer.siteName}
                    </h3>
                    <p className="text-xs text-[var(--muted)]">
                      {offer.grade} · {offer.startDay} to {offer.endDay} ·{' '}
                      {offer.policyVersion}
                    </p>
                  </div>
                  <StatusBadge label="Open" tone="success" />
                </div>
                <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-[var(--line-soft)] pt-3">
                  <div>
                    <span className="text-xs text-[var(--muted)]">
                      Available supply:{' '}
                    </span>
                    <span className="text-lg font-semibold tabular-nums text-[var(--ink)]">
                      {formatTonnes(offer.availableKg)}
                    </span>
                  </div>
                  <span className="text-xs text-[var(--muted)]">
                    Closes{' '}
                    {new Date(offer.closeAt).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                    })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5">
          <form
            onSubmit={handleSubmit}
            className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Request allocation
            </h2>
            {selectedOffer ? (
              <p className="text-xs text-[var(--muted)]">
                Target:{' '}
                <strong className="text-[var(--ink)]">
                  {selectedOffer.siteName}
                </strong>
              </p>
            ) : null}

            <QuantityField
              label="Requested quantity"
              value={tonnes}
              onChange={setTonnes}
              disabled={!selectedOffer || submitting}
              required
            />

            {error ? (
              <p
                role="alert"
                className="rounded-[var(--radius-control)] bg-[var(--blocked-bg)] px-3 py-2 text-xs font-medium text-[var(--blocked-fg)]"
              >
                {error}
              </p>
            ) : null}

            {receipt ? (
              <div
                role="status"
                className="rounded-[var(--radius-control)] bg-[#DCFCE7] px-3 py-2.5 text-xs text-[#14532D]"
              >
                Receipt <strong>#{receipt.seq}</strong> issued for{' '}
                {receipt.siteName}. Status:{' '}
                <strong>Pending supplier approval</strong> (not guaranteed
                stock).
              </div>
            ) : null}

            <button
              type="submit"
              disabled={!selectedOffer || submitting}
              className="w-full min-h-[44px] rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit request'}
            </button>
          </form>
        </div>
      </div>

      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            My organisation&apos;s receipts
          </h2>
          <span className="text-xs text-[var(--muted)]">
            {requests.length} requests
          </span>
        </div>

        {requests.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--muted)]">
            No requests submitted yet. Select an offer above to join the queue.
          </div>
        ) : (
          <div className="divide-y divide-[var(--line-soft)]">
            {requests.map((r) => (
              <div
                key={r.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tabular-nums text-[var(--ink)]">
                      Receipt #{r.seq}
                    </span>
                    <span className="text-sm text-[var(--ink)]">
                      {r.siteName}
                    </span>
                    <StatusBadge
                      label={r.state === 'pending' ? 'Pending review' : r.state}
                      tone={
                        r.state === 'approved'
                          ? 'success'
                          : r.state === 'rejected'
                            ? 'blocked'
                            : 'caution'
                      }
                    />
                  </div>
                  <p className="text-xs text-[var(--muted)]">
                    Requested {formatTonnes(r.requestedKg)} ·{' '}
                    {r.state === 'pending'
                      ? 'Pending tonnes are not guaranteed stock.'
                      : r.reason || 'Decided by supplier'}
                  </p>
                </div>

                {r.allocationId ? (
                  <Link
                    href={`/allocations/${r.allocationId}`}
                    className="min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-control)] bg-[var(--tint)] px-4 text-sm font-medium text-[var(--accent)] hover:opacity-90"
                  >
                    Open allocation
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
