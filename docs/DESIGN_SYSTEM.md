# Design system: Motionsites

Praxis uses the Motionsites system from the QC-Voice-Agent console ("spade-hero"). It is a white canvas with large near-black type set light and tight, one forest ink, moss as the only accent, sage greys for secondary text, hairline mist borders, pill controls and 16px cards. Depth comes from space, not shadows. The landing, sign-in and console pages use the same tokens and primitives, so the product reads as one surface.

## Tokens (`src/app/globals.css`)

| Token | Light | Night | Use |
|---|---|---|---|
| `bg` / `surface` | `#ffffff` | `#0d110e` / `#111612` | Page, cards |
| `surface-2` (paper) / `surface-3` (mist) | `#fafbf9` / `#f1f3f1` | `#151b16` / `#1b231c` | Wells, hover fills, tracks |
| `line` / `line-strong` | `#eef1ee` / `#e2e7e2` | `#1f2820` / `#2b372c` | Hairlines, control borders |
| `ink-display` | `#0a0a0a` | `#f4f6f3` | Display headings and large figures |
| `ink` / `ink-2` (sage-600) / `ink-3` (sage-500) | `#1c2e1e` / `#5a635a` / `#6e7c6e` | `#e6ebe5` / … | Text hierarchy; `ink` is also the primary control fill |
| `accent` (moss) | `#4d6d47` | `#9dbb94` | Focus rings, underlined text actions ("Sign out", "Let's Go"), slider thumbs |
| `positive` / `caution` / `danger` / `info` | `#1a7f37` / `#9a6700` / `#b42318` / `#2f6fd0` | lifted for night | Status only, usually as a small dot |

Use semantic classes (`bg-surface`, `text-ink-2`, `border-line`), never raw hex. Night mode is the `.dark` class on `<html>`, set before first paint, and applies only inside the workspace. The landing and auth pages wrap themselves in `.light-scope` and are always the white Motionsites canvas.

## Typography

- **Inter** (variable, `next/font`) for everything. Display type (`.display`, `TypedHeadline`, `PageHeader`) is weight 400 with about −0.035em to −0.04em tracking, in `ink-display`. Hero headlines are lowercase sentences that end with a full stop ("your notes,\nbecome the report.", "welcome back.").
- Large figures (`Stat`): 40px, weight 300, tabular.
- Labels are quiet sentence-case text in `ink-3` (`.eyebrow`). Uppercase appears only on table headers and the "Let's Go" action.
- **Geist Mono** (`.mono`) is kept for citation keys and identifiers only.

## Components

- `src/components/ui`: `Button` (always a pill: primary ink, accent moss, secondary hairline, ghost, danger outline), `Field` + `Input`/`Select` (pill, 48px) and `Textarea` (16px radius), `form-kit`, `ActionForm`, `Card` (16px radius, hairline, no shadow), `Badge` (paper pill with a status dot), `Stat`, `PageHeader`, `Notice`, `EmptyState`, `Kbd`, `Wordmark` ("Praxis®" plus the ✱ mark).
- `src/components/marketing`: `SiteHeader` (transparent, comma-separated text nav, underlined CTA, frosted after scroll, full-screen mobile menu), `TypedHeadline` (types itself out with a blinking caret; the full sentence is the accessible name), `HeroVideo` (the chrome-figure video), `IntentPills` (the "What do you need today?" selector).
- `src/components/shell`: a 248px sidebar with pill links (active is solid ink), a search pill (⌘K), and a name/discipline/Sign-out block at the foot. Below `lg`, a wordmark bar with a three-line menu.
- Tabs and filters are pill groups. The active pill is solid ink and inactive ones are plain text with a mist hover.

## Hero media

`HeroVideo` plays `public/media/hero.mp4` with `hero-poster.jpg`. This media is licensed to the QC-Voice-Agent project and is **not committed** (`/public/media/` is gitignored). Run `npm run media:sync` to copy it from `~/Desktop/Github/QC-Voice-Agent/apps/console/media`, or set `PRAXIS_HERO_SOURCE` to another folder. Without it, a soft radial gradient stands in and the layout is unchanged. The README screenshots are taken without the media for this reason.

Behaviour (`useScrubVideo`):
- At 1024px and wider, horizontal mouse movement scrubs the video. Only one seek is in flight at a time.
- Below 1024px, it plays as a muted loop.
- Under reduced motion, it stays paused on the poster.

## Motion

- Fade-up on entry (`animate-rise`, 0.6s, y 20 → 0), staggered with `animation-delay`.
- The typewriter types at 38ms per character after a 600ms delay.
- A check mark pops into selected pills, and `.draw-line` animates charts.
- `.pulse-danger` is used only for priority ≥ 95.
- `prefers-reduced-motion` disables all of it: headlines render whole and the video does not move.

## Accessibility

- Visible moss focus rings and a skip link.
- Labelled controls with `aria-invalid` and `role="alert"` errors.
- `aria-pressed` on pill selectors and `aria-current` on navigation.
- `aria-live` for live results (lint, simulators, the selection banner, the agent).
- A keyboard-operable palette (⌘K, arrows, Enter, Esc) and an Escape-closable mobile menu.
- AA contrast in both themes (`ink-3` is slightly darker than QC's sage-500 for this reason).
- Charts use `role="img"` with text equivalents.
