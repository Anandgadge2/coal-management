import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';
import { ReadButton } from './ReadButton';

const pageSize = 25;

export default async function NotificationsPage({ searchParams }: {
  searchParams: Promise<{ filter?: string; page?: string }>;
}) {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const params = await searchParams;
  const unread = params.filter === 'unread';
  const requested = Number(params.page);
  const page = Number.isSafeInteger(requested) && requested > 0 && requested < 1000000 ? requested : 1;
  const base = unread ? '/notifications?filter=unread' : '/notifications';
  const pageLink = (n: number) => base + (unread ? '&' : '?') + 'page=' + n;
  const [result, count] = await Promise.all([
    query<{
      id: string;
      title: string;
      summary: string;
      href: string | null;
      state: string;
      created_at: string;
    }>(
      `SELECT id, title, summary, href, state, created_at
       FROM notifications
       WHERE user_id = $1 AND ($2::boolean = false OR state = 'unread')
       ORDER BY created_at DESC, id DESC
       LIMIT $3 OFFSET $4`,
      [actor.userId, unread, pageSize + 1, (page - 1) * pageSize],
    ),
    query<{ total: number }>(
      "SELECT count(*)::int AS total FROM notifications WHERE user_id = $1 AND state = 'unread'",
      [actor.userId],
    ),
  ]);
  if (!result.rows.length && page > 1) redirect(base);
  const total = count.rows[0]?.total ?? 0;

  return (
    <AppShell actor={actor} title="Notifications" subtitle="Operational alerts and updates for your account."
      action={total > 0 ? <ReadButton /> : undefined}>
      <nav aria-label="Filter notifications" className="flex gap-2 text-sm font-semibold">
        {['All', 'Unread (' + total + ')'].map((label, index) => (
          <Link key={label} href={index ? '/notifications?filter=unread' : '/notifications'}
            aria-current={Boolean(index) === unread ? 'page' : undefined}
            className="rounded-lg px-4 py-2 text-slate-600 aria-current:bg-[var(--tint)] aria-current:text-[var(--accent-hover)]">
            {label}
          </Link>
        ))}
      </nav>
      <div className="space-y-3">
        {!result.rows.length && (
          <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            {unread ? 'You have no unread notifications.' : 'You have no notifications right now.'}
          </p>
        )}
        {result.rows.slice(0, pageSize).map((item) => (
          <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-slate-900">{item.title}</h2>
              {item.state === 'unread' && <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">Unread</span>}
              <span className="ml-auto text-xs text-slate-500">
                {new Date(item.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{item.summary}</p>
            <div className="flex flex-wrap items-center gap-4 not-empty:mt-3">
              <Link
                href={`/notifications/${encodeURIComponent(item.id)}`}
                className="text-sm font-semibold text-[var(--accent-hover)] underline"
              >
                View details
              </Link>
              {item.state === 'unread' && <ReadButton id={item.id} />}
            </div>
          </article>
        ))}
      </div>
      {(page > 1 || result.rows.length > pageSize) && (
        <nav aria-label="Notification pages" className="flex gap-4 text-sm font-semibold">
          {page > 1 && <Link href={pageLink(page - 1)}>Previous</Link>}
          <span>Page {page}</span>
          {result.rows.length > pageSize && <Link href={pageLink(page + 1)}>Next</Link>}
        </nav>
      )}
    </AppShell>
  );
}
