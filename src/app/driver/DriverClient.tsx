'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, Ban } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { formatTonnes } from '@/domain/format';

export function DriverClient({
  activeTrip,
  cases,
}: {
  activeTrip: {
    id: string;
    plate: string;
    siteName: string;
    buyerName: string;
    plannedKg: number;
    serviceDay: string;
    state: string;
    shortRef: string | null;
    expiresAt: string | null;
    revokedAt: string | null;
    revokeReason: string | null;
    consumedAt: string | null;
    qrSvg: string | null;
  } | null;
  cases: Array<{
    id: string;
    ticketCode: string;
    category: string;
    status: string;
    ownerQueue: string;
    createdAt: string;
  }>;
}) {
  return (
    <div className="max-w-lg mx-auto space-y-6">
      {!activeTrip ? (
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--muted)]">
          No trip assigned to you yet. Contact your dispatcher.
        </div>
      ) : (
        <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[var(--muted)]">Assigned vehicle</p>
              <p className="text-2xl font-bold tracking-wider text-[var(--ink)]">
                {activeTrip.plate}
              </p>
            </div>
            <StatusBadge
              label={
                activeTrip.revokedAt
                  ? 'Revoked'
                  : activeTrip.consumedAt
                    ? 'Admitted'
                    : activeTrip.state.replace('_', ' ')
              }
              tone={
                activeTrip.revokedAt
                  ? 'blocked'
                  : activeTrip.consumedAt
                    ? 'success'
                    : 'accent'
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-[12px] bg-[var(--canvas)] p-4 text-xs">
            <div>
              <p className="text-[var(--muted)]">Site</p>
              <p className="font-semibold text-[var(--ink)]">{activeTrip.siteName}</p>
            </div>
            <div>
              <p className="text-[var(--muted)]">Service day</p>
              <p className="font-semibold tabular-nums text-[var(--ink)]">{activeTrip.serviceDay}</p>
            </div>
            <div>
              <p className="text-[var(--muted)]">Planned load</p>
              <p className="font-semibold tabular-nums text-[var(--ink)]">
                {formatTonnes(activeTrip.plannedKg)}
              </p>
            </div>
            <div>
              <p className="text-[var(--muted)]">Buyer</p>
              <p className="font-semibold text-[var(--ink)] truncate">{activeTrip.buyerName}</p>
            </div>
          </div>

          {/* QR / Pass presentation (clean white background, no decorative clutter) */}
          {activeTrip.revokedAt ? (
            <div className="rounded-[12px] border border-[#F8CECC] bg-[var(--blocked-bg)] p-5 text-center space-y-2">
              <Ban className="h-8 w-8 mx-auto text-[var(--blocked-fg)]" />
              <p className="text-sm font-semibold text-[var(--blocked-fg)]">
                Pass revoked — do not proceed to gate
              </p>
              <p className="text-xs text-[var(--blocked-fg)]">
                {activeTrip.revokeReason || 'Replaced or cancelled by dispatcher.'}
              </p>
            </div>
          ) : activeTrip.qrSvg ? (
            <div className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--line-soft)] bg-white p-5">
              <div
                aria-label={`Gate QR code for reference ${activeTrip.shortRef}`}
                dangerouslySetInnerHTML={{ __html: activeTrip.qrSvg }}
              />
              <p className="mt-3 text-xs text-[var(--muted)]">Gate lookup reference</p>
              <p className="text-xl font-mono font-bold tracking-widest text-[var(--ink)]">
                {activeTrip.shortRef}
              </p>
            </div>
          ) : (
            <div className="rounded-[12px] bg-[var(--canvas)] p-4 text-center text-xs text-[var(--muted)]">
              {activeTrip.consumedAt
                ? 'Pass already used at gate admission.'
                : 'Pass not issued yet.'}
            </div>
          )}

          {/* Thumb-reach primary action */}
          <Link
            href={`/incidents/new?tripId=${activeTrip.id}`}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>Report transport incident</span>
          </Link>
        </div>
      )}

      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--ink)]">My private tickets</h2>
          <span className="text-xs text-[var(--muted)]">{cases.length}</span>
        </div>
        {cases.length === 0 ? (
          <div className="p-5 text-xs text-[var(--muted)]">No incidents reported.</div>
        ) : (
          <div className="divide-y divide-[var(--line-soft)]">
            {cases.map((c) => (
              <Link
                key={c.id}
                href={`/cases/${c.id}`}
                className="flex items-center justify-between gap-3 p-4 hover:bg-[var(--canvas)]"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--ink)]">{c.ticketCode}</p>
                  <p className="text-xs text-[var(--muted)] capitalize">
                    {c.category} · {c.ownerQueue.replace('_', ' ')}
                  </p>
                </div>
                <StatusBadge label={c.status.replace('_', ' ')} tone="accent" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
