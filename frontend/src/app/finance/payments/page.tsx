import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';

export default async function FinancePaymentsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return (
    <AppShell actor={actor} title="Payments & Receipts (Optional Finance)" subtitle="Disabled by default until payment provider credentials and tax rules are approved.">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        No live payment charges are enabled. Toggle <code>finance_enabled</code> in Settings once sandbox credentials are authorised.
      </div>
    </AppShell>
  );
}
