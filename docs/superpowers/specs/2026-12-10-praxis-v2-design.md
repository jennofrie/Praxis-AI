# Praxis v2 — Product & System Design

Date: 10 December 2026 · Status: approved for autonomous execution (owner delegated all decisions)

## 1. Why a rebuild

The v1 codebase (Next.js 16 + Supabase) had four structural problems:

1. **Security.** 17 `/api/ai/*` routes ran with no server-side authentication. Admin rights were a hardcoded email list in `middleware.ts`. Every page queried the database directly from the browser.
2. **No working backend.** The Supabase project is not running, so no page worked.
3. **Text boxes with no grounding.** Most "tools" took pasted text and returned whatever the model produced. A clinician can already get that from a general chatbot, so the tools added little.
4. **Overlap with Spectra.** About half the features (CoC cover letters, roster analyser, weekly summary, plan-management chat, senior planner) are support-coordination tools that Spectra already provides.

## 2. Product thesis

**Praxis is the clinical workbench for NDIS allied health clinicians: occupational therapists, psychologists, physiotherapists and speech pathologists.** It writes reports from the participant record.

The guiding principle is *evidence before fluency*. Praxis gives clinicians what a general AI cannot:

| A general AI cannot… | Praxis does it with… |
|---|---|
| know a participant's history across sessions | a longitudinal **participant record** (sessions, goals, measures, funding, consent) |
| score validated instruments reliably or judge whether a change is real | a deterministic **Outcome Measures Lab** with the Reliable Change Index (Jacobson–Truax) and severity bands |
| prove where a sentence came from | **evidence-locked reports**: every claim cites an evidence key, and a deterministic verifier rejects drafts with unknown or missing citations |
| forecast a plan budget | a **funding forecaster** built on the pricing catalogue, delivered sessions and plan dates |
| enforce record-keeping duties | the **Compliance Guard**: note-signing timeliness, consent expiry, language rules and §34 criteria coverage |
| act safely on the clinician's caseload | the **Caseload Agent**: read-only tools, scoped to the organisation, citing the records it read |

AI drafts and the clinician decides. Nothing participant-facing leaves Praxis without a human signature.

## 3. Scope

### In scope (v2)
- Organisations (multi-tenant), clinicians with disciplines (OT, psychology, physiotherapy, speech pathology), and roles (`clinician`, `admin`).
- Participants with an NDIS number, date of birth, primary disability, contacts, status and **AI consent** (with a date and an expiry).
- NDIS plans with funding categories (Core, Capacity Building, Capital → the support category budgets relevant to therapy).
- Goals linked to plan goals, with a **Goal Attainment Scaling** (GAS) five-level scale and T-score.
- Care team: clinicians assigned to a participant, with a discipline.
- Sessions (clinical notes) move through draft → signed. Signing locks a note, and later changes are recorded as **amendments**. Each session carries a billing line (support item, duration, rate, computed amount).
- A **pricing catalogue** of NDIS support items with price limits and effective dates. It is seeded, editable by admins, and labelled "verify against current NDIS Pricing Arrangements".
- **Outcome measures:** PHQ-9, GAD-7, K10, DASS-21, Modified Barthel (10-item, 0–100) and Timed Up and Go. Each has deterministic scoring, severity bands, critical-item alerts and reliable-change detection.
- Risk flags: raised automatically from critical items (for example PHQ-9 item 9 above 0) or by hand. A flag has a severity and a resolution, and incidents that may be reportable get NDIS Commission notification deadline hints.
- The **Attention engine** builds the caseload's prioritised to-do list (deterministic).
- The **Funding forecaster** works per plan category and across the caseload.
- The **Compliance Guard** includes a language linter, timeliness checks, consent checks and §34 coverage.
- **AI layer:** one provider interface (Anthropic Claude, Google Gemini, and a deterministic offline engine), a consent gate, an `ai_runs` provenance log and prompt-injection containment.
- **AI features:**
  - The Note Structurer turns raw notes into SOAP, goal links, suggested measures and risk cues.
  - Report Studio builds an evidence pack, drafts with citations, verifies, lints, records sign-off and exports a PDF. Report types: Progress Report, Functional Capacity Assessment summary, AT/Capacity Building justification (§34), Plan Reassessment report, and Care Team Handover.
  - The Caseload Agent is a tool-using chat over the caseload.
- An immutable audit log, written by database triggers on clinical tables and by the app for reads and exports.
- A premium design system, landing page, login and signup.

