# CoalFlow · Coal Allocation, Dispatch & Gate Operations

Full-stack portal for fair monthly coal supply allocation, rolling/fixed quota buckets, fleet dispatch & QR trip passes, gate verification, weighbridge settlement, private driver incident routing, and operations reporting.

## Stack

- **Framework**: Next.js (App Router), strict TypeScript
- **Database**: PostgreSQL (`pg` when `DATABASE_URL` is set; zero-config `@electric-sql/pglite` fallback for local dev/tests)
- **Styling**: Tailwind CSS + `tokens.css` (Modern SaaS design system, `Asia/Kolkata` site timezone, `en-IN` tabular numbers)

## Quick Start (Local)

```bash
npm install
npm run typecheck
npm test
npm run dev
```

Open `http://localhost:3000` and select any seeded pilot role on `/login`.

## Routes

- `/login` — Role & organisation sign-in
- `/supply` — Supplier monthly supply drafts & publishing
- `/queue` — Strict FCFS request queue with shortfall & reason dialog
- `/offers` — Buyer published offers & numbered request receipts
- `/allocations/[id]` — Daily quota balance ("How much can I lift today?"), buckets & carrier nomination
- `/fleet` — Dispatcher truck/driver assignment & QR trip pass issuance/revocation
- `/driver` — Mobile-first driver trip pass QR & private incident reporting
- `/gate` — Mobile-first gate pass verification & physical admission
- `/weights` — Weighbridge slip posting & excess-load exception guard
- `/incidents/new` & `/cases/[id]` — Private driver complaint submission & case worker queue timeline
- `/reports` — Operations reports, ledger reconciliation & formula-safe CSV export
- `/settings` — Scoped memberships & open stakeholder decisions
