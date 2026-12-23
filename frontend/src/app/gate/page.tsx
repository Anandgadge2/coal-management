import { redirect } from 'next/navigation';
import { requireSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { GateClient } from './GateClient';

export const dynamic = 'force-dynamic';

export default async function GatePage() {
  const actor = await requireSessionActor(['gate_officer', 'supervisor']).catch(() => null);
  if (!actor) redirect('/login');

  return (
    <AppShell
      actor={actor}
      title="Gate check & admission"
      subtitle="Verify trip pass, compare physical plate and driver, then admit while online."
    >
      <GateClient siteName={actor.membership.siteName || 'Talcher Lingaraj Siding'} />
    </AppShell>
  );
}
