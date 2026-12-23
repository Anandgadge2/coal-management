# CoalFlow v3 · Test Report

Date: 2026-12-23  
Environment: Windows PowerShell, Node `v24.22.1`, npm `11.19.1`, **live Neon PostgreSQL** (`pg` pool; PGlite removed)

## Commands Run & Results

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | ✅ PASS (0 errors) |
| Reference Quota Tests | `node --test quota.test.mjs` | ✅ PASS (6 / 6) |
| Domain & Live PostgreSQL Integration + v3 Acceptance Tests | `node --env-file-if-exists=.env.local --import tsx --test tests/*.test.ts` | ✅ PASS (12 / 12) |
| Production Build | `npm run build` (Next.js 16.5.3 Turbopack) | ✅ PASS (all routes compiled) |

## Passing Test Summary (18 / 18)

### `quota.test.mjs` (6/6)
- `rolling day 4`
- `fixed day 4`
- `oldest first`
- `rounding`
- `period closed`
- `too much`

### `tests/domain.test.ts` & `tests/integration.test.ts` (6/6)
- `rolling vs fixed 3-day policy on day 4 (300 t over 30 days)`
- `ledger identity holds across holds, partial lifts, and expiry`
- `excess weight returns excess_exception without modifying holds`
- `tonnes parser and CSV formula escaping`
- `complaint routing covers all categories`
- `PostgreSQL end-to-end: idempotency, gate hold, weighbridge settlement & excess guard`

### `tests/v3-acceptance.test.ts` (6/6)
- `A03: integer rounding splits 1,000 kg across 3 days as 333, 333, 334`
- `A03: policy preview compares rolling vs fixed 3-day schedules on day 4`
- `A04: multi-carrier split enforces parent grant and blocks reducing below committed`
- `A12: expiring tonight excludes future and held quantities`
- `i18n: English, Hindi and Odia translations exist for core tour and error keys`
- `A10 & A11: v3 migration tables exist, optional flags default off, tour persists per membership`

## Unrun / Blocked Checks (Honest Disclosure)
- Live multi-connection PostgreSQL concurrency & lock contention benchmarks (no `psql`/Docker locally)
- Redis/BullMQ worker replay & dead-letter tests (no Redis locally)
- Flutter Android/iOS native builds, Drift SQLite encryption, and camera QR tests (no Flutter/Android/Xcode SDK locally)
- Multi-viewport browser screenshot audit (360–1440 px) and screen reader checks
