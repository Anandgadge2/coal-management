# CoalFlow · DPDP Act 2023 & VAPT Compliance Plan

Last updated: 2026-12-23  
Scope: Next.js portal, `/api/v1` endpoints, and PostgreSQL (Neon) persistence.

## 1. Controls Implemented in Code

| Domain | Control | File(s) | Status |
|---|---|---|---|
| **VAPT Headers** | HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, CSP (`frame-ancestors 'none'`, `object-src 'none'`), `poweredByHeader: false` | `next.config.ts` | ✅ Implemented |
| **Brute-Force Protection** | Sliding-window rate limit (15 req/min/IP) on `/api/v1/auth/login` | `src/server/security.ts`, `src/app/api/v1/auth/login/route.ts` | ✅ Implemented |
| **User Enumeration & Timing** | Generic invalid credential message, no password hints in errors, `crypto.timingSafeEqual` | `src/app/api/v1/auth/login/route.ts` | ✅ Implemented |
| **CSRF Defense** | Same-origin `Origin` check on sign-in + `SameSite=Lax`, `HttpOnly`, `Secure` cookies | `src/server/security.ts`, `src/app/api/v1/auth/login/route.ts` | ✅ Implemented |
| **Secret Hygiene** | Production `SESSION_SECRET` required (static fallback removed) | `src/server/auth.ts` | ✅ Implemented |
| **Database TLS** | Automatic promotion of `sslmode=require` → `sslmode=verify-full` | `src/server/db.ts` | ✅ Implemented |
| **Log Minimization** | Emails masked (`aa***@domain`) in login & DPDP audit events | `src/server/security.ts`, `src/app/api/v1/auth/login/route.ts` | ✅ Implemented |
| **DPDP Rights API** | Data Principal export (`GET /api/v1/me/privacy`) & audited correction/erasure/consent withdrawal requests (`POST /api/v1/me/privacy`) | `src/app/api/v1/me/privacy/route.ts` | ✅ Implemented |
| **DPDP Privacy Notice UI** | Dedicated `/privacy` page linked from `/profile` | `src/app/privacy/page.tsx` | ✅ Implemented |
| **Shared-Device Hygiene** | `sessionStorage` tour state cleared on Sign out; `Switch role` removed from portal sidebar | `src/components/AppShell.tsx` | ✅ Implemented |

## 2. Pre-Production Requirements (Cannot Be Completed by Code Alone)

- **Managed Identity & MFA**: Replace pilot `DEMO_PASSWORD` auth with managed OIDC / SAML + mandatory MFA for privileged roles (`AUTH_MODE=session` in production).
- **Distributed Rate Limiting**: Move in-memory rate limit buckets to Redis/Upstash or Vercel WAF rules for multi-region enforcement.
- **Data Fiduciary Legal Review**: Appoint a formal Data Protection Officer (DPO) / Grievance Officer, publish final retention schedules, and execute Data Processing Agreements (DPAs) with Neon/Vercel.
- **Independent VAPT & SAST/DAST**: Conduct accredited third-party penetration testing (OWASP ASVS Level 2) before live pilot launch.
- **Strict Nonce-Based CSP**: Replace `'unsafe-inline'`/`'unsafe-eval'` in `script-src` with per-request Next.js middleware nonces.
- **Credential Rotation**: Rotate any Neon database passwords or session secrets previously shared during setup.
