<div align="center">

<img src="docs/assets/landing.jpg" alt="Praxis landing page: your notes, become the report" width="100%" />

# Praxis

**The clinical workbench for NDIS allied health.**
Occupational therapy · Psychology · Physiotherapy · Speech pathology

*The record writes the report. Deterministic engines check the work. A clinician signs every word.*

[![Next.js 16](https://img.shields.io/badge/Next.js-16-121826?style=flat-square&logo=next.js)](https://nextjs.org)
[![React 19](https://img.shields.io/badge/React-19-121826?style=flat-square&logo=react)](https://react.dev)
[![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17_·_forced_RLS-121826?style=flat-square&logo=postgresql&logoColor=white)](db/migrations)
[![Tests](https://img.shields.io/badge/tests-114_unit_·_55_db_·_34_e2e-5e8b6e?style=flat-square)](docs/TESTING.md)
[![Claude](https://img.shields.io/badge/AI-Claude_Opus_5.5_·_consent--gated-c4572f?style=flat-square)](docs/AI_AGENTS.md)

</div>

---

## Why Praxis exists

A general-purpose AI writes fluent text, but on its own it cannot know a participant's history, judge whether a score change is real, prove where a sentence came from, or tell you when a plan budget will run out. Praxis puts language models **inside** a clinical record and wraps them in deterministic checks:

| A general AI on its own… | Praxis… |
|---|---|
| sees only what you paste into one conversation | reads the participant's **whole record**: sessions, goals, measures, plan, consent |
| guesses whether a change matters | applies **published reliable-change thresholds** and severity bands |
| writes confident sentences with no source | requires a **citation key on every factual sentence**, and rejects drafts that cite missing evidence or use **figures not found in the cited record** |
| has no idea when funding runs out | **forecasts burn** per plan category from delivered sessions and the price catalogue |
| forgets your obligations | tracks **note-signing deadlines, consent expiry, critical safety items, reportable incidents and §34 coverage** |
| can be argued with | **locks signed notes in the database**; corrections are amendments |

The product principle is **evidence before fluency**: AI drafts, deterministic code checks, the clinician decides.

---

## Feature tour

### Today: an explainable attention queue
<img src="docs/assets/today.png" alt="Today page with attention queue" width="100%" />

Thirteen deterministic rules rank what needs attention across your caseload: overdue NDIS Commission notifications (priority 100), open risks, unsigned notes, consent gaps and expiries, plans ending, budgets projected to run out or under-used, measures due, and stale report drafts. Every item explains itself. Switch between **Mine** and **Practice**.

### Participant record
Each participant has a 360° workspace (Overview · Goals · Session notes · Measures · Funding · Reports · Safety & consent) and one chronological timeline of everything that happened.

- **Goals with Goal Attainment Scaling**: five observable levels per goal, attainment reviews, and the aggregate **Kiresuk–Sherman T-score** (weighted, ρ = 0.3).
- **Plans and budgets**: spend is derived from billable sessions priced against the practice's catalogue (remoteness-aware price limits), plus spend recorded for other providers.
- **Consent register**: AI processing, information sharing, service agreement and telehealth, with expiry states.
- **Risk register**: severity, monitoring and resolution. **Reportable incidents** get a 24-hour NDIS Commission deadline.
- **Care team**: internal clinicians and external supports (support coordinators, GPs).

### Session notes that become a legal record
<img src="docs/assets/composer.png" alt="Session composer with compliance guard and billing" width="100%" />

Write naturally. The **Compliance Guard** lints language as you type (person-first NDIS terminology, quantified change, qualified prognosis), and **blocking** language prevents signing. **Structure note** turns free text into SOAP, links goals, suggests measures and flags risk cues. Billing is computed on the server against the price limit for the participant's location. **Signing locks the note in the database**; corrections are appended as amendments.

### Outcome Measures Lab
<img src="docs/assets/measures-tab.png" alt="Measure trajectories with reliable change envelopes" width="100%" />

PHQ-9 · GAD-7 · K10 · DASS-21 · Barthel Index · Timed Up and Go, all public domain or free for clinical use. Scoring is exact and repeated on the server, so a tampered form cannot change a score. Trajectories plot severity bands, the **baseline ± reliable-change envelope** and clinical cutoffs, with improvement always upward. A PHQ-9 item 9 endorsement shows a safety prompt **before saving**, and saving raises a risk flag **in the same transaction**. A repeat finding escalates the existing flag rather than duplicating it. Results can be voided once, with a reason, and are never rescored.

### Report Studio: evidence-locked reports
<img src="docs/assets/report-draft.png" alt="Report Studio with verification and evidence pack" width="100%" />

Five report types: **Progress**, **Functional capacity summary**, **§34 support justification** (structured by s34(1)(a)–(f)), **Plan reassessment** and **Care-team handover**.

1. Praxis builds a numbered **evidence pack** from the record (`P1` participant, `F*` funding, `G*` goals and the GAS summary, `S0` supports summary, `S*` sessions, `M*` measures, `R*` risks).
2. The drafter (Claude, Gemini or the offline engine) must cite those keys: *"GAD-7 moved from 15 to 9 [M1]."*
3. `verifyDraft` checks the draft deterministically. It catches **unknown citations**, **figures absent from the cited evidence** (hallucinated numbers) and **uncited factual claims**.
4. Sign-off additionally requires **no blocking language**, **no `[Clinician to complete …]` placeholders** and an explicit **attestation**. It is re-checked on the server, versioned and locked.
5. Export a PDF with an evidence appendix, the AHPRA-stamped signature and a verification line. Drafts are watermarked.

### Caseload Agent
<img src="docs/assets/agent.png" alt="Caseload agent with tool receipts" width="100%" />

Ask *"whose plans end in the next 60 days with more than a third unspent?"* The agent works through **six read-only, tenant-scoped tools** and shows its **receipts**: which tools ran, and links to the records it read. It cannot write, sign or send. With a cloud model, participants without AI-processing consent are **withheld from tool results**, and the agent says so.

### Funding forecaster and Compliance Guard
<img src="docs/assets/funding.png" alt="Caseload funding forecasts" width="49%" /> <img src="docs/assets/compliance.png" alt="Practice compliance" width="49%" />

Caseload-wide forecasts with projected exhaustion dates, and a compliance page showing the on-time signing rate, consent gaps, language in drafts and measurement cadence. Every change to the clinical record is in the append-only **audit log**.

---

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|Server Actions / RSC| N[Next.js 16 App Router]
  N --> A[src/server/auth<br/>scrypt · hashed session tokens · lockout]
  N --> D[src/domain<br/>pure clinical engines]
  N --> AI[src/server/ai<br/>consent gate · providers · provenance]
  N -->|withTenant: app.org_id| PG[(PostgreSQL 17<br/>forced RLS · integrity triggers<br/>append-only audit log)]
  AI -->|consented data only| C[Claude Opus 5.5]
  AI -.-> G[Gemini]
  AI --> O[Offline engine]
```

- **Two layers of tenant isolation.** The app connects as `praxis_app` (NOBYPASSRLS). Every tenant table has **forced** row-level security on `app.org_id`, set per transaction by `withTenant()`, and queries also filter by organisation. Integration tests prove a guessed ID from another practice returns nothing.
- **Pure clinical logic.** Scoring, reliable change, GAS, funding forecasts, attention rules, the language linter, §34 coverage and citation verification live in `src/domain` with no I/O, and are unit-tested.
- **The database enforces integrity.** Triggers lock signed notes and reports, allow measures only to be voided, and write an audit row for every clinical change.
- **AI is advisory and logged.** The consent gate, provider routing, one repair retry, offline fallback and an `ai_runs` provenance row apply to every call.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/DATA_MODEL.md](docs/DATA_MODEL.md) · [docs/AI_AGENTS.md](docs/AI_AGENTS.md) · [docs/CLINICAL_SAFETY.md](docs/CLINICAL_SAFETY.md)

---

## Quick start

Requirements: Node ≥ 22, Docker.

```bash
npm install
cp .env.example .env.local          # local database URLs are pre-filled
npm run db:up                       # PostgreSQL 17 on localhost:54329
npm run db:migrate                  # forward-only, checksummed migrations
npm run db:seed                     # synthetic demo practice
npm run media:sync                  # optional: licensed hero video (gradient fallback without it)
npm run dev                         # http://localhost:3000
```

Sign in with **`demo@praxis.local` / `praxis-demo-2026`** (also `hana@`, `ben@`, `chloe@praxis.local`; `north@praxis.local` belongs to a second organisation for isolation checks). All demo data is fictional.

### AI configuration (optional)

Praxis works fully **without** an AI key: the offline engine drafts from the evidence pack, and every draft is still verified.

```bash
# .env.local
ANTHROPIC_API_KEY=...               # or run `ant auth login` and set PRAXIS_AI_PROVIDER=anthropic
PRAXIS_ANTHROPIC_MODEL=claude-opus-5-5
# GEMINI_API_KEY=...                # alternative provider
# PRAXIS_AI_PROVIDER=offline        # force the offline engine
```

---

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run check` | Typecheck, lint, unit, database tests and production build (the phase gate) |
| `npm run test:unit` | Domain engines (114 tests) |
| `npm run test:db` | Real-Postgres tests: RLS isolation, triggers, auth, server actions, AI layer with a mocked provider (55 tests) |
| `npm run test:e2e` | Playwright on desktop and mobile (36 tests). Run `npm run db:seed` first |
| `npm run media:sync` | Copy the licensed Motionsites hero media into `public/media/` (not committed) |
| `npm run db:reset` | Drop, migrate and seed the local database (localhost only) |

---

## Project layout

```
db/
  init/            Docker init: least-privilege app role, test database
  migrations/      0001 core+auth · 0002 clinical · 0003 reports/AI · 0004 RLS · 0005 integrity · 0006 catalogue
scripts/db/        migrate.mjs (checksums) · reset.mjs · seed.ts (synthetic practice)
src/
  domain/          Pure engines: measures/, compliance/, funding, gas, attention, evidence, report-drafting, report-check
  server/          auth/, db/, participants/, plans/, goals/, sessions/, measures/, safety/, reports/, settings/, ai/, pdf/
  components/      ui/ (design system), shell/, marketing/, landing/, participants/, sessions/, measures/, reports/, agent/, …
  app/             / (landing) · (auth)/login|signup · app/** (workspace)
tests/             unit/ · db/ · e2e/
docs/              Architecture, data model, AI, safety, design system, testing, roadmap, ADRs
```

---

## Documentation

| Document | Purpose |
|---|---|
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents and contributors (invariants, workflow) |
| [docs/ROADMAP.md](docs/ROADMAP.md) | The living plan and phase status |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, request flow, decisions |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Tables, RLS, triggers, grants |
| [docs/AI_AGENTS.md](docs/AI_AGENTS.md) | Providers, consent gate, Report Studio, Caseload Agent |
| [docs/CLINICAL_SAFETY.md](docs/CLINICAL_SAFETY.md) | Instruments, thresholds, safety flags, record integrity, limits |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Tokens, typography, components, motion |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Local setup, conventions, adding features safely |
| [docs/TESTING.md](docs/TESTING.md) | Test strategy and how to run each layer |
| [docs/SUPABASE_MIGRATION.md](docs/SUPABASE_MIGRATION.md) | Moving hosting to Supabase Postgres |
| [docs/adr/](docs/adr) | Architecture decision records |
| [SECURITY.md](SECURITY.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [CHANGELOG.md](CHANGELOG.md) | Policies and history |

---

## Important limits

Praxis is a clinical documentation and decision-support tool. It does not make NDIA decisions or legal determinations. AI output is a draft until a qualified clinician signs it. Seeded price limits and reliable-change thresholds are starting values, labelled with their sources; each practice must verify them against current NDIS Pricing Arrangements and its own clinical governance.

<sub>Built by JD Digital Systems. Proprietary. See SECURITY.md for responsible disclosure.</sub>
