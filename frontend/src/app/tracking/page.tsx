import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';

export default async function TrackingPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  const res = await query<{ gps_enabled: boolean }>(
    `SELECT gps_enabled FROM org_settings WHERE org_id = $1`,
    [actor.membership.orgId],
  );
  const enabled = res.rows[0]?.gps_enabled === true;

  return (
    <AppShell
      actor={actor}
      title="Live Fleet Tracking (Optional GPS)"
      subtitle="Controlled by the organisation GPS feature flag. Disabled by default."
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        {!enabled ? (
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900">GPS tracking is currently disabled</h2>
            <p className="text-sm text-slate-600">
              No background location permissions or tracking jobs are active for your organisation.
              An administrator can enable this optional module in Settings when required.
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-700">GPS module enabled. No active tracking sessions reported.</p>
        )}
      </div>
    </AppShell>
  );
}
