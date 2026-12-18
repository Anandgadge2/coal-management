import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';

export default async function CasesListPage() {
  const actor = await requireSessionActor(['driver', 'case_worker']).catch(() => null);
  if (!actor) redirect('/login');

  const isDriver = actor.membership.role === 'driver';
  const res = await query<{
    id: string;
    ticket_code: string;
    category: string;
    owner_queue: string;
    status: string;
    occurred_at: string;
    plate: string;
  }>(
    `SELECT c.id, c.ticket_code, c.category, c.owner_queue, c.status, c.occurred_at, v.plate
     FROM cases c
     JOIN trips t ON t.id = c.trip_id
     JOIN vehicles v ON v.id = t.vehicle_id
     ${isDriver ? 'WHERE c.reporter_id = $1' : ''}
     ORDER BY c.created_at DESC`,
    isDriver ? [actor.userId] : [],
  );

  return (
    <AppShell
      actor={actor}
      title={isDriver ? 'My incident tickets' : 'Incident case queues'}
      subtitle="Scoped strictly to the reporting driver and assigned case workers. External agency delivery is disabled in pilot."
    >
      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--line-soft)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">Cases</h2>
          <span className="text-xs text-[var(--muted)]">{res.rows.length} total</span>
        </div>
        {res.rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--muted)]">No cases in your scope.</div>
        ) : (
          <div className="divide-y divide-[var(--line-soft)]">
            {res.rows.map((c) => (
              <Link
                key={c.id}
                href={`/cases/${c.id}`}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--canvas)]"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--ink)]">{c.ticket_code}</span>
                    <span className="text-xs text-[var(--muted)]">{c.plate}</span>
                  </div>
                  <p className="text-xs text-[var(--muted)] capitalize">
                    {c.category} · Queue: {c.owner_queue.replace(/_/g, ' ')}
                  </p>
                </div>
                <StatusBadge
                  label={c.status.replace('_', ' ')}
                  tone={c.status === 'resolved' ? 'success' : 'accent'}
                />
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
