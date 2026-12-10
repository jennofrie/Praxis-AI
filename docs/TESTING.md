# Testing

| Layer | Command | Scope |
|---|---|---|
| Unit (114) | `npm run test:unit` | Pure engines: dates, funding, all six instruments (scoring, bands, boundaries, validation), reliable change, GAS, pricing, language linter, timeliness, attention rules, §34, evidence pack, `verifyDraft`, offline drafting (every report type verifies against its own pack), report sign-off checks, note structuring, prompt safety, consent gate, password hashing. |
| Database (55) | `npm run test:db` | Real PostgreSQL (`praxis_test`) as the app role. Covers RLS isolation (guessed IDs, cross-tenant writes, auth-table access, audit tampering), integrity triggers, authentication (lockout, per-IP throttling, deactivation, token hashing and expiry), clinical-record actions, measure actions, and the AI layer with a mocked provider, and the security-review regressions. |
| E2E (36) | `npm run test:e2e` | Playwright, desktop and Pixel 7. Covers auth flows and lockout, an open-redirect guard, the NEURAL landing (looping muted video, no-scroll, nav demo panels on desktop and phone, live demos) and overflow, the full record flow, cross-organisation 404, the measures safety flow, Today, Funding, Compliance and audit, settings, Report Studio through signed PDF, the Note Structurer, and the Caseload Agent. |

`npm run check` = typecheck, lint, unit, db and build. It is the gate for every phase and every PR.

## Principles

- **Test the rule, not the rendering.** Clinical logic has exact-value tests (for example, the Kiresuk–Sherman T-score of 63.69 for three goals at +1, and PHQ-9 18 → 11 as reliable improvement).
- **Prove isolation in the database.** The tenant tests run with no WHERE clause, to show RLS alone is enough.
- **No network in tests.** `tests/db/setup.ts` forces `PRAXIS_AI_PROVIDER=offline`. AI tests mock the provider adapter to simulate refusals and malformed output.
- **Property-style checks where it matters.** Every offline-drafted report type must verify with zero unknown citations, unsupported figures or uncited claims.

## Visual review

Set `E2E_SHOTS_DIR=/some/dir` to save full-page screenshots from the landing, record, measures, intelligence and AI specs.
