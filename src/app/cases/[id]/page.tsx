import { redirect, notFound } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { CaseDetailClient } from './CaseDetailClient';

export const dynamic = 'force-dynamic';

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireSessionActor(['driver', 'case_worker']).catch(() => null);
  if (!actor) redirect('/login');

  const { id } = await params;
  const caseRes = await query<{
    id: string;
    ticket_code: string;
    reporter_id: string;
    category: string;
    jurisdiction: string;
    landmark: string | null;
    narrative: string;
    owner_queue: string;
    status: string;
    occurred_at: string;
    plate: string;
    site_name: string;
  }>(
    `SELECT c.id, c.ticket_code, c.reporter_id, c.category, c.jurisdiction, c.landmark,
            c.narrative, c.owner_queue, c.status, c.occurred_at, v.plate, s.name AS site_name
     FROM cases c
     JOIN trips t ON t.id = c.trip_id
     JOIN vehicles v ON v.id = t.vehicle_id
     JOIN sites s ON s.id = t.site_id
     WHERE c.id = $1`,
    [id],
  );
  const row = caseRes.rows[0];
  if (!row) notFound();
  if (actor.membership.role === 'driver' && row.reporter_id !== actor.userId) {
    notFound();
  }

  const eventsRes = await query<{
    id: string;
    action: string;
    public_update: string | null;
    private_note: string | null;
    delivery_state: string;
    created_at: string;
    actor_name: string;
  }>(
    `SELECT ce.id, ce.action, ce.public_update, ce.private_note, ce.delivery_state,
            ce.created_at, u.display_name AS actor_name
     FROM case_events ce
     JOIN users u ON u.id = ce.actor_id
     WHERE ce.case_id = $1
     ORDER BY ce.created_at ASC`,
    [id],
  );

  const isCaseWorker = actor.membership.role === 'case_worker';

  return (
    <AppShell
      actor={actor}
      title={`${row.ticket_code} · ${row.category}`}
      subtitle={`${row.site_name} · Vehicle ${row.plate} · ${row.jurisdiction}`}
    >
      <CaseDetailClient
        isCaseWorker={isCaseWorker}
        caseData={{
          id: row.id,
          ticketCode: row.ticket_code,
          category: row.category,
          jurisdiction: row.jurisdiction,
          landmark: row.landmark,
          narrative: row.narrative,
          ownerQueue: row.owner_queue,
          status: row.status,
          occurredAt: row.occurred_at,
        }}
        initialEvents={eventsRes.rows.map((e) => ({
          id: e.id,
          action: e.action,
          publicUpdate: e.public_update,
          privateNote: isCaseWorker ? e.private_note : null,
          deliveryState: e.delivery_state,
          createdAt: e.created_at,
          actorName: isCaseWorker ? e.actor_name : 'Case Desk',
        }))}
      />
    </AppShell>
  );
}
