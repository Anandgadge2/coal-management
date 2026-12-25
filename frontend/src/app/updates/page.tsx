import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, ArrowRight, Sparkles } from 'lucide-react';
import { PublicPageShell } from '@/components/PublicChrome';
import { getSessionActor } from '@/server/auth';
import { RELEASE_NOTES } from '@/lib/publicData';

export const metadata: Metadata = {
  title: 'Release Notes · CoalFlow',
  description:
    'Chronological release notes, security updates, and operational feature improvements for the CoalFlow platform.',
};

const TAG_STYLES: Record<string, string> = {
  'Major Release': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Feature: 'bg-blue-50 text-blue-800 border-blue-200',
  Security: 'bg-rose-50 text-rose-800 border-rose-200',
  Operations: 'bg-amber-50 text-amber-800 border-amber-200',
};

export default async function UpdatesPage() {
  const actor = await getSessionActor().catch(() => null);

  return (
    <PublicPageShell
      actorName={actor?.displayName ?? null}
      actorRole={actor?.membership.roleName ?? null}
      destination={actor ? actor.membership.homePath : '/login'}
      eyebrow="Changelog"
      title="Platform release notes"
      subtitle="Track every production release, quota engine improvement, and security hardening milestone across CoalFlow."
      action={
        <Link
          href="/status"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Sparkles size={14} className="text-emerald-700" />
          System status
        </Link>
      }
    >
      <div className="max-w-4xl space-y-6">
        {RELEASE_NOTES.map((rel) => (
          <article
            key={rel.version}
            className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-sm font-bold text-slate-950 bg-slate-100 px-3 py-1 rounded-lg">
                  {rel.version}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    TAG_STYLES[rel.tag] ?? 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {rel.tag}
                </span>
              </div>
              <span className="font-mono text-xs text-slate-500">{rel.date}</span>
            </div>

            <h2 className="text-lg font-bold text-slate-950">{rel.title}</h2>

            <ul className="space-y-2 border-t border-slate-100 pt-4">
              {rel.items.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-700" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}

        <div className="flex justify-end">
          <Link
            href={actor ? actor.membership.homePath : '/login'}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            {actor ? 'Return to workspace' : 'Launch CoalFlow portal'}
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </PublicPageShell>
  );
}
