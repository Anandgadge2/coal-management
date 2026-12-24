import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

export default async function NotificationsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const res = await query<{
    id: string;
    title: string;
    summary: string;
    state: string;
    created_at: string;
  }>(
    `SELECT id, title, summary, state, created_at
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 50`,
    [actor.userId],
  );

  return (
    <AppShell actor={actor} title="Notifications" subtitle="Scoped operational alerts and updates.">
      <div className="space-y-3">
        {res.rows.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            You have no notifications right now.
          </div>
        ) : (
          res.rows.map((n) => (
            <div key={n.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-900">{n.title}</h3>
                <span className="text-xs text-slate-500">{new Date(n.created_at).toLocaleString('en-IN')}</span>
              </div>
              <p className="mt-1 text-sm text-slate-600">{n.summary}</p>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
