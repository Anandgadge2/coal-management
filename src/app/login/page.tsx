import { DEMO_ACCOUNTS } from '../../../db/seed-data';
import { getSessionActor } from '@/server/auth';
import { LoginClient } from './LoginClient';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const actor = await getSessionActor();

  return (
    <LoginClient
      currentUserId={actor?.userId ?? null}
      accounts={DEMO_ACCOUNTS.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        role: a.role,
        orgName: a.orgName,
        label: a.label,
      }))}
    />
  );
}
