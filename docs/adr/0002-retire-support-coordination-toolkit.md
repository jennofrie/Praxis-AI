# ADR 0002 — Retire the v1 standalone AI tools and the SC toolkit

Date: 2026-12-10 · Status: accepted

## Context
v1 shipped 17 "paste text, get output" AI tools. About half (CoC cover letters, roster analyser, weekly SC summary, plan-management chat, senior planner audit) are support-coordination tools that the owner's Spectra platform already provides. The rest were ungrounded: a general chatbot gives the same result.

## Decision
Praxis focuses on allied health clinicians. The useful v1 ideas are folded into record-grounded workflows:

| v1 tool | v2 home |
|---|---|
| Report Synthesizer, FCA Pipeline, AT Justification, Justification Drafter | **Report Studio**: evidence-locked drafts from the participant record |
| Quality Checker, Senior Planner audit (§34) | **Compliance Guard**: deterministic language lint and §34 coverage, plus verification at report sign-off |
| Goal Progress, Evidence Matrix | **Goals + GAS** and the **Outcome Measures Lab** |
| Case Notes | **Session notes** with the Note Structurer |
| Budget Forecaster | **Funding forecaster** (deterministic) |
| CoC cover letter, Roster analyser, Weekly summary, Plan-management chat | Retired. These are Spectra's domain. |

## Consequences
The v1 code remains in git history (before commit `rebuild/praxis-v2`). Nothing is duplicated across the owner's two products.
