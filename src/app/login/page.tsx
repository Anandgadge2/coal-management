import { DEMO_ACCOUNTS } from '../../../db/seed-data';
import { getSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { DEMO_PASSWORD } from '@/domain/rbac';
import { LoginClient } from './LoginClient';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const [actor, dbAccounts] = await Promise.all([
    getSessionActor().catch(() => null),
    query<{
      id: string;
      display_name: string;
      email: string;
      role: string;
      role_name: string | null;
      org_name: string;
    }>(
      `SELECT DISTINCT ON (u.id)
         u.id, u.display_name, u.email, m.role, r.name AS role_name, o.name AS org_name
       FROM users u
       JOIN memberships m ON m.user_id = u.id AND m.active = true
       JOIN organisations o ON o.id = m.org_id AND o.status = 'active'
       LEFT JOIN roles r ON r.key = m.role
       WHERE u.status = 'active'
       ORDER BY u.id, m.created_at ASC`,
    ).catch(() => ({ rows: [] })),
  ]);

  const rawAccounts =
    dbAccounts.rows.length > 0
      ? dbAccounts.rows.map((a) => ({
          id: a.id,
          name: a.display_name,
          email: a.email,
          role: a.role,
          orgName: a.org_name,
          label:
            a.role_name ||
            a.role
              .replaceAll('_', ' ')
              .replace(/\b\w/g, (c) => c.toUpperCase()),
        }))
      : DEMO_ACCOUNTS.map((a) => ({
          id: a.id,
          name: a.name,
          email: a.email,
          role: a.role,
          orgName: a.orgName,
          label: a.label,
        }));

  // Guarantee unique accounts sorted cleanly by role label & name
  const seen = new Set<string>();
  const accounts = rawAccounts
    .filter((a) => {
      if (seen.has(a.email)) return false;
      seen.add(a.email);
      return true;
    })
    .sort((a, b) => a.label.localeCompare(b.label) || a.name.localeCompare(b.name));

  return (
    <LoginClient
      currentUserId={actor?.userId ?? null}
      demoPassword={DEMO_PASSWORD}
      accounts={accounts}
    />
  );
}
