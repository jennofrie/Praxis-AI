# Development

## Setup

See the README quick start. `.env.local` overrides `.env`; both are gitignored. The dev database is `praxis` and the integration test database is `praxis_test`, both in the same container.

## Adding a feature safely

1. **Domain first.** Put any rule, score or calculation in `src/domain/<area>.ts` as a pure function, with a test in `tests/unit/`.
2. **Schema.** Add a new `db/migrations/NNNN_name.sql`; never edit an applied one. For a tenant table, add `org_id`, `enable` + `force` RLS, the `tenant_isolation` policy, grants, and an audit trigger if it holds clinical data. Run `npm run db:migrate && npm run db:migrate -- --test`.
3. **Server.** Queries take a `Tx` and a `TenantContext`. Actions live in a `'use server'` file that exports only async functions. They start with `requireSession()` (or `requireAdmin()`), validate with zod (`formObject`, `invalid`), run inside `withTenant`, and return `FormState` or redirect.
4. **AI.** Go through `runJsonTask` with a zod schema and an offline implementation. Pass record text through `wrapRecord`. Never send participant data around the consent gate.
5. **UI.** Use the design tokens and `form-kit` fields. Errors come back from the action state.
6. **Tests.** Unit for logic, `tests/db/*` for actions (`action-harness.ts` mocks only the session and navigation), and E2E for user flows.
7. **Docs.** Update the relevant doc and add a `CHANGELOG.md` line.

## Conventions

- No `any`. Narrow `unknown`.
- Money is integer cents. Dates are `'YYYY-MM-DD'` strings (`src/domain/dates.ts`, UTC arithmetic, Australia/Sydney for "today").
- Clinical copy is person-first and Australian English. "Participant", never "patient".
- Seed data is synthetic. The repository is public.

## Gotchas

- `next dev` appends an agent-rules block to `AGENTS.md`. Keep it.
- `npm run typecheck` uses `tsconfig.typecheck.json`, which skips the generated `.next` types. `next build` still validates routes.
- The seed replaces only the two demo organisations. To delete signed records there, it disables user triggers inside its transaction; foreign-key cascades still run.
- Playwright reuses a running dev server on port 3100 (`E2E_PORT`). Run `npm run db:seed` before E2E.
