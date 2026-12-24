import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';

export default async function ExportHistoryPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return (
    <AppShell actor={actor} title="Export History" subtitle="Downloadable lifting and reconciliation exports scoped to your permissions.">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <p className="text-sm text-slate-600">
          On-demand formula-safe CSV exports are generated live from PostgreSQL with exact integer kg quantities.
        </p>
        <Link href="/reports" className="inline-flex h-10 items-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white">
          Open Report Centre →
        </Link>
      </div>
    </AppShell>
  );
}
