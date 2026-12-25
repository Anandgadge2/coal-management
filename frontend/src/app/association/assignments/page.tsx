import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

export default async function AssignmentsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const res = await query<{
    id: string;
    seq: string;
    booking_ref: string;
    plate_no: string;
    driver_name: string;
    destination_name: string;
    planned_kg: string;
    adjusted_deadline: string;
    state: string;
  }>(
    `SELECT a.id, qe.seq::text, tb.reference AS booking_ref, v.plate AS plate_no, d.full_name AS driver_name,
            dst.name AS destination_name, a.planned_kg::text, a.adjusted_deadline, a.state
     FROM assignments a
     JOIN queue_entries qe ON qe.id = a.entry_id
     JOIN transport_bookings tb ON tb.id = a.booking_id
     JOIN destinations dst ON dst.id = tb.destination_id
     JOIN vehicles v ON v.id = qe.vehicle_id
     JOIN drivers d ON d.id = qe.driver_id
     ORDER BY a.assigned_at DESC
     LIMIT 100`,
  );

  return (
    <AppShell
      actor={actor}
      title="Assignment History"
      subtitle="Automated FIFO trip assignments and 30-minute reporting deadlines."
    >
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Seq</th>
              <th className="px-4 py-3">Booking</th>
              <th className="px-4 py-3">Vehicle / Driver</th>
              <th className="px-4 py-3">Destination</th>
              <th className="px-4 py-3">Planned</th>
              <th className="px-4 py-3">Adjusted Deadline</th>
              <th className="px-4 py-3">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {res.rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  No automated FIFO assignments recorded yet.
                </td>
              </tr>
            ) : (
              res.rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-bold tabular-nums">#{r.seq}</td>
                  <td className="px-4 py-3 font-medium">{r.booking_ref}</td>
                  <td className="px-4 py-3">{r.plate_no} · {r.driver_name}</td>
                  <td className="px-4 py-3">{r.destination_name}</td>
                  <td className="px-4 py-3 tabular-nums">{(Number(r.planned_kg) / 1000).toFixed(3)} t</td>
                  <td className="px-4 py-3 text-xs tabular-nums">{new Date(r.adjusted_deadline).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 capitalize">{r.state}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
