import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

export default async function DistrictDashboardPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  const [waiting, cancels, delays, openCases] = await Promise.all([
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM queue_entries WHERE status = 'waiting'`),
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM assignment_cancellations`),
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM delay_reviews WHERE state = 'pending'`),
    query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM cases WHERE status <> 'resolved'`),
  ]);

  const cards = [
    { label: 'Trucks Waiting (FIFO)', value: waiting.rows[0]?.cnt ?? 0, href: '/association/queue' },
    { label: 'Timeout No-Shows', value: cancels.rows[0]?.cnt ?? 0, href: '/association/cancellations' },
    { label: 'Pending Delay Reviews', value: delays.rows[0]?.cnt ?? 0, href: '/association/delays' },
    { label: 'Open Grievances (Aggregate)', value: openCases.rows[0]?.cnt ?? 0, href: '/cases' },
  ];

  return (
    <AppShell
      actor={actor}
      title="District Monitor Dashboard"
      subtitle="Aggregate queue fairness, cancellation, delay, and grievance metrics. No private narratives exposed."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <a key={c.label} href={c.href} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{c.label}</p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">{c.value}</p>
          </a>
        ))}
      </div>
    </AppShell>
  );
}
