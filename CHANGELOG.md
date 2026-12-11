# Changelog

All notable changes to Praxis. Dates are in Australian format (day month year).

## [2.0.0] — unreleased (`rebuild/praxis-v2`)

A ground-up rebuild into an evidence-grounded clinical workbench for NDIS allied health. Rationale: [ADR 0001](docs/adr/0001-postgres-and-app-managed-auth.md) and [ADR 0002](docs/adr/0002-retire-support-coordination-toolkit.md).

### Design: Motionsites NEURAL
- The landing page is the Motionsites **NEURAL** specification, built exactly:
  - one viewport that never scrolls, with the autoplaying, looping light-painting video under its veil;
  - the locked 1536×1024 composition, with flow canvases for tablet and phone;
  - the CSS-only burger;
  - Sora variable at the spec's fractional weights, the gold-to-blue CTA glass, and the staged entrance timeline;
  - reduced motion pausing the video.
  The nav opens glass panels holding the live demos (reliable change, funding forecast, cited evidence, language guard). See [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md).
- **Sign-in and sign-up** share the footage and bar, with the form on panel glass and the title wiping open.
- **Workspace:**
  - one navy theme with the footage's still behind it, heavily veiled and without motion;
  - a glass sidebar with an active item in CTA glass, glass cards, the CTA glass as every primary button, and glass-active selected states;
  - `PageHeader` runs the NEURAL entrance on every tab.
  The light/dark toggle is removed.
- This replaces the short-lived QC-Voice-Agent design (Inter, white canvas, mouse-scrubbed hero), which the owner did not like. Its media sync script is gone.
- E2E covers the video attributes, the no-scroll rule, and the panels opening and closing from the nav (desktop and phone).
- Docs brought in line with the NEURAL system: AGENTS, ARCHITECTURE, SECURITY (CSP hosts, the video markup), ROADMAP and the v2 spec's design section. The completed v2 task plan (`docs/superpowers/plans/`) is retired; this changelog and the roadmap record what shipped.

### Phase 6: hardening and release
- An independent security review led to ten fixes, each with a regression test (see SECURITY.md). The main ones: no consent leak through agent history, per-account login caps, author-only report edits, same-organisation reference triggers, admin-only role and pricing changes, session revocation on password change, and the database bound to localhost.
- New and rewritten docs: README (with screenshots), ARCHITECTURE, DATA_MODEL, AI_AGENTS, CLINICAL_SAFETY, DESIGN_SYSTEM, DEVELOPMENT, TESTING, SUPABASE_MIGRATION, SECURITY and CONTRIBUTING.
- The offline agent words its funding answers more naturally.

