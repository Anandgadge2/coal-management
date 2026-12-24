import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';

export default async function FinanceRefundsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return (
    <AppShell actor={actor} title="Credits & Refunds (Optional Finance)" subtitle="Disabled by default until finance module is enabled.">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        Credits and refunds require independent financial approval once the optional finance module is activated.
      </div>
    </AppShell>
  );
}
