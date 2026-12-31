# CoalFlow v3 · Architecture & Schema Decisions

## 1. Preserving the Existing Runnable Next.js App vs. Greenfield NestJS/Flutter Monorepo
- **Context:** The workspace `c:\Pugarch\coal-management` already contained a working Next.js 16 + React 19 + Tailwind CSS 4 + PostgreSQL/`@electric-sql/pglite` application with passing unit and integration tests (`quota.test.mjs`, `tests/domain.test.ts`, `tests/integration.test.ts`). Local tooling has Node `v24.22.1` and npm `11.19.1`, with **no** `pnpm`, `docker`, `psql`, `redis-cli`, or `flutter` SDK installed.
- **Decision:** Preserve existing user work and evolve the repository in-place to meet CoalFlow v3 contracts (design tokens, 3 locales, OpenAPI 3.1 contract, additive SQL migration `003_v3_foundation.sql`, spotlight tour, linked KPI API, carrier sublimits, exit/delivery confirmation, org feature flags, and offline sync endpoints). Do **not** scaffold fake/unrunnable NestJS or Flutter binaries when their toolchains are absent.
- **Consequence:** Every route, migration, and test added in this session is genuinely runnable and verified with `npm run typecheck`, `npm test`, and `npm run build`.

## 2. Strict PostgreSQL Only (No Embedded Database Fallback)
- **Context:** CoalFlow must operate strictly on PostgreSQL for real transactional locking, constraints, and environment parity.
- **Decision:** Removed `@electric-sql/pglite` and the `.pglite/` directory completely. `src/server/db.ts` requires `DATABASE_URL` and connects exclusively through `pg` (`Pool`) to PostgreSQL (Neon). All CLI scripts (`db:migrate`, `db:seed`) and integration tests (`npm test`) load `.env.local` and run directly against PostgreSQL.

## 3. Additive Schema Refinements (`db/migrations/003_v3_foundation.sql`)
Added tables:
- `preferences` — `(user_id, surface)` unique; stores `locale` (`en-IN` | `hi-IN` | `or-IN`), `reduced_motion`, `density`, `saved_filters_json`.
- `onboarding_progress` — `(membership_id, surface, tour_key, tour_version)` unique; tracks `unseen` | `active` | `completed` | `skipped` per membership & surface.
- `org_settings` — `gps_enabled` (default `false`), `finance_enabled` (default `false`), `max_vehicles`, `max_drivers`, `max_trips_daily`, `quota_timezone`, `revision`.
- `policy_versions` — immutable `(site_id, revision)` quota & QR mode (`trip` | `vehicle` | `both`) definitions.
- `usage_counters` — `(org_id, metric, period_key)` unique for configurable volume limits.
- `scan_events` — gate scan audit log without raw QR token contents.
- `destinations`, `deliveries`, `delivery_events` — destination confirmation and short-receipt dispute workflow (`awaiting_receipt` | `delivered` | `disputed`).
- `change_log` — monotonic `seq` delta feed per `scope_key` for offline mobile sync.

Added columns on existing tables:
- `nominations`: `cap_kg BIGINT` (nullable for legacy rows; enforced against parent `approved_kg` when present), `held_kg BIGINT`, `lifted_kg BIGINT`, `version BIGINT`.
- `passes`: `mode TEXT` (`trip` | `vehicle`, default `trip`), `nomination_id UUID`, `vehicle_id UUID`.
- `visits`: `tare_kg BIGINT`, `gross_kg BIGINT`, `exit_gate_id TEXT`, `exit_officer_id UUID`, `exit_at TIMESTAMPTZ`.

## 4. Safe Offline Sync Semantics
- `POST /api/v1/sync/push` persists idempotent commands keyed by `(actor_id, route, idempotency_key)` and returns `conflict` on payload hash mismatch.
- `gate.admit` and `request.approve` pushed through the offline queue explicitly return `needs_review` / `ONLINE_CONFIRMATION_REQUIRED` — never silently granting admission or commercial approval offline.

## 5. Pending Stakeholder Decisions (from §13)
Synthetic defaults remain active until written stakeholder sign-off:
- Shortfall handling: hold pending review, no implicit partial approval.
- Lifting calendar: all local calendar days in `Asia/Kolkata`.
- Destination tolerance: zero automatic tolerance (any `receivedKg < expectedKg` opens `disputed` without altering mine lift).
- Optional modules: `gps_enabled = false`, `finance_enabled = false`.

## 6. Confirmed Consolidated Spec Updates (2026-12-31)
See [`docs/mcl-consolidated-spec.md`](./mcl-consolidated-spec.md) for the full approved baseline:
1. **Two-Tier Priority Timer + Cross-Area `claim_lock_token`:** Extends the existing 3-destination ranked FIFO queue (`queue_preferences`). Phase A Association window transitions to Phase B open fallback at `fallback_opens_at`; cross-area auto-match uses atomic `claim_lock_token`.
2. **Dynamic Permission Module (No Self-Approval):** Transporters/Associations may *request* a 30-min gate countdown pause/extension, but require reason, evidence, cap, and independent approval (District Admin / Site Supervisor / MCL Gate).
3. **Software/Manual-First Hardware Boundary:** Boom barrier (`boom_barrier_enabled`) and weighbridge hardware remain behind feature flags with audited manual override fallbacks during Phase 2.
4. **No Association Lockout (Strict FCFS After Fallback):** Trucks added by Associations after `fallback_opens_at` join strictly by portal check-in timestamp (FCFS).