### Phase 5: AI layer and agents
- **Provider layer** (`src/server/ai/`): Claude via the official `@anthropic-ai/sdk` (default `claude-opus-5-5`, structured outputs, explicit effort, server-side refusal fallbacks), Gemini via `@google/genai`, and a deterministic **offline engine**. The provider is chosen from server configuration only.
- **Consent gate**: participant data reaches a cloud model only with a current AI-processing consent; otherwise the offline engine drafts, and the UI says why. **Provenance**: every run writes `ai_runs` (provider, model, input hash, latency, tokens, outcome) and an `ai_run` audit event. **Resilience**: one repair retry for malformed output; refusals, timeouts and API errors fall back to the offline engine, with both runs logged. **Containment**: record text is passed in `<record>` delimiters with neutralised tags, and injection-like text is flagged. A per-clinician hourly AI budget applies.
- **Note Structurer**: raw note → SOAP, goal links (only the participant's real goals), suggested measures and risk cues, in the session composer.
- **Report Studio**: five report types (progress, FCA summary, §34 justification, plan reassessment, care handover). An evidence pack (P/F/G/S/M/R keys, including an S0 supports summary and a GAS T-score item) is built from the record. Drafting cites keys; `verifyDraft` rejects unknown keys and **figures not present in the cited evidence**, and lists uncited claims. Sign-off also requires no blocking language, no `[Clinician to complete …]` placeholders, and an attestation. It is re-checked on the server, versioned and locked. A server-rendered PDF carries an evidence appendix, the AHPRA signature and a verification line; drafts are watermarked.
- **Caseload Agent**: a manual tool loop over six read-only, tenant-scoped tools, with a receipts trace and links to the records it read. Participants without AI consent are withheld from cloud models. An offline intent router answers when no provider is configured. Conversations persist.
- Fixes found by tests: the sentence splitter now treats `…` as terminal; the offline drafter cites every sentence it writes.

### Phase 4: deterministic intelligence
- **Attention engine** (`src/domain/attention.ts`): an explainable, prioritised queue built from 13 rules. They cover reportable-incident deadlines, open risks, note timeliness, consent gaps and expiries, plans ending, budget over-burn, exhaustion and late under-use (capital budgets excepted), measurement cadence, and stale report drafts. An overdue Commission notification (100) ranks above a critical risk (97).
- **Today**: greeting, caseload KPIs, the attention queue (mine or practice-wide), the last 7 days, the practice pulse, and an onboarding checklist for new practices.
- **Funding**: caseload-wide forecasts per plan category with status filters and projected exhaustion dates.
- **Compliance Guard**: on-time note-signing rate (90 days), unsigned notes, consent register gaps, language findings in drafts, and measurement cadence. §34(1)(a)–(f) coverage engine for reports (`src/domain/compliance/section34.ts`).
- **Audit log** viewer with an entity filter. Reads of notes and measures are logged.
- **Settings**: profile (with AHPRA number), password change, practice details and governance rules (drive the queue), team management (add or deactivate colleagues), and an editable support-item catalogue. Shows AI provider status.
- Fix: form field IDs are unique per instance (`useId`), so two forms on one page never share label targets.

### Phase 3: Outcome Measures Lab
- Administer PHQ-9, GAD-7, K10, DASS-21, Barthel and TUG. Item-by-item forms show live progress and a score preview; scoring is repeated on the server, so a tampered form cannot change a score.
- A PHQ-9 item 9 endorsement shows a safety prompt immediately, before saving. On save, critical items raise a risk flag in the same transaction. A repeat finding escalates the existing live flag instead of duplicating it; a resolved flag never hides a new finding.
- Result pages show total, band, subscales (DASS-21), item responses, and change since the previous result and since baseline with reliable-change and cutoff verdicts.
- `TrendChart`, a server-rendered SVG: severity bands, the baseline ± reliable-change envelope and the clinical cutoff, with improvement always plotted upward.
- Void with reason (once, never rescored). Voided results are excluded from trends and listed separately.

### Phase 2: clinical record core
- Participants: list (filters, search), create/edit, a 360° workspace with tabs (Overview, Goals, Session notes, Measures, Funding, Reports, Safety & consent) and a unified timeline.
- NDIS plans and budget categories. Spend is derived from billable sessions priced against the practice's support catalogue, plus spend recorded for other providers. Per-category forecasts.
- Goals with five-level Goal Attainment Scales, attainment reviews, and the aggregate Kiresuk–Sherman T-score (`src/domain/gas.ts`).
- Session notes: composer with live language guard, SOAP structure, goal linking and server-side billing (price-limit and remoteness aware). Author-only editing and signing. Blocking language prevents signing. Signed notes are locked; amendments are appended.
- Consent register (AI processing, information sharing, service agreement, telehealth) with expiry states. Risk register with severity, monitoring and resolution, and a 24-hour NDIS Commission prompt for reportable incidents. Care team (internal and external).
- ⌘K palette searches participants by name or NDIS number.
- Deterministic, idempotent synthetic seed: 4 clinicians, 12 participants, 169 sessions and 67 measures, plus an isolation-check organisation.
- Tests: server actions against the real database (billing, goal-link filtering, sign/lock/amend, author-only signing, cross-tenant attachment) and an E2E record flow including a cross-organisation 404.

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
- The first design system, "Clinical Editorial" (Fraunces, Geist, Geist Mono; paper/ink/clay tokens), app shell and ⌘K palette. It has since been replaced by Motionsites NEURAL (see Design, above).
- Security headers: CSP, frame denial, nosniff, referrer and permissions policies.

### Removed
- The v1 Supabase client app, 17 Edge Functions, unauthenticated `/api/ai/*` routes, the hardcoded admin email list and the outdated documentation (see ADR 0002 for where each v1 tool went).

## [1.x] — retired
The Supabase-based v1, including the SC toolkit and standalone AI tools. Available in git history before the `rebuild/praxis-v2` branch.
