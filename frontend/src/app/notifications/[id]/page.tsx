import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Hash,
  Tag,
} from 'lucide-react';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';
import { formatShortId } from '@/domain/format';

interface NotificationDetailRow {
  id: string;
  template_key: string | null;
  title: string;
  summary: string;
  href: string | null;
  state: string;
  read_at: string | null;
  created_at: string;
}

function isSafeInternalHref(href: string | null | undefined): href is string {
  return Boolean(
    href && /^\/[a-zA-Z0-9_-][a-zA-Z0-9_/-]*(?:\?[a-zA-Z0-9_=&%-]*)?$/.test(href),
  );
}

function formatIst(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return `${new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })} IST`;
  } catch {
    return iso;
  }
}

function formatCategory(templateKey: string | null | undefined): string {
  if (!templateKey) return 'Operational Alert';
  return templateKey
    .replace(/[._-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function NotificationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  const { id } = await params;
  if (!id || id.length > 120) notFound();

  const existing = await query<NotificationDetailRow>(
    `SELECT id, template_key, title, summary, href, state, read_at, created_at
     FROM notifications
     WHERE id = $1 AND user_id = $2
     LIMIT 1`,
    [id, actor.userId],
  );

  let item = existing.rows[0];
  if (!item) notFound();

  // Automatically mark unread notification as read when its detail page is opened
  if (item.state === 'unread') {
    const updated = await query<{ read_at: string | null }>(
      `UPDATE notifications
       SET state = 'read', read_at = now()
       WHERE id = $1 AND user_id = $2
       RETURNING read_at`,
      [item.id, actor.userId],
    );
    item = {
      ...item,
      state: 'read',
      read_at: updated.rows[0]?.read_at ?? new Date().toISOString(),
    };
  }

  const category = formatCategory(item.template_key);
  const safeHref = isSafeInternalHref(item.href) ? item.href : null;
  const shortRef = formatShortId(item.id, 'NTF');

  return (
    <AppShell
      actor={actor}
      title={item.title}
      subtitle="Notification details and operational alert record."
      action={
        <Link
          href="/notifications"
          className="inline-flex h-9 items-center gap-2 border border-slate-200 bg-white px-3.5 text-xs font-bold uppercase tracking-wider text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723]"
        >
          <ArrowLeft size={14} />
          <span>All Notifications</span>
        </Link>
      }
    >
      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Top Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              <CheckCircle2 size={13} />
              <span>Read</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-700">
              <Tag size={12} />
              <span>{category}</span>
            </span>
          </div>

          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-500">
            <Hash size={12} />
            REF {shortRef}
          </span>
        </div>

        {/* Main Message Body */}
        <div className="space-y-6 p-6">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 inline-grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
              <Bell size={19} />
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="text-lg font-bold leading-snug text-slate-950">
                {item.title}
              </h2>
              <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-wrap break-words">
                {item.summary || 'No additional details were provided for this alert.'}
              </p>
            </div>
          </div>

          {/* Structured Metadata Grid */}
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <dt className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Clock3 size={12} className="text-[#f59723]" />
                <span>Received</span>
              </dt>
              <dd className="mt-1.5 font-mono text-xs font-semibold text-slate-900">
                {formatIst(item.created_at)}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <dt className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <CheckCircle2 size={12} className="text-emerald-600" />
                <span>Read At</span>
              </dt>
              <dd className="mt-1.5 font-mono text-xs font-semibold text-slate-900">
                {formatIst(item.read_at)}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <dt className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Tag size={12} className="text-[#f59723]" />
                <span>Category</span>
              </dt>
              <dd className="mt-1.5 text-xs font-semibold text-slate-900">
                {category}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <dt className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <ExternalLink size={12} className="text-[#f59723]" />
                <span>Linked Module</span>
              </dt>
              <dd className="mt-1.5 truncate font-mono text-xs font-semibold text-slate-900">
                {safeHref ?? 'None'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <Link
            href="/notifications"
            className="inline-flex h-10 items-center gap-2 border border-slate-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-slate-700 transition hover:border-[#f59723] hover:text-[#f59723]"
          >
            <ArrowLeft size={14} />
            <span>Back to notifications</span>
          </Link>

          {safeHref && (
            <Link
              href={safeHref}
              className="inline-flex h-10 items-center gap-2 bg-[var(--accent)] px-5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[var(--accent-hover)]"
            >
              <span>Open related module</span>
              <ExternalLink size={14} />
            </Link>
          )}
        </div>
      </article>
    </AppShell>
  );
}
