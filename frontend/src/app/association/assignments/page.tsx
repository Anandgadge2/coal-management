import { redirect } from 'next/navigation';
import { ListOrdered, Scale, CheckCircle2, Clock3 } from 'lucide-react';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { KpiCard, KpiGrid } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { query } from '@/server/db';

export const dynamic = 'force-dynamic';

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

  const totalTonnes = res.rows.reduce((sum, r) => sum + Number(r.planned_kg) / 1000, 0);
  const completedCount = res.rows.filter((r) => r.state === 'completed').length;
  const activeCount = res.rows.filter((r) => r.state === 'assigned' || r.state === 'active').length;

  return (
    <AppShell
      actor={actor}
      title="Assignment History"
      subtitle="Automated FIFO trip assignments and 30-minute reporting deadlines."
    >
      <div className="space-y-5">
        <KpiGrid columns={4}>
          <KpiCard
            tone="blue"
            label="Total Assignments"
            value={res.rows.length}
            subtext="Latest 100 records"
            icon={<ListOrdered className="h-4 w-4" />}
          />
          <KpiCard
            tone="amber"
            label="Active / Pending"
            value={activeCount}
            subtext="Within reporting window"
            icon={<Clock3 className="h-4 w-4" />}
          />
          <KpiCard
            tone="emerald"
            label="Completed"
            value={completedCount}
            subtext="Successfully dispatched"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <KpiCard
            tone="teal"
            label="Planned Tonnage"
            value={`${totalTonnes.toFixed(1)} t`}
            subtext="Across listed assignments"
            icon={<Scale className="h-4 w-4" />}
          />
        </KpiGrid>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="w-16 px-4 py-3 text-center">Sr. No.</th>
                  <th className="px-4 py-3">Seq</th>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Vehicle / Driver</th>
                  <th className="px-4 py-3">Destination</th>
                  <th className="px-4 py-3 text-right">Planned (t)</th>
                  <th className="px-4 py-3">Adjusted Deadline</th>
                  <th className="px-4 py-3 text-center">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {res.rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      No automated FIFO assignments recorded yet.
                    </td>
                  </tr>
                ) : (
                  res.rows.map((r, i) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-slate-500 tabular-nums">
                        {i + 1}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-bold tabular-nums">#{r.seq}</td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-slate-900">
                        {r.booking_ref}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">{r.plate_no}</p>
                        <p className="text-[11px] text-slate-500">{r.driver_name}</p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">{r.destination_name}</td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums">
                        {(Number(r.planned_kg) / 1000).toFixed(3)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {new Date(r.adjusted_deadline).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <StatusBadge
                          label={r.state.replaceAll('_', ' ')}
                          tone={
                            r.state === 'completed'
                              ? 'success'
                              : r.state === 'cancelled' || r.state === 'expired'
                                ? 'blocked'
                                : 'caution'
                          }
                        />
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