### Out of scope (v2) and why
- Support-coordination tools (Spectra's domain): CoC letters, roster analysis, weekly SC summaries, plan-management chat.
- Payments, invoicing and NDIA PRODA integration. The billing line is computed, not claimed.
- Native mobile, document OCR, and audio transcription. The structure allows them later.
- Supabase Auth. Auth is app-managed now and documented for migration.

## 4. Architecture

```
Browser ── Next.js 16 App Router (RSC + Server Actions + route handlers)
              │  src/proxy.ts            → session-cookie gate for /app/*
              │  src/server/auth         → scrypt passwords, opaque session tokens (SHA-256 at rest)
              │  src/server/db           → postgres.js pool; withTenant(ctx, tx => …) sets app.org_id / app.user_id
              │  src/server/<feature>    → queries + mutations (all org-scoped)
              │  src/domain/*            → pure, deterministic, unit-tested clinical logic
              │  src/server/ai/*         → providers, consent gate, provenance log, agents
              ▼
PostgreSQL 17 (Docker, port 54329)
   owner role  praxis      → runs migrations
   app role    praxis_app  → NOBYPASSRLS; every tenant table has FORCE RLS on org_id = current_setting('app.org_id')
```

Decisions:
- **Plain Postgres with SQL migrations** (`db/migrations/NNNN_*.sql`, run by `scripts/db/migrate.mjs` with checksums). These are portable to Supabase unchanged, except that `auth.users` is replaced by `app_users`.
- **RLS as defence in depth.** The app filters by org in the code as well. Integration tests prove that a query from org A cannot read org B even when the code filter is removed.
- **No browser database access.** Browser code calls only Server Actions and route handlers.
- **Deterministic first.** Scoring, forecasting, risk, linting and citation verification are pure TypeScript in `src/domain`, with no I/O, covered by Vitest.
- **AI provider selection:** `ANTHROPIC_API_KEY` → Claude; otherwise `GEMINI_API_KEY` → Gemini; otherwise the offline engine. `PRAXIS_AI_PROVIDER` can force one. The offline engine produces honest, template-based drafts from the evidence pack, so every flow works without a key.
- **Consent gate:** participant data is sent to an external model only when `ai_consent = true` and consent has not expired. Otherwise the offline engine is used and the UI says why.
- **Charts** are hand-built SVG components (no chart library), so the visual language stays consistent and the bundle stays small.
- **PDFs** are built server-side with `pdf-lib`.

## 5. Data model (summary)
`organisations`, `app_users`, `user_sessions`, `login_attempts`, `participants`, `care_team`, `consents`, `ndis_plans`, `plan_budgets`, `goals`, `gas_scales`, `goal_reviews`, `support_items`, `sessions`, `session_amendments`, `measure_administrations`, `risk_flags`, `reports`, `report_versions`, `ai_runs`, `audit_log`, `agent_threads`, `agent_messages`, `org_settings`.
Full detail is in `docs/DATA_MODEL.md`.

## 6. Design language — "Clinical Editorial"
- **Paper and ink:** warm paper `#F5F3EE` and ink `#121826`. Dark mode uses `#0C0F16` with warm greys.
- **One accent:** clay `#C4572F`, used sparingly for focus and primary action. Signal colours are muted: sage `#5E8B6E`, ochre `#B98A2E`, brick `#B4453A`, slate-blue `#4A6A8C`.
- **Typography:** *Fraunces* (display serif, optical size) for headings and big numbers; *Geist* for UI; *Geist Mono* for identifiers and tabular figures.
- No gradient blobs, no sparkle icons, no glassmorphism, no emoji. Hairline rules, generous whitespace, editorial hierarchy and small-caps labels.
- Motion is purposeful: line-draw on charts, citation chips that resolve, and reduced-motion respected.

## 7. Safety and compliance requirements
- Clinical notes are immutable after signing; amendments keep the original text, a reason, the author and a timestamp.
- A PHQ-9 item 9 response above 0 creates a high-severity risk flag at once and shows a safety banner. That banner is never hidden by AI output.
- Every AI output is labelled as a draft, stored with the provider, model, input hash, latency and verification result.
- Evidence text is wrapped as untrusted data in prompts, with a clear rule to ignore any instructions inside it.
- Report sign-off requires: zero unknown citations, zero blocking lint findings, and the clinician's explicit attestation.
- Logins are rate-limited (5 failures in 15 minutes per email+IP → lock). Session cookies are `HttpOnly`, `SameSite=Lax` and `Secure` in production.
- Security headers are set: CSP, `X-Frame-Options: DENY`, `Referrer-Policy` and `Permissions-Policy`.
- Demo data is entirely synthetic. The repository is public.
