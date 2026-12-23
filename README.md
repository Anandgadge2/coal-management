# CoalFlow · Multi-Supplier Coal Allocation, Dispatch & Gate Operations (v3)

Full-stack portal for fair monthly coal supply allocation, rolling/fixed quota buckets, multi-carrier sublimit caps, fleet dispatch & dual-mode QR passes, gate verification, manual weighbridge settlement, exit verification, destination receipt confirmation, private driver incident routing, offline sync contracts, three-language UI (`en-IN`, `hi-IN`, `or-IN`), and role-specific spotlight onboarding.

## Stack

- **Web & API**: Next.js 16 (App Router), React 19, strict TypeScript, Tailwind CSS 4
- **Database**: PostgreSQL (`pg` when `DATABASE_URL` is set; zero-config `@electric-sql/pglite` fallback for local dev/tests)
- **Design Tokens**: `packages/design/tokens.json` → `src/app/tokens.css`
- **Localization**: `packages/i18n/messages.json` → `src/i18n/index.ts` (`en-IN`, `hi-IN`, `or-IN`)
- **API Contract**: `packages/contracts/openapi.json` (OpenAPI 3.1)

## Quick Start (Local)

```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

Open `http://localhost:3000` and select any seeded pilot role on `/login`.

## Database Migration & Seed

Migrations run automatically on first startup. To run explicitly:

```bash
npm run db:migrate
npm run db:seed
```

## Seeded Synthetic Demo Identities (`/login`)

| Role | Email | Organisation |
|---|---|---|
| Supplier Officer | `supplier@coalflow.demo` | Mahanadi Coalfields Ltd (MCL) |
| Buyer (Vedanta) | `vedanta@coalflow.demo` | Vedanta Aluminium Ltd |
| Buyer (Hindalco) | `hindalco@coalflow.demo` | Hindalco Industries Ltd |
| Dispatcher | `dispatch@coalflow.demo` | Kalinga Fleet Logistics |
| Driver | `driver@coalflow.demo` | Kalinga Fleet Logistics |
| Gate Officer | `gate@coalflow.demo` | Mahanadi Coalfields Ltd (MCL) |
| Weigh Operator | `weigh@coalflow.demo` | Mahanadi Coalfields Ltd (MCL) |
| Site Supervisor | `supervisor@coalflow.demo` | Mahanadi Coalfields Ltd (MCL) |
| Case Worker | `cases@coalflow.demo` | District Liaison & Case Desk |
| Administrator | `admin@coalflow.demo` | Mahanadi Coalfields Ltd (MCL) |

## Key Documentation & Artifacts

- `STATUS.md` — Milestone progress (M0–M5), verified items, and blocked toolchain items
- `docs/decisions.md` — Architecture & schema refinement log
- `docs/erd.md` — Mermaid Entity-Relationship Diagram
- `packages/contracts/openapi.json` — OpenAPI 3.1 API specification
- `packages/design/tokens.json` — Shared CoalFlow v3 design tokens
- `packages/i18n/messages.json` — English, Hindi, and Odia translation catalog
- `.env.example` — Environment variable template
