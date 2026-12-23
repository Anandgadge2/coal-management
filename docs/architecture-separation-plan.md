# CoalFlow · Frontend / Backend Separation Plan & Critic Review

Date: 2026-12-23  
Status: Phase 1 implemented (`backend/` Express service added alongside live Next.js app)

## 1. Current State & Problem Statement
- Currently, the **live Vercel deployment** (`coal-management-frontend.vercel.app`) builds directly from the repository root (`.`), serving both Next.js UI pages and `/api/v1/*` route handlers.
- The user wants a clean two-folder separation:
  - `frontend/` — Next.js App Router UI only
  - `backend/` — Standalone Express + Node.js REST API connecting strictly to PostgreSQL (`DATABASE_URL`)

## 2. Critical Review (Why We Must NOT Blindly `git mv src frontend` Right Now)
Acting as a principal engineer & critic, moving root `src/` → `frontend/` in a single commit would cause **three immediate production failures**:
1. **Vercel Build Failure**: Vercel's project Root Directory is currently `.`. Moving `package.json` and `src/` into `frontend/` without updating Vercel settings will break auto-deploy immediately.
2. **Broken Relative Imports & Config Paths**: `db/migrations`, `db/seed-data.ts`, `packages/i18n`, `packages/contracts`, `tests/`, and `next.config.ts` all resolve relative to the repo root.
3. **Auth Cookie Cross-Origin Complexity**: Once `frontend/` (e.g., `app.coalflow.in`) and `backend/` (e.g., `api.coalflow.in`) run on separate origins, `HttpOnly` session cookies require explicit CORS `credentials: true` + `SameSite=None; Secure` (or a Next.js rewrite proxy `/api/v1/*` → `BACKEND_URL/api/v1/*`).

## 3. Safe Zero-Downtime Phased Migration Plan

### Phase 1 (Completed in this session)
- Add standalone **`backend/`** Express + Node.js + TypeScript + PostgreSQL (`pg`) API service:
  - `backend/package.json` & `backend/tsconfig.json`
  - `backend/src/server.ts` with `helmet` headers, CORS allowlist, `/health`, `/api/v1/auth/login` (single-query Neon login), `/api/v1/listings`, and `/api/v1/dashboard`
  - `backend/.env.example` (never stores real credentials)
- Keep live root Next.js deployment green and unaffected while hardening DB pool (`keepAlive: true`), single-query login, Motion animations, and fluid full-width responsive UI.

### Phase 2 (Next — Deploy `backend/` Independently)
1. Provision a Node host for `backend/` (Render, Railway, Fly.io, AWS ECS, or Google Cloud Run) with `DATABASE_URL` (`sslmode=verify-full`), `SESSION_SECRET`, and `FRONTEND_ORIGIN`.
2. Verify `GET /health` returns `{ "ok": true, "database": "postgresql" }`.
3. Port remaining `/api/v1/*` handlers (`allocations`, `nominations`, `trips`, `passes`, `gate`, `visits`, `deliveries`, `cases`, `reports`, `settings`, `tours`, `sync`) from `src/app/api/v1/` into `backend/src/routes/`.

### Phase 3 (Cutover to `frontend/` + `backend/`)
1. Add a Next.js rewrite rule in `next.config.ts` forwarding `/api/v1/:path*` to `process.env.BACKEND_URL/api/v1/:path*` (keeps `SameSite=Lax` cookies first-party!).
2. Move Next.js app files into `frontend/` and **simultaneously** update Vercel Project Settings → Root Directory = `frontend`.
3. Run full end-to-end smoke test against live PostgreSQL before removing legacy root route handlers.

## 4. Risks & Mitigations
| Risk | Mitigation |
|---|---|
| Remote Neon latency (`us-east-2` ↔ India) | Co-locate `backend/` and Neon in the same AWS region (e.g., `ap-south-1` Mumbai or `us-east-2`), keep TCP pool warm (`keepAlive: true`) |
| Cross-origin cookie failure | Prefer Next.js rewrite proxy so browser sees first-party `/api/v1/*` |
| Duplicate DB migrations | Keep `db/migrations/*.sql` as the single source of truth shared by both services |
