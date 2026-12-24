# CoalFlow Release 4 · Implementation & Production Readiness Status

Last updated: 2026-12-24  
Controlling spec: `ANTIGRAVITY.md` (Release 4 — Web portal + Android + iOS)  

## Verified Checks (Passed with Exit Code 0)

- `npm --prefix frontend run typecheck` (`tsc --noEmit`): **0 errors**
- `node --import tsx --test tests/fifo.test.ts tests/domain.test.ts` (in `frontend/`): **10/10 passed**
- `npm --prefix apps/mobile run typecheck` (`tsc --noEmit`): **0 errors**
- `npm --prefix frontend run build` (Next.js 16.5.3 Turbopack): **Compiled & built cleanly** (all portal pages + `/api/v1/**` routes, 75/75 static pages generated)

## Completed Architecture & Features

### Web Portal (`frontend/`)
- **Core Supply, Quota, Gate, Weighbridge & Grievances** (preserved from Release 3).
- **Release 4 Association & FIFO Platform**:
  - Migration `005_r4_association_fifo.sql` (auto-checked in `ensureDbReady()`).
  - Idempotent seed script `frontend/db/seed-r4.ts` (3 buyer destinations, `OD-POOL-1`, `RP-TALCHER-01`, active carrier membership, monthly schedule).
  - Domain engine `frontend/src/domain/fifo.ts` (integer trip estimation, 3 distinct destinations validation, overlapping delay interval union A22, adjusted 30-min deadline A20, exclusive booking quantity reconciliation).
  - Automated FIFO Match (`POST /api/v1/internal/match`): atomically ensures carrier nomination, creates `trips` row, stores hashed `passes` QR token digest, links `assignments.trip_id`, and notifies the driver in-app.
  - Combined scheduled worker (`POST /api/v1/cron/tick` + `frontend/vercel.json` `*/5 * * * *`): runs idempotent timeout cancellation + tail requeue and FIFO matching, secured by `CRON_SECRET` or supervisor/admin session.
  - Health probe (`GET /api/v1/health`) with DB connectivity & latency check.
- **Interactive Release 4 Pages**: `/allocations`, `/destinations`, `/associations`, `/association/members`, `/association/bookings`, `/association/queue`, `/association/assignments`, `/association/delays`, `/association/cancellations`, `/transport/new`, `/transport/bookings`, `/queue/check-in`, `/supply/schedules`, `/gate/arrival`, `/deliveries`, `/deliveries/disputes`, `/operations/exceptions`, `/cases/triage`, `/district`, `/admin/reporting-points`, `/admin/audit`, `/notifications`, `/reports/exports`, `/workspace`, `/home`.
- **Optional Modules (Flag-Gated Off by Default)**: `/tracking`, `/tracking/settings`, `/finance/invoices`, `/finance/payments`, `/finance/refunds`.

### Mobile App (`apps/mobile/` — Android `.apk` + iOS)
- Upgraded to **Expo SDK 58** (`expo@^58.1.5`, `react-native@0.88.2`, `react@19.3.0`, `typescript@~6.0.3`, `expo-font@~58.0.12`) matching current Expo Go.
- `eas.json` pinned to `"node": "22.16.0"` with `preview` Android APK build profile and iOS build profile.
- **Bearer Token Auth**: Sends `Authorization: Bearer <token>` on every request (and offline sync queue flushes), returned by `POST /api/v1/auth/login`.
- **Transporter / Owner Tabs**: Home, FIFO Check-In (real tap-to-select pickers from `/api/v1/master-options` — no raw UUID typing), Live Queue Monitor, Trips, Profile (EN/HI/OR + offline sync queue).
- **Driver Tabs**: Home (with 30-min reporting countdown), Trips (with offline-capable Delivery Proof submission), Digital QR Pass, Grievances (private offline-first submit + ticket history), Profile (EN/HI/OR + offline sync queue).

## Remaining Items Before Real-Money / Public Production Launch (Strict Critic List)

1. **Identity & Security**: Replace `DEMO_PASSWORD` in `frontend/src/app/api/v1/auth/login/route.ts` with real per-user hashed passwords (`argon2`/`scrypt`) or managed OIDC + MFA for privileged roles.
2. **Environment Secrets**: Configure strong `SESSION_SECRET` (min 32 chars), `CRON_SECRET`, and live `DATABASE_URL` in production hosting.
3. **Database Seed Execution**: Run `npm --prefix frontend run db:migrate` and `node --env-file-if-exists=.env.local --import tsx db/seed-r4.ts` against your target environment.
4. **Native Binaries & Device QA**: Run `eas build --platform android --profile preview` (from `apps/mobile/`) and `eas build --platform ios --profile preview`, then test camera QR scanning, offline restart/sync, and EN/HI/OR copy on physical Android and iOS devices.
5. **Encrypted Offline Mobile Storage**: Migrate `AsyncStorage` queue in `apps/mobile/src/lib/api.ts` to encrypted SQLite + `expo-secure-store` before storing sensitive production field records offline.
6. **Optional External Adapters**: Payment gateway sandbox callbacks (`finance_enabled`) and GPS tracking ingestion (`gps_enabled`) remain intentionally disabled until provider credentials and policies are signed off.
