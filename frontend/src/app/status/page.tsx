import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PublicPageShell } from '@/components/PublicChrome';
import { StatusClient } from './StatusClient';

export const metadata: Metadata = {
  title: 'System Status · CoalFlow',
  description:
    'Live operational status of CoalFlow API services, PostgreSQL ledger, QR pass verification, weighbridge ingestion, and notification routing.',
};

export default function StatusPage() {
  return (
    <PublicPageShell
      eyebrow="Service reliability"
      title="CoalFlow system status"
      subtitle="Real-time health for the CoalFlow ledger, QR gate pass verifier, manual weighbridge settlement pipeline, and private grievance desk."
      action={
        <Link
          href="/support"
          className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e0820f]"
        >
          Report an Issue
          <ArrowRight size={14} />
        </Link>
      }
    >
      <StatusClient />
    </PublicPageShell>
  );
}
