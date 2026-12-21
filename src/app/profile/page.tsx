import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
export default async function Profile() {
  const actor = await requireSessionActor().catch(() => null);
  if (!actor) redirect('/login');
  const { membership: m } = actor;
  return (
    <AppShell
      actor={actor}
      title="My profile"
      subtitle="Your current account and operating assignment."
    >
      <section className="profileCard">
        <div>
          <span className="initials">
            {actor.displayName
              .split(' ')
              .map((n) => n[0])
              .slice(0, 2)}
          </span>
          <h2>{actor.displayName}</h2>
        </div>
        <dl>
          {Object.entries({
            'Work email': actor.email,
            Role: m.role.replaceAll('_', ' '),
            Organisation: m.orgName,
            Site: m.siteName || 'No single site assigned',
            'Time zone': 'India Standard Time (UTC+05:30)',
          }).map(([key, v]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd className={key === 'Role' ? 'capitalize' : ''}>{v}</dd>
            </div>
          ))}
        </dl>
        <Link href="/login" className="primary">
          Switch account
        </Link>{' '}
        <Link className="secondary" href="/guide">
          Field guide
        </Link>
      </section>
    </AppShell>
  );
}
