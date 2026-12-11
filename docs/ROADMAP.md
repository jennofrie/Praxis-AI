# Roadmap

The living plan for Praxis. Tick items here as they land. The product rationale is in [`superpowers/specs/2026-12-10-praxis-v2-design.md`](superpowers/specs/2026-12-10-praxis-v2-design.md), and what shipped in each phase is in [`CHANGELOG.md`](../CHANGELOG.md). The v2 task-level plan was retired once every phase was done.

Each phase ends on a **gate**: `npm run check` is green, the phase's E2E specs pass, and the flows have been reviewed in a real browser. The next phase starts only after its gate.

## v2 rebuild

| Phase | Scope | Status |
|---|---|---|
| 0 | Foundations: Docker Postgres, migrations, forced RLS, auth, design system, app shell, docs reset | ✅ Done |
| 1 | Landing page, login, signup | ✅ Done |
| 2 | Clinical record: participants, plans and budgets, goals + GAS, care team, consent, session notes (sign/amend), billing, timeline, seed | ✅ Done |
| 3 | Outcome Measures Lab: PHQ-9, GAD-7, K10, DASS-21, Barthel, TUG; reliable change; critical-item safety flags | ✅ Done |
| 4 | Deterministic intelligence: funding forecaster, Compliance Guard, attention engine, Today | ✅ Done |
| 5 | AI layer: providers + consent gate + provenance, Note Structurer, Report Studio, Caseload Agent | ✅ Done |
| 6 | Hardening and release: security review, full E2E, accessibility, docs, summary artifact, PR | ✅ Done |
| 6.1 | Design: Motionsites NEURAL across landing (built to spec), sign-in and every workspace tab; docs and screenshots | ✅ Done |

## Later (not scheduled)

- Migrate hosting to Supabase Postgres ([`SUPABASE_MIGRATION.md`](SUPABASE_MIGRATION.md)). Optionally swap app-managed auth for Supabase Auth.
- Invite colleagues by email and use per-participant care-team access scopes (today, access is organisation-wide).
- Audio dictation into the Note Structurer, and document upload (referrals, prior reports) as evidence items.
- More instruments where licensing allows: WHODAS 2.0 (12-item), Goal-based outcomes, LSP-16.
- An NDIS pricing catalogue importer from the published Excel price guide.
- Calendar and scheduling, with committed future sessions included in the funding forecast.
