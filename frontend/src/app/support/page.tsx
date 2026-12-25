import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PublicPageShell } from '@/components/PublicChrome';
import { getSessionActor } from '@/server/auth';
import { SupportClient } from './SupportClient';

export const metadata: Metadata = {
  title: 'Support & Grievance Desk · CoalFlow',
  description:
    'Contact CoalFlow technical support, 24×7 gate & weighbridge desk, or the DPDP Act 2023 Data Protection Officer.',
};

export default async function SupportPage() {
  const actor = await getSessionActor().catch(() => null);

  return (
    <PublicPageShell
      actorName={actor?.displayName ?? null}
      actorRole={actor?.membership.roleName ?? null}
      destination={actor ? actor.membership.homePath : '/login'}
      eyebrow="Help & escalation"
      title="Support & Grievance Desk"
      subtitle="Reach our technical team, 24×7 colliery gate & weighbridge shift desk, or the Data Protection Officer — all aligned to Asia/Kolkata (IST)."
      action={
        <Link
          href={actor ? '/incidents/new' : '/login'}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          {actor ? 'File private incident' : 'Sign in for private case desk'}
          <ArrowRight size={14} />
        </Link>
      }
    >
      <SupportClient />
    </PublicPageShell>
  );
}
