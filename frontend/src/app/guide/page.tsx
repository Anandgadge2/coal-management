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
      {/* Obsidian & Amber Quick-Jump Pills */}
      <nav
        aria-label="Field guide sections"
        className="flex flex-wrap items-center gap-2"
      >
        {TOPICS.map(({ id, num, title }) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex h-9 items-center gap-1.5 border border-white/15 bg-[#111111] px-3.5 text-xs font-semibold text-neutral-200 transition hover:border-[#f59723] hover:text-[#f59723]"
          >
            <span className="font-mono text-[11px] text-[#f59723]">{num}</span>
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
            className="scroll-mt-32 border border-white/10 bg-[#111111] p-5 sm:p-6 transition hover:border-[#f59723]/55"
          >
            <div className="flex items-center gap-3 mb-4">
              <span className="inline-grid h-10 w-10 shrink-0 place-items-center border border-[#f59723]/30 bg-[#f59723]/10 text-[#f59723]">
                <Icon size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#f59723]">
                  Step {num}
                </p>
                <h2 className="text-base font-bold uppercase tracking-wide text-white">
                  {title}
                </h2>
              </div>
            </div>
            <ol className="space-y-3">
              {steps.map((step, idx) => (
                <li
                  key={step}
                  className="flex items-start gap-3 text-sm leading-relaxed text-neutral-300"
                >
                  <span className="mt-0.5 inline-grid h-5 w-5 shrink-0 place-items-center border border-[#f59723]/40 bg-[#f59723]/10 font-mono text-[11px] font-bold text-[#f59723]">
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
            className="inline-flex h-10 items-center border border-white/25 bg-black/50 px-4 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#f59723] hover:text-[#f59723]"
          >
            View Workflow
          </Link>
          <Link
            href="/login"
            className="inline-flex h-10 items-center gap-1.5 bg-[#f59723] px-5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
          >
            Sign In
            <ArrowRight size={14} />
          </Link>
        </>
      }
    >
      {content}
    </PublicPageShell>
  );
}
