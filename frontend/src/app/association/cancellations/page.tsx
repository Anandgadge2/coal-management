import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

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

  return (
    <AppShell
      actor={actor}
      title="Cancellation History"
      subtitle="No-show timeout cancellations, released quantities, and automatic tail requeue audit trail."
    >
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Booking</th>
              <th className="px-4 py-3">Vehicle</th>
              <th className="px-4 py-3">Original → Tail Seq</th>
              <th className="px-4 py-3">Released</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {res.rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No timeout cancellations recorded.
                </td>
              </tr>
            ) : (
              res.rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium">{r.booking_ref}</td>
                  <td className="px-4 py-3">{r.plate_no}</td>
                  <td className="px-4 py-3 tabular-nums">#{r.original_seq} → {r.replacement_seq ? `#${r.replacement_seq}` : '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{(Number(r.released_kg) / 1000).toFixed(3)} t</td>
                  <td className="px-4 py-3">{r.reason}</td>
                  <td className="px-4 py-3 text-xs">{new Date(r.occurred_at).toLocaleString('en-IN')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
