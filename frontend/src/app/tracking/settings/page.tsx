import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';

export default async function TrackingSettingsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return (
    <AppShell actor={actor} title="Tracking Preferences" subtitle="Optional GPS consent and retention settings (off by default).">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        GPS tracking is controlled at the organisation level in Settings. When disabled, no location permissions or background tracking jobs are activated on mobile devices.
      </div>
    </AppShell>
  );
}
