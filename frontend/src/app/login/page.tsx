import { DEMO_ACCOUNTS } from '../../../db/seed-data';
import { DEMO_PASSWORD } from '@/domain/rbac';
import { LoginClient } from './LoginClient';

// Fully static/instant login page: zero database round-trips needed on render!
export default function LoginPage() {
  const accounts = DEMO_ACCOUNTS.map((a) => ({
    id: a.id,
    name: a.name,
    email: a.email,
    role: a.role,
    orgName: a.orgName,
    label: a.label,
  })).sort((a, b) => a.label.localeCompare(b.label) || a.name.localeCompare(b.name));

  return (
    <LoginClient
      currentUserId={null}
      demoPassword={DEMO_PASSWORD}
      accounts={accounts}
    />
  );
}
