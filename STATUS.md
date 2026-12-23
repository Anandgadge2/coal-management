# CoalFlow v3 · Implementation Status

Last updated: 2026-12-23  
Controlling spec: CoalFlow v3.0 (`architecture.md`)  
Runtime verified: Node `v24.22.1`, npm `11.19.1` (Windows PowerShell)

## Toolchain / Environment Notes

| Tool | Status | Impact |
|---|---|---|
| Node.js / npm | ✅ Installed (`v24.22.1` / `11.19.1`) | Next.js portal, API routes, domain & PGlite tests run locally |
| PostgreSQL (`psql`) / Docker | ⚠️ Not installed locally | Using zero-config `@electric-sql/pglite` fallback for local dev/tests; `DATABASE_URL` + `pg` ready for production PostgreSQL |
| Redis / BullMQ | ⚠️ Not installed locally | Outbox table & idempotency tables exist in schema; async relay worker deferred until Redis/Docker available |
| Flutter SDK / Xcode / Android SDK | ⚠️ Not installed locally | Flutter native app (`apps/mobile`) cannot be compiled or device-tested in this environment |
| NestJS / Prisma monorepo | ⚠️ Preserved existing Next.js 16 modular app | Existing working repo (`src/app/api/v1/**`, `db/migrations/*.sql`, `tests/`) preserved and upgraded to v3 contracts |

## Milestones (M0–M5)

### M0 — Foundation, Design Tokens, 3 Languages & Spotlight Tour
- [x] **Shared design tokens** — `packages/design/tokens.json` and `src/app/tokens.css` updated to CoalFlow v3 palette (`#F5F6FA`, `#FFFFFF`, `#E5E6EF`, `#191B2D`, `#565B72`, `#EFEDFF`, `#5340C9`, `#412FA4`, semantic status tokens).
- [x] **Three-language catalog** — `packages/i18n/messages.json` and `src/i18n/index.ts` (`en-IN`, `hi-IN`, `or-IN`) covering navigation, tour copy, sync states, KPIs, and localized error codes.
- [x] **Language switcher** — Added in `AppShell` topbar with `localStorage` + `PUT /api/v1/preferences` persistence.
- [x] **First-login role-specific spotlight tour** — `src/components/SpotlightTour.tsx` + `GET /api/v1/me/tours` + `PUT /api/v1/me/tours/[key]` backed by `onboarding_progress` table. Supports Back, Next, Skip, Finish, Escape, and replay from Help button. Never triggers business mutations.
- [x] **OpenAPI 3.1 contract** — `packages/contracts/openapi.json` covering `/api/v1` endpoints, integer-kg strings, error schema, KPI card schema, and tour progress schema.
- [x] **Database migration 003** — `db/migrations/003_v3_foundation.sql` (additive; preserves `001_init.sql` and `002_rbac.sql`).

### M1 — Supply, FCFS Queue, Quota Engine, Multi-Carrier Caps & Linked KPIs
- [x] **FCFS listing → request → oldest approval → quota buckets** (preserved & verified from baseline).
- [x] **Policy preview API** — `POST /api/v1/sites/[id]/policies/preview` comparing rolling vs fixed 3-day windows.
- [x] **Multi-carrier sublimit caps** — `cap_kg`, `held_kg`, `lifted_kg` on `nominations`; `POST`/`PATCH /api/v1/allocations/[id]/nominations` enforce parent grant sum and block reducing cap below `held + lifted` under `FOR UPDATE` allocation lock (A04).
- [x] **Linked dashboard KPIs** — `GET /api/v1/dashboard` and `GET /api/v1/insights/[metric]/rows` return role-scoped KPIs with `asOf`, `snapshotId`, `routeKey`, `filters`, and reconciling detail rows (A12).

### M2 — Fleet, Dual QR Passes, Gate, Manual Weights, Exit & Destination Receipt
- [x] **Fleet, trips, pass issuance/revocation, gate verify/admit, weighbridge slip settlement** (preserved & verified).
- [x] **Dual QR mode schema** — `mode` (`trip` | `vehicle`), `nomination_id`, `vehicle_id` added to `passes`; `scan_events` audit table added.
- [x] **Exit gate verification** — `POST /api/v1/visits/[id]/exit` blocks exit when weight is missing or an exception is open (A07).
- [x] **Destination delivery confirmation & dispute** — `destinations`, `deliveries`, `delivery_events` tables; `POST /api/v1/trips/[id]/arrival` and `POST /api/v1/deliveries/[id]/decision` enforce no self-accept and open dispute on short receipt without changing mine lift (A07).

### M3 — Grievances & Offline Mobile Sync Contract
- [x] **Private grievance submission, routing & officer case queue** (preserved & verified).
- [x] **Offline sync API contract** — `change_log` table, `POST /api/v1/sync/push` (idempotent, never silently grants offline `gate.admit` or `request.approve`), `GET /api/v1/sync/pull` (cursor-based scoped delta sync).
- [ ] **Blocked locally:** Native Flutter offline Drift/SQLite app requires Flutter SDK, Android SDK, and macOS/Xcode for iOS.

### M4 — Settings, Optional Modules (GPS/Finance) & Reports
- [x] **Org settings & optional feature flags** — `org_settings` table defaults `gps_enabled = false`, `finance_enabled = false`, plus configurable `max_vehicles`, `max_drivers`, `max_trips_daily`; `GET`/`PUT /api/v1/settings/org` (A10).
- [x] **Formula-safe CSV lifting report** (preserved & verified).
- [ ] **Pending:** Sandbox payment provider adapter and GPS tracking session endpoints (kept disabled by default).

### M5 — Device, Security, Load & Pilot Readiness
- [ ] **Pending:** Browser screenshot audit across 360–1440 px viewports, load benchmark against real PostgreSQL + Redis, and real Android/iOS device verification.

## Next Executable Milestone
1. Wire the linked KPI cards (`GET /api/v1/dashboard`) and carrier `capKg` split editor directly into the `/allocations/[id]` and home dashboard UI.
2. Add the optional GPS/Finance feature-flag toggles and rolling/fixed policy preview panel to `/settings`.
3. Provision Docker/PostgreSQL + Redis + Flutter SDK in CI or local machine to run native mobile builds, NestJS/Prisma migration parity, and full concurrency load benchmarks.
