'use client';

import React, { useState } from 'react';
import { Search, CheckCircle2, ShieldAlert } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { formatTonnes } from '@/domain/format';

interface VerifyResult {
  decision: 'READY_TO_ADMIT' | 'DENIED';
  reason: string;
  tripId: string;
  passId: string;
  shortRef: string;
  siteName: string;
  plate: string;
  normalisedPlate: string;
  serviceDay: string;
  plannedKg: number;
  freeKg: number;
  maskedIdentity: {
    driverName: string;
    driverCode: string;
    maskedContact: string;
    carrierName: string;
    buyerName: string;
  };
}

export function GateClient({ siteName }: { siteName: string }) {
  const [tokenOrRef, setTokenOrRef] = useState('CF-4821');
  const [gateId, setGateId] = useState('GATE-01');
  const [verifying, setVerifying] = useState(false);
  const [admitting, setAdmitting] = useState(false);
  const [scanResult, setScanResult] = useState<VerifyResult | null>(null);
  const [plateConfirm, setPlateConfirm] = useState('');
  const [driverMatched, setDriverMatched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [admittedNotice, setAdmittedNotice] = useState<string | null>(null);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAdmittedNotice(null);
    setScanResult(null);
    setPlateConfirm('');
    setDriverMatched(false);
    setVerifying(true);
    try {
      const res = await fetch('/api/v1/gate/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tokenOrRef, gateId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Verification failed.');
        return;
      }
      setScanResult(data);
    } catch {
      setError('Network error — gate admission requires live connectivity.');
    } finally {
      setVerifying(false);
    }
  }

  async function handleAdmit() {
    if (!scanResult) return;
    setError(null);
    setAdmitting(true);
    try {
      const res = await fetch('/api/v1/gate/admit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({
          tripId: scanResult.tripId,
          tokenOrRef,
          gateId,
          plate: plateConfirm,
          driverMatched,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Admission denied.');
        return;
      }
      setAdmittedNotice(
        `Admitted ${scanResult.plate}. Held ${formatTonnes(data.heldKg)} against site ${siteName}. Proceed to weighbridge.`,
      );
      setScanResult(null);
    } catch {
      setError('Network error during admission.');
    } finally {
      setAdmitting(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <form
        onSubmit={handleVerify}
        className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1.5">
            <label htmlFor="gate-ref" className="block text-xs font-medium text-[var(--ink)]">
              QR token or short reference
            </label>
            <input
              id="gate-ref"
              type="text"
              value={tokenOrRef}
              onChange={(e) => setTokenOrRef(e.target.value)}
              placeholder="e.g. CF-4821"
              className="w-full min-h-[48px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-base font-mono font-semibold uppercase text-[var(--ink)]"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="gate-id" className="block text-xs font-medium text-[var(--ink)]">
              Gate
            </label>
            <input
              id="gate-id"
              type="text"
              value={gateId}
              onChange={(e) => setGateId(e.target.value)}
              className="w-full min-h-[48px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm text-[var(--ink)]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={verifying}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          <Search className="h-4 w-4" />
          <span>{verifying ? 'Checking...' : 'Verify trip pass'}</span>
        </button>
      </form>

      <div aria-live="polite" className="space-y-4">
        {error ? (
          <div role="alert" className="rounded-[12px] border border-[#F8CECC] bg-[var(--blocked-bg)] p-4 text-sm font-medium text-[var(--blocked-fg)]">
            {error}
          </div>
        ) : null}

        {admittedNotice ? (
          <div role="status" className="rounded-[12px] border border-[#BBF7D0] bg-[#DCFCE7] p-4 flex items-start gap-3 text-sm text-[#14532D]">
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{admittedNotice}</span>
          </div>
        ) : null}

        {scanResult ? (
          <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[var(--muted)]">Expected vehicle plate</p>
                <p className="text-3xl font-bold tracking-wider text-[var(--ink)]">
                  {scanResult.plate}
                </p>
              </div>
              <StatusBadge
                label={scanResult.decision === 'READY_TO_ADMIT' ? 'Valid pass' : 'Denied'}
                tone={scanResult.decision === 'READY_TO_ADMIT' ? 'success' : 'blocked'}
              />
            </div>

            <div
              className={`rounded-[12px] p-3.5 text-xs font-medium ${
                scanResult.decision === 'READY_TO_ADMIT'
                  ? 'bg-[#DCFCE7] text-[#14532D]'
                  : 'bg-[var(--blocked-bg)] text-[var(--blocked-fg)]'
              }`}
            >
              {scanResult.reason}
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs bg-[var(--canvas)] rounded-[12px] p-4">
              <div>
                <dt className="text-[var(--muted)]">Driver</dt>
                <dd className="font-semibold text-[var(--ink)]">
                  {scanResult.maskedIdentity.driverName} ({scanResult.maskedIdentity.driverCode})
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">Contact</dt>
                <dd className="font-mono text-[var(--ink)]">
                  {scanResult.maskedIdentity.maskedContact}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">Planned load</dt>
                <dd className="font-semibold tabular-nums text-[var(--ink)]">
                  {formatTonnes(scanResult.plannedKg)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">Remaining today</dt>
                <dd className="font-semibold tabular-nums text-[var(--ink)]">
                  {formatTonnes(scanResult.freeKg)}
                </dd>
              </div>
            </dl>

            {scanResult.decision === 'READY_TO_ADMIT' ? (
              <div className="space-y-4 border-t border-[var(--line-soft)] pt-4">
                <div className="space-y-1.5">
                  <label htmlFor="plate-confirm" className="block text-xs font-medium text-[var(--ink)]">
                    Type physical plate seen at gate
                  </label>
                  <input
                    id="plate-confirm"
                    type="text"
                    value={plateConfirm}
                    onChange={(e) => setPlateConfirm(e.target.value)}
                    placeholder={scanResult.plate}
                    className="w-full min-h-[48px] rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-base font-mono uppercase text-[var(--ink)]"
                  />
                </div>

                <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={driverMatched}
                    onChange={(e) => setDriverMatched(e.target.checked)}
                    className="h-5 w-5 accent-[var(--accent)]"
                  />
                  <span>Driver identity physically matches {scanResult.maskedIdentity.driverName}</span>
                </label>

                <button
                  type="button"
                  disabled={admitting || !driverMatched || !plateConfirm.trim()}
                  onClick={() => void handleAdmit()}
                  className="w-full min-h-[48px] rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-40"
                >
                  {admitting ? 'Admitting...' : `Confirm admission & hold ${formatTonnes(scanResult.plannedKg)}`}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                <ShieldAlert className="h-4 w-4 text-[var(--blocked-fg)]" />
                <span>Reference lookup alone cannot admit. Resolve denial reason before retrying.</span>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
