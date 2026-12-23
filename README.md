# CoalFlow · Coal Allocation, Dispatch & Gate Operations (v3)

Separated two-folder architecture with a **Next.js 16 App Router** portal in `frontend/` and a standalone **Express 5 + Node.js + PostgreSQL** API in `backend/`.

## Folder Structure

```text
coal-management/
├── frontend/              # Next.js 16 App Router portal (React 19, Tailwind CSS 4, React Query, Framer Motion)
│   ├── src/               # App routes, components, domain logic, i18n, server helpers
│   ├── public/            # Static media (/haul.webp, /mine.svg, etc.)
│   ├── db/                # SQL migrations (001–004) & synthetic seed scripts
│   ├── packages/          # Shared design tokens, i18n catalog & OpenAPI 3.1 contract
│   ├── tests/             # Unit, PostgreSQL integration & v3 acceptance tests
│   └── .env.example
├── backend/               # Standalone Express 5 + Node.js + TypeScript + PostgreSQL API
│   ├── src/
│   │   ├── config/env.ts  # Environment loader & sslmode=verify-full normalizer
│   │   ├── db/pool.ts     # Keep-alive PostgreSQL connection pool
│   │   ├── routes/        # health, auth, listings
│   │   └── server.ts      # Express app with Helmet, CORS & JSON limits
│   └── .env.example
├── docs/                  # Architecture separation plan, DPDP/VAPT plan, ERD, decisions, test report
├── STATUS.md              # Milestone tracker (M0–M5)
└── README.md
```

## Quick Start

### 1. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run typecheck
npm test
npm run dev
```
Open `http://localhost:3000/login`.

> **Vercel Deployment Note:** Set **Project Settings → General → Root Directory** to `frontend`.

### 2. Backend (`backend/`)
```bash
cd backend
npm install
# Copy .env.example -> .env and set DATABASE_URL, SESSION_SECRET, FRONTEND_ORIGIN
npm run dev
```
Health check: `GET http://localhost:4000/health`

## Database Migration & Seed (PostgreSQL Only)
```bash
cd frontend
npm run db:migrate
npm run db:seed
```
CoalFlow strictly uses PostgreSQL (`pg` pool with `sslmode=verify-full` and `keepAlive: true`). No embedded fallback database is configured.

## Key Documentation
- [`STATUS.md`](./STATUS.md) — Milestone progress (M0–M5)
- [`docs/architecture-separation-plan.md`](./docs/architecture-separation-plan.md) — Frontend/backend separation plan & critic review
- [`docs/dpdpa-vapt-plan.md`](./docs/dpdpa-vapt-plan.md) — DPDP Act 2023 & VAPT security controls
- [`docs/decisions.md`](./docs/decisions.md) — Architecture & schema refinements
- [`docs/erd.md`](./docs/erd.md) — Mermaid ERD
- [`docs/test-report.md`](./docs/test-report.md) — Test execution report
