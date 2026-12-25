import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, ArrowRight, Sparkles } from 'lucide-react';
import { PublicPageShell } from '@/components/PublicChrome';
import { RELEASE_NOTES } from '@/lib/publicData';

export const metadata: Metadata = {
  title: 'Release Notes · CoalFlow',
  description:
    'Chronological release notes, security updates, and operational feature improvements for the CoalFlow platform.',
};

const TAG_STYLES: Record<string, string> = {
  'Major Release': 'bg-[#f59723]/15 text-[#f59723] border-[#f59723]/40',
  Feature: 'bg-blue-500/15 text-blue-300 border-blue-400/35',
  Security: 'bg-rose-950/40 text-rose-300 border-rose-500/40',
  Operations: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
};

export default function UpdatesPage() {
  return (
    <PublicPageShell
      eyebrow="Changelog"
      title="Platform release notes"
      subtitle="Track every production release, quota engine improvement, and security hardening milestone across CoalFlow."
      action={
        <Link
          href="/workflow"
          className="inline-flex h-10 items-center gap-2 border border-white/25 bg-black/50 px-5 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#f59723] hover:text-[#f59723]"
        >
          <Sparkles size={14} className="text-[#f59723]" />
          Explore Workflow
        </Link>
      }
    >
      <div className="mx-auto max-w-5xl space-y-5">
        {RELEASE_NOTES.map((rel) => (
          <article
            key={rel.version}
            className="border border-white/10 bg-[#111111] p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="border border-[#f59723]/35 bg-[#f59723]/10 px-2.5 py-1 font-mono text-xs font-bold text-[#f59723]">
                  {rel.version}
                </span>
                <span
                  className={`border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    TAG_STYLES[rel.tag] ?? 'bg-white/10 text-neutral-300 border-white/20'
                  }`}
                >
                  {rel.tag}
                </span>
              </div>
              <span className="font-mono text-xs text-neutral-500">{rel.date}</span>
            </div>

            <h2 className="mt-4 text-base sm:text-lg font-bold uppercase tracking-wide text-white">
              {rel.title}
            </h2>

            <ul className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
              {rel.items.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-neutral-300"
                >
                  <CheckCircle2 size={15} className="mt-1 shrink-0 text-[#f59723]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}

        <div className="flex justify-end pt-2">
          <Link
            href="/login"
            className="inline-flex h-10 items-center gap-2 bg-[#f59723] px-6 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
          >
            Open CoalFlow Portal
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </PublicPageShell>
  );
}
