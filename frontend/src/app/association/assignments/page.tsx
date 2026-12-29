import { redirect } from 'next/navigation';
import { getSessionActor, hasAnyPermission } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';
import { AssignmentsClient, type AssignmentRow } from './AssignmentsClient';

export const dynamic = 'force-dynamic';

export default async function AssignmentsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  const [assignRes, waitingRes, openBkRes] = await Promise.all([
    query<AssignmentRow>(
      `SELECT a.id, qe.seq::text, tb.reference AS booking_ref, v.plate AS plate_no,
              d.full_name AS driver_name, dst.name AS destination_name,
              a.planned_kg::text, a.adjusted_deadline::text, a.state,
              (SELECT p.short_ref FROM passes p WHERE p.trip_id = a.trip_id AND p.revoked_at IS NULL ORDER BY p.created_at DESC LIMIT 1) AS pass_ref
       FROM assignments a
       JOIN queue_entries qe ON qe.id = a.entry_id
       JOIN transport_bookings tb ON tb.id = a.booking_id
       JOIN destinations dst ON dst.id = tb.destination_id
       JOIN vehicles v ON v.id = qe.vehicle_id
       JOIN drivers d ON d.id = qe.driver_id
       ORDER BY a.assigned_at DESC
       LIMIT 500`,
    ),
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM queue_entries WHERE status = 'waiting'`),
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM transport_bookings WHERE status = 'open'`),
  ]);

  const canRunMatch = hasAnyPermission(actor, ['queue.decide', 'roles.manage']);

  return (
    <AppShell
      actor={actor}
      title="Trip Assignments"
      subtitle="Automated FIFO trip assignments and 30-minute reporting deadlines."
    >
      <AssignmentsClient
        initialRows={assignRes.rows}
        waitingQueueCount={waitingRes.rows[0]?.cnt ?? 0}
        openBookingCount={openBkRes.rows[0]?.cnt ?? 0}
        canRunMatch={canRunMatch}
      />
    </AppShell>
  );
}
