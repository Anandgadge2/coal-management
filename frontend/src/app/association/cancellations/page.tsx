import { redirect } from 'next/navigation';
import { Clock3, Scale, RotateCcw, Truck } from 'lucide-react';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { query } from '@/server/db';

export const dynamic = 'force-dynamic';

export default async function CancellationsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const res = await query<{
    id: string;
    booking_ref: string;
    plate_no: string;
    original_seq: string;
    replacement_seq: string | null;
    reason: string;
    released_kg: string;
    occurred_at: string;
  }>(
    `SELECT ac.id, tb.reference AS booking_ref, v.plate AS plate_no,
            orig.seq::text AS original_seq, rep.seq::text AS replacement_seq,
            ac.reason, ac.released_kg::text, ac.occurred_at
     FROM assignment_cancellations ac
     JOIN assignments a ON a.id = ac.assignment_id
     JOIN transport_bookings tb ON tb.id = a.booking_id
     JOIN queue_entries orig ON orig.id = a.entry_id
     LEFT JOIN queue_entries rep ON rep.id = ac.replacement_entry_id
     JOIN vehicles v ON v.id = orig.vehicle_id
     ORDER BY ac.occurred_at DESC
     LIMIT 100`,
  );

  const totalReleasedTonnes = res.rows.reduce((sum, r) => sum + Number(r.released_kg) / 1000, 0);
  const requeuedCount = res.rows.filter((r) => Boolean(r.replacement_seq)).length;
  const distinctVehicles = new Set(res.rows.map((r) => r.plate_no)).size;

  return (
    <AppShell
      actor={actor}
      title="Cancellation History"
      subtitle="No-show timeout cancellations, released quantities, and automatic tail requeue audit trail."
    >
      <div className="space-y-5">
        <KpiGrid columns={4}>
          <KpiCard
            tone="amber"
            label="Total Cancellations"
            value={res.rows.length}
            subtext="Latest 100 records"
            icon={<Clock3 className="h-4 w-4" />}
          />
          <KpiCard
            tone="blue"
            label="Released Quantity"
            value={`${totalReleasedTonnes.toFixed(1)} t`}
            subtext="Returned to dispatch pool"
            icon={<Scale className="h-4 w-4" />}
          />
          <KpiCard
            tone="teal"
            label="Tail Requeued"
            value={requeuedCount}
            subtext="Auto-requeued entries"
            icon={<RotateCcw className="h-4 w-4" />}
          />
          <KpiCard
            tone="slate"
            label="Vehicles Affected"
            value={distinctVehicles}
            subtext="Unique registrations"
            icon={<Truck className="h-4 w-4" />}
          />
        </KpiGrid>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="w-16 px-4 py-3 text-center">Sr. No.</th>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Vehicle</th>
                  <th className="px-4 py-3">Original → Tail Seq</th>
                  <th className="px-4 py-3 text-right">Released (t)</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {res.rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      No timeout cancellations recorded.
                    </td>
                  </tr>
                ) : (
                  res.rows.map((r, i) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-slate-500 tabular-nums">
                        {i + 1}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-slate-900">
                        {r.booking_ref}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-800">{r.plate_no}</td>
                      <td className="px-4 py-3.5 font-mono tabular-nums">
                        #{r.original_seq} → {r.replacement_seq ? `#${r.replacement_seq}` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums">
                        {(Number(r.released_kg) / 1000).toFixed(3)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge label={r.reason} tone="caution" />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {new Date(r.occurred_at).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
