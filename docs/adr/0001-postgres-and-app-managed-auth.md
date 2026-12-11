# ADR 0001 — Local PostgreSQL with forced RLS and app-managed auth

Date: 2026-12-10 · Status: accepted

## Context
v1 depended on a hosted Supabase project that is no longer running. Its pages queried the database from the browser, and its AI routes had no server-side auth check. The owner wants a local PostgreSQL backend now, with a later move to Supabase.

## Decision
- PostgreSQL 17 runs in Docker (`docker-compose.yml`, port 54329). Migrations are plain SQL with a checksum-verifying runner.
- The app connects as `praxis_app` (NOBYPASSRLS). Every tenant table has **forced** RLS keyed on `current_setting('app.org_id')`, set per transaction by `withTenant`.
- Auth is app-managed: scrypt password hashes, opaque 256-bit session tokens stored as SHA-256, and HttpOnly cookies. Lockout is per email+IP. Auth tables are reachable only through SECURITY DEFINER functions.
- All data access is server-side (Server Components, Server Actions, route handlers).

## Consequences
- The schema ports to Supabase unchanged: it is Postgres. RLS policies swap `app_org()` for a claim-based lookup if Supabase Auth is adopted.
- One transaction per request adds a small overhead, which is acceptable at practice scale.
- The app owns password reset and invites. These are listed on the roadmap.
