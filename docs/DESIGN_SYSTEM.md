# Design system: NEURAL (Motionsites)

The landing page is the Motionsites **NEURAL** specification, built exactly. Its source is `~/Desktop/VS-Studio/SpecFin/docs/landing-spec-motionsites.md`, supplied by the owner, and the port starts from SpecFin's transcription. Everything else (sign-in, sign-up, the workspace shell and every tab) carries the same package: the footage, Sora variable at the spec's weights, navy ground, steel hairlines, the gold-to-blue glass and the entrance timeline. The workspace never plays video.

## Landing (`src/app/page.tsx`, `src/app/neural.css`)

- **Layout:**
  - One viewport that never scrolls.
  - At ≥1200px (and tall enough), the locked 1536×1024 composition. Every element keeps its measured coordinate and the page only scales, never reflows.
  - Below that, flow canvases for tablet (860×1120, 1040×780 in landscape), phone (360×770) and landscape phone (760×430), with the CSS-only checkbox burger.
- **Footage:** the light-painting video (gold and blue strands converging on one point), autoplaying, muted, looping and `playsinline`, under a veil. The veil is re-aimed on phones. It loads from the Motionsites CDN at the spec's exact URLs (`src/components/neural/media.ts`). The CSP allows those two hosts in `img-src` and `media-src`.
- **Entrance:** one CSS timeline of about 2.1s.
  - Nav items lift in, the pill settles, the two headline lines wipe open, the sub lines and CTA lift, the four features stagger and the rule draws.
  - Only independent properties are animated (`translate`, `scale`, `opacity`, `clip-path`), never `transform`.
  - `NeuralMotion` retires the timeline once it ends, and pauses the video under reduced motion.
- **Praxis additions** (each one noted at the top of `neural.css`):
  - Every selector is scoped under `.neural`, because Praxis has one root layout.
  - The nav links (Reports, Measures, Funding) open glass panels that hold the live demos, using CSS `:target`. `#compliance` sits inside the Reports panel and opens it through `:has(:target)`.
  - Keyboard focus rings are drawn on the nav glyph spans.
- **Copy:**
  - Brand word `PRAXIS`. Headline "Evidence-Locked NDIS Reports / Cited, Checked, Signed by You."
  - Sub-line "Built from the clinical record, / signed only when it holds."
  - CTA "Open workspace". Features: Cited evidence · Reliable change · Funding forecasts · Signed records.

## Tokens (`src/app/globals.css`)

There is one theme, dark.

| Token | Value | Use |
|---|---|---|
| `bg` | `#03060c` | Page; the workspace adds faint gold (top-left) and blue (bottom-right) light |
| `surface` / `surface-2` / `surface-3` | `#080d16` / `#0c121d` / `#131a27` | Solid fallbacks; most surfaces are glass (below) |
| `hair` / `hair-strong` | steel `rgba(196,214,232,.16 / .32)` | Borders of inputs, pills and dividers (NEURAL `--hair`) |
| `ink-display` / `ink` | `#ffffff` / `#eef2f8` | Headings and figures / body text |
| `ink-2` / `ink-3` / `feat` | `#a2a9b8` (NEURAL `--sub`) / `#7f8899` / `#e2ebf5` | Supporting text / labels / feature text |
| `accent` / `sky` | `#e9c891` / `#9fd2ff` | The warm and cool edges of the glass; `sky` also matches the focus ring (`#9fe0ff`) |
| `positive` / `caution` / `danger` / `info` | lifted for navy | Status only, usually as a dot |

## Glass recipes

- **`.glass-cta`** is the spec's CTA: three stacked gradients, warm on the left and cool on the right, a masked gold-to-blue hairline, a 26px blur and a soft glow. It is the primary `Button` everywhere: "Sign in", "New note", "Sign and lock", "Download signed PDF".
- **`.glass-active`** is a quieter CTA. It marks the selected nav item, tab, filter, duration chip or answer, and the user's agent messages.
- **`.glass`** is for cards (`Card`) and the sidebar. **`.glass-overlay`** is the burger-panel recipe, used for the command palette, the sign-in panel and the landing demo panels.
- The secondary `Button` is the spec's hairline pill.

## Typography

- **Sora**, variable, via `next/font`, using the spec's fractional weights:
  - 424 for headings (`.display`, `h1`–`h3`);
  - 446 to 400 for body text;
  - 506 for navigation and buttons;
  - 534 for labels (`.eyebrow`);
  - 531 with wide tracking for the brand word (`.brand-word`).
- Figures (`Stat`) are 38px at weight 380, with tabular numerals.
- Geist Mono is kept for citation keys only.

## Sign-in and sign-up (`src/app/(auth)/layout.tsx`)

- **Backdrop:** the same footage, full-bleed, under a stronger centred veil.
- **Bar:** the brand mark and word, and a hairline "Back to home" pill.
- **Panel:** a 480px glass-overlay panel. The page title wipes open, and the copy and form lift in behind it, all on the NEURAL curves.

## Workspace (`src/components/shell`, `src/components/ui`)

- **Backdrop:** the footage's poster still, at 16% under a navy veil. There is no motion.
- **Sidebar:** glass, with the brand mark and nav items at weight 506. The active item uses `.glass-active` with a gold icon. A hairline search pill opens ⌘K, and "Sign out →" sits at the foot.
- **Page titles:** every page title goes through `PageHeader`, which runs the same entrance as the landing page. The eyebrow lifts in, the title wipes open (`.en-wipe`), then the description and actions follow. Each tab therefore arrives the way the landing page does.
- **Controls:** dark glass pill inputs (48px, steel hairline, sky focus ring). Badges are hairline pills with a status dot.

## Footage and the public repository

The video and poster are licensed Motionsites assets. They are referenced by URL, never committed, and the README screenshots are taken with the CDN blocked. Without the CDN, the pages fall back to the navy ground and the layout is unchanged.

## Motion and accessibility

- `prefers-reduced-motion` removes every entrance, panel and hover transition, and pauses the video on its first frame.
- **Focus:** a 2px `#9fe0ff` ring, also drawn on the landing nav glyphs.
- **Tap targets:** at least 44px on phones, including the burger.
- **Contrast:** text tokens meet AA on navy and glass. Tables use `ink` and `ink-2`, because legibility comes before mood.
- Other accessibility features from earlier phases stay in place: `aria-live` results, `aria-current` and `aria-pressed`, and the keyboard palette.
