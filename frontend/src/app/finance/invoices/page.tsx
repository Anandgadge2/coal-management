import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

export default async function FinanceInvoicesPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const res = await query<{ finance_enabled: boolean }>(
    `SELECT finance_enabled FROM org_settings WHERE org_id = $1`,
    [actor.membership.orgId],
  );
  const enabled = res.rows[0]?.finance_enabled === true;

  return (
    <AppShell
      actor={actor}
      title="Invoices & Billing (Optional Finance)"
      subtitle="Controlled by the organisation finance feature flag. Disabled by default."
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        {!enabled ? (
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900">Finance & billing module is currently disabled</h2>
            <p className="text-sm text-slate-600">
              No payment gateway callbacks or invoicing workflows are active. Enable this optional
              module in Settings once tax rules and provider credentials are authorised.
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-700">Finance module enabled. Sandbox provider adapter ready for configuration.</p>
        )}
      </div>
    </AppShell>
  );
}
