# Clinical safety

Praxis supports clinical work. It does not replace clinical judgement, make NDIA decisions or give legal advice. This page lists what the software enforces and where its limits are.

## Outcome measures

| Instrument | Range | Bands | Reliable change | Cutoff | Critical items |
|---|---|---|---|---|---|
| PHQ-9 | 0–27 | 0–4 minimal · 5–9 mild · 10–14 moderate · 15–19 mod. severe · 20–27 severe | ≥ 6 (NHS Talking Therapies) | ≥ 10 | Item 9 > 0 → **high** (≥ 2 → **critical**) self-harm flag |
| GAD-7 | 0–21 | 0–4 · 5–9 · 10–14 · 15–21 | ≥ 4 (NHS Talking Therapies) | ≥ 8 | none |
| K10 | 10–50 | 10–15 low · 16–21 moderate · 22–29 high · 30–50 very high (ABS) | ≥ 6 (Jacobson–Truax estimate) | ≥ 22 | total ≥ 30 → medium advisory flag |
| DASS-21 | subscales ×2 | Lovibond & Lovibond cut points per subscale | subscale ≥ 8, total ≥ 16 (estimates) | none | Extremely severe depression, or item 21 at 3 → medium |
| Barthel Index | 0–100 | Shah et al. (1989) | ≥ 10 (MDC estimate) | none | none |
| Timed Up and Go | seconds | < 10 · 10–13.4 · 13.5–19.9 falls risk · 20–29.9 · ≥ 30 | ≥ 2.9 s (MDC estimate) | ≥ 13.5 s | ≥ 13.5 s → falls flag |

- Scoring is exact and repeated on the server. Incomplete or out-of-range responses are rejected; nothing is partially scored.
- Thresholds marked *estimate* are labelled with their source in the UI. Practices should confirm them under their own clinical governance.
- Change is "reliable" only at or beyond the threshold. It is "clinically significant" only when it is also a reliable improvement that crosses the cutoff (Jacobson–Truax).
- Licences: PHQ-9 and GAD-7 (Pfizer: no permission required), K10 (free for clinical use), DASS-21 (public domain), Barthel (Mahoney & Barthel, widely used clinically), TUG (public clinical test).

## Safety signals

- PHQ-9 item 9 shows an inline prompt **before** saving. Saving raises the risk flag in the **same transaction**, so the signal cannot be lost.
- A repeat finding escalates the open flag (severity is never lowered). A **resolved** flag never hides a new finding.
- The Note Structurer surfaces risk cues (self-harm, abuse or neglect, falls, aggression, medical) for clinician review. It never raises flags by itself.
- **Reportable incidents** get `notify_by` set to 24 hours after raising. Overdue notifications rank highest (priority 100) in the attention queue. The 24-hour prompt is conservative; check the NDIS Commission rules for each incident type.

## Record integrity

- Signed session notes and signed reports are **locked by database triggers**. Corrections are amendments (with reason, author and time) or new report versions.
- Only the treating clinician can edit or sign their draft note or report.
- Notes containing **blocking** language (for example "wheelchair-bound" or "suffers from") cannot be signed.
- Measures are voided with a reason, never edited. Voided results are excluded from trends and reports but stay visible for audit.
- Every clinical write, read of a note, measure or report, export and AI run is in the append-only audit log.

## AI safeguards

See [AI_AGENTS.md](AI_AGENTS.md). In short: consent-gated, delimited untrusted data, provenance-logged, verified against evidence, and signed by a human. Generated text is never shown as final until a clinician signs it.

## Known limits

- The §34 coverage check is a writing aid based on keywords and citations, not a legal test.
- Price limits are seeded illustrative 2025–26 values. Verify them against the current NDIS Pricing Arrangements before claiming. Praxis computes billing lines; it does not submit claims.
- The language linter is rules-based and will miss context. Its suggestions are prompts for clinician judgement.
