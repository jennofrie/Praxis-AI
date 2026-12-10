# Changelog

All notable changes to Praxis. Dates are in Australian format (day month year).

## [2.0.0] — unreleased (`rebuild/praxis-v2`)

A ground-up rebuild into an evidence-grounded clinical workbench for NDIS allied health. Rationale: [ADR 0001](docs/adr/0001-postgres-and-app-managed-auth.md) and [ADR 0002](docs/adr/0002-retire-support-coordination-toolkit.md).

### Phase 1: landing, login, signup
- New landing page with four interactive demonstrations, each running the production engines in the browser: an animated evidence chain (note → goal and measure links → reliable change → cited report sentence), a reliable-change explorer, a funding simulator, and a live language guard.
- Split-screen login and signup with an animated outcome trajectory, inline validation (first error per field), a password-strength meter and an open-redirect-safe `next` parameter.
- Pure domain engines, pulled forward with tests: `forecastBudget` (funding), six instruments with reliable change (`src/domain/measures`), and the clinical language linter (`src/domain/compliance/language.ts`).
- Playwright E2E suite (desktop and mobile) covering auth, lockout, redirects, landing interactions and horizontal overflow.

### Phase 0: foundations
- Local PostgreSQL 17 in Docker. Checksummed, forward-only SQL migrations.
- Forced row-level security on every tenant table. The app connects as a least-privilege `praxis_app` role through `withTenant()`.
- Integrity triggers: signed notes and reports are immutable, measures can only be voided (once, with a reason), and an append-only audit log records the actor for every clinical write.
- App-managed authentication: scrypt hashing, SHA-256-hashed opaque session tokens, sliding 12-hour sessions, and a five-failure lockout per email and IP.
- The "Clinical Editorial" design system (Fraunces, Geist, Geist Mono; paper/ink/clay tokens; light and dark), app shell and ⌘K palette.
- Security headers: CSP, frame denial, nosniff, referrer and permissions policies.

### Removed
- The v1 Supabase client app, 17 Edge Functions, unauthenticated `/api/ai/*` routes, the hardcoded admin email list and the outdated documentation (see ADR 0002 for where each v1 tool went).

## [1.x] — retired
The Supabase-based v1, including the SC toolkit and standalone AI tools. Available in git history before the `rebuild/praxis-v2` branch.
