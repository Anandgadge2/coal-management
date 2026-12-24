import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';

export default async function WorkspacePage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  return (
    <AppShell actor={actor} title="Active Workspace" subtitle="Your current signed-in organisation, role, and permission scope.">
      <div className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Organisation</p>
          <p className="text-lg font-bold text-slate-900">{actor.membership.orgName}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active Role</p>
          <p className="text-lg font-bold text-slate-900">{actor.membership.roleName}</p>
        </div>
        {actor.membership.siteName && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Assigned Site</p>
            <p className="text-base font-semibold text-slate-900">{actor.membership.siteName}</p>
          </div>
        )}
        <div className="pt-2">
          <Link href={actor.membership.homePath || '/home'} className="inline-flex h-10 items-center rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white">
            Continue to Workspace →
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
