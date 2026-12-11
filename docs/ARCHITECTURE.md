# Architecture

Praxis is one Next.js 16 application on top of a PostgreSQL 17 database. The browser never talks to the database. Pages are Server Components, mutations are Server Actions, and the only route handler streams report PDFs.

## Request flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as proxy.ts
  participant S as Server Component / Action
  participant T as withTenant()
  participant DB as PostgreSQL (praxis_app, forced RLS)
  B->>P: GET /app/participants/:id (cookie)
  P-->>B: 307 /login if no cookie (optimistic only)
  P->>S: continue
  S->>S: requireSession() → auth_resolve_session(sha256(token))
  S->>T: withTenant({orgId, userId}, tx => …)
  T->>DB: BEGIN; set_config('app.org_id'), set_config('app.user_id')
  T->>DB: queries (also filtered by org_id)
  DB-->>T: only this organisation's rows
  T->>DB: COMMIT (audit triggers have written audit_log rows)
  S-->>B: HTML / action result
```

## Layers

| Layer | Location | Rule |
|---|---|---|
| Domain | `src/domain/**` | Pure functions only: no I/O, no `Date.now()` unless injected. Every module has unit tests. |
| Server | `src/server/**` | `server-only` modules. Queries take a `TenantContext` or `Tx`. Actions start with `requireSession()` and validate with zod. |
| UI | `src/components/**`, `src/app/**` | Semantic design tokens. Client components receive data and call actions. |
| Database | `db/migrations/*.sql` | Forward-only. Tenant tables get `org_id`, forced RLS, a policy and explicit grants. |

## Decisions

- **Plain Postgres and app-managed auth** ([ADR 0001](adr/0001-postgres-and-app-managed-auth.md)). The schema ports to Supabase unchanged ([SUPABASE_MIGRATION.md](SUPABASE_MIGRATION.md)).
- **Retire the v1 standalone tools and the SC toolkit** ([ADR 0002](adr/0002-retire-support-coordination-toolkit.md)). Their useful ideas now live inside record-grounded workflows.
- **Deterministic first.** Anything that can be computed (scores, reliable change, forecasts, attention, linting, citation checks) is computed. Models only draft prose, and their output is verified.
- **One transaction per request** (`withTenant`). This is the price of database-enforced isolation, and it is negligible at practice scale.
- **Charts are hand-built SVG** (`TrendChart`, budget bars). There is no chart library.
- **PDFs are rendered on the server** with `pdf-lib` and standard fonts (WinAnsi-safe text mapping in `pdfSafe`).

## Authentication

- Passwords are hashed with scrypt (N=2^15, r=8, p=1), with NFKC normalisation and a constant-time compare. Unknown emails run a dummy verify.
- Sessions are 256-bit random tokens. Only their SHA-256 is stored. Cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production. Sessions slide with a 12-hour idle window.
- Lockout: 5 failures in 15 minutes per email and IP (failures since the last success).
- Auth tables (`user_sessions`, `login_attempts`) have **no** grants to the app role. Access goes only through `SECURITY DEFINER` functions (`auth_*`).

## Security headers

Set in `next.config.ts`: CSP (self-only connect; inline scripts for the Next runtime; `img-src` and `media-src` also allow the two Motionsites CDN hosts that serve the landing and sign-in footage), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, and HSTS in production.
