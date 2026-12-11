# AI layer and agents

Everything model-related lives in `src/server/ai/`. A feature never calls a provider directly; it calls `runJsonTask` or the agent action.

## Provider selection (`status.ts`)

Chosen from server configuration only, in this order: `PRAXIS_AI_PROVIDER` (`anthropic|gemini|offline`), then `ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN`, then `GEMINI_API_KEY`, then **offline**.

| Provider | Implementation |
|---|---|
| Anthropic | Official `@anthropic-ai/sdk`. Default `claude-opus-5-5` (`PRAXIS_ANTHROPIC_MODEL`). Structured outputs via `betaZodOutputFormat`. Explicit `output_config.effort`; adaptive thinking (always on, for Opus 5.5). Server-side refusal fallbacks (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`). `refusal` and `max_tokens` stop reasons are handled. |
| Gemini | `@google/genai` with `responseJsonSchema` (from `z.toJSONSchema`) and function declarations for the agent. |
| Offline | Deterministic engines in `src/domain` (`note-structure.ts`, `report-drafting.ts`) and `agent/offline.ts`. |

## The pipeline for every structured task (`run.ts`)

1. **Consent gate** (`gate.ts`). Participant data goes to a cloud model only with a current `ai_processing` consent. Otherwise it routes offline and records the reason.
2. **Containment** (`prompt-safety.ts`). Record text is wrapped in `<record kind="…">` with `<`/`>` neutralised and length capped. The system prompt says to treat it as data. Injection-like phrasing is detected and surfaced to the clinician.
3. **Call** with the zod schema. Malformed output gets **one repair retry**. Refusals, timeouts and API errors **fall back to the offline engine**.
4. **Provenance**. An `ai_runs` row (provider, model, SHA-256 input hash, sizes, latency, tokens, status, routing reason, error) and an `ai_run` audit event.
5. **Budget** (`budget.ts`). A per-clinician hourly cap (`PRAXIS_AI_RUNS_PER_HOUR`, default 60).

## Note Structurer (`features/structure-note.ts`)

Raw note → `{soap, goalLinks, suggestedMeasures, riskCues}` at effort `low`. Goal IDs from a model are filtered against the participant's actual goals. Nothing is saved until the clinician signs the note.

## Report Studio (`src/server/reports/*`, `src/domain/evidence.ts`, `report-drafting.ts`, `report-check.ts`)

```mermaid
flowchart LR
  R[(Record in period)] --> P[buildEvidencePack<br/>P F G S M R keys]
  P --> D{Drafter}
  D -->|consented + configured| M[Claude / Gemini<br/>must cite keys]
  D -->|otherwise or on failure| O[Offline engine<br/>cites every sentence]
  M --> V[checkReport]
  O --> V
  V -->|blockers| E[Clinician edits · save re-verifies on the server]
  E --> V
  V -->|canSign + attestation| S[Signed version · locked · PDF]
```

`verifyDraft` blocks on **unknown citations** and on **numbers not found in any cited item** (instrument names, ISO and display dates are ignored as figures). It reports uncited factual sentences as warnings. `checkReport` adds language-guard blocks, `[Clinician to complete …]` placeholders and §34 coverage. Sign-off re-runs the check on the server. Section ids and headings are fixed on the server; clients can change only the text.

## Caseload Agent (`agent/*`)

A **manual tool loop on the Messages API**, not Managed Agents. The tools read clinical records from the practice's own database inside the clinician's tenant transaction. Keeping the loop in-process means no conversation history is held by a third party, every step is logged, and the same loop runs on Claude, Gemini or the offline router.

- Tools (read-only): `search_participants`, `participant_summary`, `list_attention`, `budget_forecast`, `measure_trend`, `upcoming_plan_ends`. Strict JSON schemas. Six steps at most.
- With a cloud model, participants without AI-processing consent are **withheld** from every tool result, and the result says so.
- Each answer stores its tool trace and the records read. The UI shows the trace and links to those records.
- If the cloud call fails, the offline router answers and the UI says why.

## Testing

`tests/db/ai-reports.test.ts` mocks the Anthropic adapter (no network) to prove: the consent gate sends nothing without consent; with consent, prompts contain the delimited evidence pack; malformed output gets exactly one retry; a refusal falls back offline and both runs are logged; sign-off is blocked until placeholders and fabricated figures are fixed; and agent tools withhold non-consented participants. The test setup forces `PRAXIS_AI_PROVIDER=offline`.
