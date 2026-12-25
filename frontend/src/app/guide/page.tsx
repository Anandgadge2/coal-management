import Link from 'next/link';
import {
  ArrowLeft,
  Boxes,
  Truck,
  Scale,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { PublicPageShell } from '@/components/PublicChrome';
import { getSessionActor } from '@/server/auth';

const TOPICS = [
  {
    id: 'supply',
    num: '01',
    title: 'Supply and allocation',
    icon: Boxes,
    steps: [
      'Suppliers select New supply draft, set request times in IST, and enter the lifting dates. Check the quantity and policy before publishing.',
      'Buyers choose an open offer and submit a quantity. Keep the server-stamped receipt number — only approved requests reduce availability.',
      'In Request queue, review the earliest pending receipt for that listing. Clear filters if the next eligible receipt is hidden.',
    ],
  },
  {
    id: 'dispatch',
    num: '02',
    title: 'Dispatch and admission',
    icon: Truck,
    steps: [
      'Open the approved allocation and nominate a transporter with an optional cap. The dispatcher assigns a compliant vehicle and driver for the planned day.',
      'Drivers open My Trip Pass and present the current opaque QR pass at the gate.',
      'Gate officers verify the pass online, confirm the driver and physical plate, then admit the vehicle. Admission creates a quota hold atomically.',
    ],
  },
  {
    id: 'weights',
    num: '03',
    title: 'Settlement and reporting',
    icon: Scale,
    steps: [
      'Weigh operators record a site-unique slip, tare, gross, and net coal weight for the admitted visit.',
      'Unused reserved weight returns automatically to the free balance. Excess weight triggers an exception pending supervisor review.',
      'Open Reports to compare released, held, lifted, expired, free balances, and fulfillment rate. Filter service dates before exporting formula-safe CSV.',
    ],
  },
  {
    id: 'cases',
    num: '04',
    title: 'Private incident reports',
    icon: ShieldAlert,
    steps: [
      'Drivers open Report Incident and select the relevant trip (or submit without a trip when appropriate). Describe the issue and submit.',
      'Follow status updates and official acknowledgements in Cases. Private narratives are isolated from employers.',
      'External agency delivery is disabled in this pilot (EXTERNAL_DELIVERY=false); cases stay inside authorised internal queues.',
    ],
  },
];

export default async function Guide() {
  const actor = await getSessionActor().catch(() => null);
  const backHref = actor ? actor.membership.homePath || '/supply' : '/';
  const backLabel = actor ? 'Back to workspace' : 'Back to home';

  const content = (
    <div className="space-y-5">
      {/* High-contrast Quick-Jump Pills */}
      <nav
        aria-label="Field guide sections"
        className="flex flex-wrap items-center gap-2"
      >
        {TOPICS.map(({ id, num, title }) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-[var(--accent)] hover:bg-[var(--tint)] hover:text-[var(--accent-hover)]"
          >
            <span className="font-mono text-[11px] text-slate-400">{num}</span>
            <span>{title}</span>
          </a>
        ))}
      </nav>

      {/* Responsive 2-Column Section Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {TOPICS.map(({ id, num, title, icon: Icon, steps }) => (
          <section
            id={id}
            key={id}
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs transition hover:border-slate-300"
          >
            <div className="flex items-center gap-3 mb-4">
              <span className="inline-grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--tint)] text-[var(--accent)]">
                <Icon size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Step {num}
                </p>
                <h2 className="text-base font-bold tracking-tight text-slate-950">
                  {title}
                </h2>
              </div>
            </div>
            <ol className="space-y-3">
              {steps.map((step, idx) => (
                <li
                  key={step}
                  className="flex items-start gap-3 text-sm leading-relaxed text-slate-700"
                >
                  <span className="mt-0.5 inline-grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-100 font-mono text-[11px] font-bold text-slate-600">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );

  if (actor) {
    return (
      <AppShell
        actor={actor}
        title="Field guide"
        subtitle="From first request to final weight. Your active role determines which actions you can take."
        action={
          <Link
            href={backHref}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <ArrowLeft size={14} />
            {backLabel}
          </Link>
        }
      >
        {content}
      </AppShell>
    );
  }

  return (
    <PublicPageShell
      eyebrow="Operations manual"
      title="Field guide"
      subtitle="From first supply listing to final weighbridge settlement and private incident reporting."
      action={
        <>
          <Link
            href="/workflow"
            className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            View workflow
          </Link>
          <Link
            href="/login"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
          >
            Sign in
            <ArrowRight size={14} />
          </Link>
        </>
      }
    >
      {content}
    </PublicPageShell>
  );
}
