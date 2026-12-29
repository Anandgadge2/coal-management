import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { formatShortId, formatTonnes } from '@/domain/format';

export default async function Schedule({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const actor = await requireSessionActor([
    'supplier_officer',
    'supervisor',
    'buyer',
    'administrator',
  ]).catch(() => null);
  if (!actor) redirect('/login');
  const buyer = actor.membership.role === 'buyer';
  // Use native fragment navigation for the buyer's highlighted offer.
  const ListingLink = buyer ? 'a' : Link;
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const { month } = await searchParams;
  const selected =
    month && /^20\d\d-(0[1-9]|1[0-2])$/.test(month) ? month : today.slice(0, 7);
  const start = new Date(selected + '-01T00:00Z');
  const shift = (n: number) =>
    new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + n, 1))
      .toISOString()
      .slice(0, 7);
  const { rows } = await query<{
    id: string;
    name: string;
    grade: string;
    start_day: string;
    end_day: string;
    remaining: string;
  }>(
    `
 SELECT l.id,s.name,l.grade,l.start_day::text,l.end_day::text,(l.total_kg-l.approved_kg)::text AS remaining
 FROM listings l JOIN sites s ON s.id=l.site_id
 WHERE l.status='published' AND l.start_day<$2::date AND l.end_day>=$1::date
 AND ($3::uuid IS NULL OR l.site_id=$3) ORDER BY l.start_day,s.name,l.id`,
    [
      selected + '-01',
      shift(1) + '-01',
      buyer ? null : actor.membership.siteId,
    ],
  );
  const days = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return (
    <AppShell
      actor={actor}
      title="Lifting calendar"
      subtitle="Published lifting periods in IST. The count on each day shows how many listings cover it."
    >
      <section className="schedule">
        <header>
          <h2>
            {start.toLocaleDateString('en-IN', {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            })}
          </h2>
          <Link href="/schedule">Today</Link>
          {selected > '2000-01' && (
            <Link aria-label="Previous month" href={'?month=' + shift(-1)}>
              <ChevronLeft />
            </Link>
          )}
          {selected < '2099-12' && (
            <Link aria-label="Next month" href={'?month=' + shift(1)}>
              <ChevronRight />
            </Link>
          )}
        </header>
        <div className="month">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
            <b key={day}>{day}</b>
          ))}
          {Array.from({ length: days }, (_, i) => {
            const date = selected + '-' + String(i + 1).padStart(2, '0');
            const count = rows.filter(
              (r) => r.start_day <= date && r.end_day >= date,
            ).length;
            return (
              <div
                key={date}
                aria-current={date === today ? 'date' : undefined}
                style={
                  i
                    ? {}
                    : { gridColumnStart: ((start.getUTCDay() + 6) % 7) + 1 }
                }
              >
                {i + 1}
                {count > 0 && <strong>{count}</strong>}
              </div>
            );
          })}
        </div>
        <h2>Listings this month</h2>
        {!rows.length && <p>No published lifting windows this month.</p>}
        {rows.map((row) => (
          <ListingLink
            key={row.id}
            href={
              buyer
                ? '/offers#listing-' + row.id
                : '/queue?listingId=' + formatShortId(row.id, 'LS')
            }
            className="scheduleItem"
          >
            <span>
              <strong>
                {row.name} · {row.grade}
              </strong>
              <small>
                {row.start_day} – {row.end_day}
              </small>
            </span>
            <span>{formatTonnes(Number(row.remaining))} unallocated</span>
            <ChevronRight size={18} />
          </ListingLink>
        ))}
      </section>
    </AppShell>
  );
}
