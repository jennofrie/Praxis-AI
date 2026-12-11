# Praxis — Agent Instructions

Praxis is an evidence-grounded clinical workbench for NDIS allied health clinicians (OT, psychology, physiotherapy, speech pathology). Product principle: **evidence before fluency**. AI drafts, deterministic code checks, and a clinician signs.

Before changing behaviour, read `docs/ROADMAP.md` (phase status) and the doc for the area you are touching: `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/AI_AGENTS.md`, `docs/CLINICAL_SAFETY.md` or `docs/DESIGN_SYSTEM.md`. `package.json` scripts are the source of truth for commands.

## Invariants (a change that breaks one is wrong, however good it looks)

- **Tenant isolation is enforced twice.** The app connects as `praxis_app` (NOBYPASSRLS). Tenant data is read and written only inside `withTenant(ctx, tx => …)` (`src/server/db/tenant.ts`), which sets `app.org_id` for the forced RLS policies. Code still filters by org. Browser code never touches the database.
- **Every Server Action and route handler resolves the user first** (`requireSession()` / `requireAdmin()`) and validates input with zod. `proxy.ts` is only an optimistic redirect.
- **Clinical records are append-only once signed.** Signed notes and reports, voided measures and the audit log are locked by triggers (`db/migrations/0005_*`). Corrections are amendments or new versions.
- **Clinical logic is pure.** Scoring, reliable change, GAS, funding forecasts, attention rules, linting and citation verification live in `src/domain/` with no I/O, and each has a Vitest file in `tests/unit/`.
- **AI is advisory and provenance-logged.** Every model call goes through `src/server/ai/` (consent gate, then provider selection, then an `ai_runs` row). Evidence is passed to models as delimited, untrusted data. Without a current `ai_processing` consent, only the offline engine may see a participant's data.
- **Migrations are forward-only.** Add `db/migrations/NNNN_name.sql`; the runner refuses an edited applied file. Every new tenant table needs `org_id`, RLS enable + force, the `tenant_isolation` policy, explicit grants (see `0004_rls_grants.sql`), and a same-organisation trigger for each foreign key to tenant data (see `0007_security_hardening.sql`).
- **Authorisation goes beyond tenancy.** Drafts are edited and signed by their author only; role, pricing and user administration are admin-only; the security model is in `SECURITY.md`.
- **Types are explicit.** No `any`; narrow `unknown` instead. Money is integer cents. Calendar dates are `'YYYY-MM-DD'` strings.
- **Copy uses NDIS person-first language** ("participant", never "patient"). Seed data is synthetic; the repository is public.

## Workflow

- Local stack: `npm run db:up && npm run db:migrate && npm run db:seed`, then `npm run dev`. The demo login is printed by the seed.
- Phase gate before every commit that changes code: `npm run check` (typecheck, lint, unit, db and build). Run `npm run test:e2e` when a user flow changed. Report anything skipped.
- Each feature change also updates its doc and a line in `CHANGELOG.md`. `docs/ROADMAP.md` is the living plan; tick work there, never in a new file.
- Design work follows `docs/DESIGN_SYSTEM.md` (Motionsites NEURAL): the tokens and glass recipes in `src/app/globals.css` and the primitives in `src/components/ui/`. Use semantic token classes (`bg-surface`, `text-ink-2`, `border-hair`), never raw hex. The landing page is built to the NEURAL spec in `src/app/neural.css`, scoped under `.neural`; change its locked coordinates only deliberately.
- Keep edits surgical and state your assumptions. When requirements are ambiguous, name the interpretations before choosing.
- Never inspect, print or commit `.env*`, credentials or real participant data.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
