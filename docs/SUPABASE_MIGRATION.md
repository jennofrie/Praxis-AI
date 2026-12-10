# Migrating to Supabase

Praxis runs on plain PostgreSQL 17, so Supabase Postgres can host it without schema changes.

## Database only (recommended first step)

1. Create a Supabase project (Postgres 17).
2. Create the app role with RLS enforced:
   ```sql
   create role praxis_app login password '<strong secret>' nobypassrls;
   grant connect on database postgres to praxis_app;
   ```
3. Run the migrations as the owner: `DATABASE_ADMIN_URL=<supabase direct URL> npm run db:migrate`.
4. Point the app at the pooler as `praxis_app`: `DATABASE_URL=postgres://praxis_app:…@<pooler host>:6543/postgres`. Use **transaction** mode. `withTenant` sets `app.org_id` with `set_config(..., true)`, which is transaction-local, so it is safe with transaction pooling.
5. Leave PostgREST exposure off for these tables. Praxis does not use the Data API, and the `anon`/`authenticated` roles have no grants.

## Optional: Supabase Auth

App-managed auth can stay. To adopt Supabase Auth later:

- Replace `app_users.password_hash` and the `auth_*` functions with `auth.users` plus a profile row.
- Change `app_org()` and `app_user()` to read JWT claims (for example `auth.jwt() ->> 'org_id'`), or keep `withTenant` on the server with the service connection.
- Keep forced RLS and the integrity triggers exactly as they are.

## Not needed

The v1 Edge Functions are retired ([ADR 0002](adr/0002-retire-support-coordination-toolkit.md)). AI runs in the Next.js server.
