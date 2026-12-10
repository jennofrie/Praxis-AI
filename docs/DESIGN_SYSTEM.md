# Design system: "Clinical Editorial"

Calm, editorial and precise. Avoid gradient blobs, sparkle icons, glassmorphism and emoji. Hierarchy comes from typography, hairline rules and whitespace.

## Tokens (`src/app/globals.css`)

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#f5f3ee` paper | `#0c0f16` | Page |
| `surface` / `surface-2` / `surface-3` | `#fbfaf7` / `#efece5` / `#e7e3da` | `#11151e` / `#171c27` / `#1e2431` | Cards, wells, tracks |
| `line` / `line-strong` | `#e3dfd5` / `#cec8ba` | `#222836` / `#323a4b` | Hairlines, inputs |
| `ink` / `ink-2` / `ink-3` | `#121826` / `#474d5c` / `#7a7f8c` | `#ece8e0` / … | Text hierarchy |
| `accent` (clay) | `#c4572f` | `#e2805a` | Focus, primary emphasis. Use sparingly |
| `positive` / `caution` / `danger` / `info` | sage / ochre / brick / slate-blue | lifted for dark | Status only |

Always use semantic classes (`bg-surface`, `text-ink-2`, `border-line`), never raw hex. Dark mode is the `.dark` class on `<html>`, set before first paint by an inline script.

## Typography

- **Fraunces** (`.display`): page titles, large numbers and report prose. It is an optical-size variable font.
- **Geist**: interface text. **Geist Mono** (`.numeric`): identifiers, money, scores and citation keys, with tabular figures.
- `.eyebrow`: small caps labels (11px, 0.12em tracking).

## Components (`src/components/ui`)

`Button`/`ButtonLink` (primary ink, accent clay, secondary, ghost, danger), `Field` + `Input`/`Textarea`/`Select`, `form-kit` (state-aware fields with `useId`-unique ids, `SubmitButton`, `FormMessage`), `ActionForm`, `Card`/`CardHeader`/`CardBody`, `Badge` (tones), `Stat`, `PageHeader`, `Notice`, `EmptyState`, `Kbd`, `Wordmark`. Domain visuals: `TrendChart` (SVG), `BudgetForecastRow`, `Timeline`.

## Motion

Short and purposeful: `animate-rise`, `animate-fade`, `.draw-line` for charts, `.caret` for typing, and `.pulse-danger` only for priority ≥ 95. `prefers-reduced-motion` disables all of it, and the landing demo renders its final state.

## Accessibility

Visible focus rings (clay), a skip link, labelled controls with `aria-invalid` and `role="alert"` errors, `aria-live` for live results (lint, simulators, agent), keyboard-operable palette (⌘K, arrows, Enter, Esc), AA contrast on both themes, and charts with `role="img"` plus text equivalents.
