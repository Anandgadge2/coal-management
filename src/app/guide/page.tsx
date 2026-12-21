import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { Brand } from '@/components/Brand';
import { getSessionActor } from '@/server/auth';
const topics = [
  [
    'supply',
    'Supply and allocation',
    'Suppliers select New supply draft, set request times in IST and enter the lifting dates. Check the quantity and policy before publishing.',
    'Buyers choose an offer and submit a quantity. Keep the receipt number. Only approved requests reduce availability.',
    'In Request queue, review the earliest pending receipt for that listing. Clear filters if the next receipt is hidden.',
  ],
  [
    'dispatch',
    'Dispatch and admission',
    'Open the approved allocation and nominate a transporter. The dispatcher assigns a vehicle and driver for the planned day.',
    'Drivers open My Trip Pass and present the current pass at the gate.',
    'Gate officers verify the pass online, confirm the driver and plate, then admit the vehicle. Admission reserves the planned quantity.',
  ],
  [
    'weights',
    'Settlement and reporting',
    'Weigh operators record a unique slip and the net coal weight for the visit.',
    'Unused reserved weight returns to the free balance. Excess weight requires exception review.',
    'Open Reports to compare released, held, lifted, expired and free amounts. Choose the service dates before exporting the lifting statement.',
  ],
  [
    'cases',
    'Private incident reports',
    'Drivers open Report Incident and select the relevant trip. Describe the incident and submit the report.',
    'Follow the ticket in Cases. Access is limited to the reporting driver and assigned case workers. External delivery is disabled in this pilot.',
  ],
];
export default async function Guide() {
  const actor = await getSessionActor();
  const content = (
    <div className="manual">
      <nav>
        {topics.map(([id, title]) => (
          <a className="secondary" key={id} href={'#' + id}>
            {title}
          </a>
        ))}
      </nav>
      {topics.map(([id, title, ...steps], i) => (
        <section id={id} key={id}>
          <h2>
            0{i + 1} · {title}
          </h2>
          <ol>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
  return actor ? (
    <AppShell
      actor={actor}
      title="Field guide"
      subtitle="From first request to final weight. Your role determines which actions you can take."
    >
      {content}
    </AppShell>
  ) : (
    <div className="landing">
      <header>
        <Link href="/">
          <Brand />
        </Link>
        <Link className="amber" href="/login">
          Sign in
        </Link>
      </header>
      <main className="content">
        <div className="pageTitle">
          <h1>Field guide</h1>
        </div>
        {content}
      </main>
    </div>
  );
}
