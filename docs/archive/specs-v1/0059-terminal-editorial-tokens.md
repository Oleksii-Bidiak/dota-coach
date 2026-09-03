> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: «Terminal Editorial» enters the code — a token layer for `packages/ui`

- **Status:** implemented — 2026-08-13 (approved by founder 2026-08-13,
  in-chat: scope «токени + packages/ui», type «Playfair Display + Inter»,
  delivery «самохостинг woff2»)
- **Owner:** founder
- **Related:** `docs/BACKLOG.md` «Claude Design pipeline probe» (this spec is
  the port the entry defers, and its stated trigger), ADR-0018 (the name — and
  therefore the brand — is deferred, which is why this system is deliberately
  brandless), `docs/WORKFLOW.md` §Claude Design → `packages/ui`,
  `.claude/rules/frontend.md` (colour lives in `packages/ui`, tones name a
  MEANING), `packages/ui/CLAUDE.md` (the Tailwind `@source` trap this spec
  doubles).

## Problem / why

The design language exists — «DotaCoach Design System»
(`claude.ai/design/p/1dddff03-01c8-4698-9ef1-4c261f43555c`) carries seven token
files, 26 components and a 15 KB written language; «DotaCoach — Screens»
(`2bda625e-ea42-49a7-9413-1010b4111926`) carries nine founder-drawn screens.
None of it is in the product.

The code has **no token layer at all**: not one `@theme`, not one CSS custom
property. Colour is written as literal Tailwind palette classes — inside
`packages/ui` as `Record<tone, classString>` tables, and inside `apps/web`
inline, against this repo's own rule that a caller must not pick
`bg-amber-950` itself. So the language cannot be "switched on": it has to be
laid down as a layer and both places moved onto it.

This spec ships the LANGUAGE — colour, type, shape, space. No screen changes
its information architecture.

## Scope

- **In scope:** a token layer (`packages/ui/src/theme.css`), self-hosted fonts,
  the six `packages/ui` components repointed at tokens, and the mechanical
  palette sweep in `apps/web` that makes the language land everywhere at once.
- **Out of scope:** the report screen's new information architecture (the
  verdict tier, the 4-cell stat strip, insights as `<details>` with why/action
  inside — that is a separate spec with new i18n keys); the light theme (its
  variables are ported, nothing switches them on); the 18 design-system
  components that have no counterpart in `packages/ui` — the system's own
  readme calls them proposals, not documentation of existing code; the screens
  Match Room, Overview and Subscription, which have no data and no route behind
  them today.

## Behaviour (the contract)

### The token layer

`packages/ui/src/theme.css` is the single home. Values are **copied** from
`1dddff03/tokens/*.css` — surfaces, text, accent, four tones, the size ramp,
tracking, radius, motion — not invented. The rule the design system states
about itself holds here too: **a token is the class NAME; the hex is
reference**, and the code is the source of truth.

Consumers reach it with a relative `@import` in their own stylesheet, beside
the `@source` line that already exists for the same class of reason.

### Type — three families, three jobs

Serif states conclusions, grotesk explains, mono reports every number. The
mono is unchanged (JetBrains Mono). **The serif and the grotesk are
substituted, and the reason is Ukrainian.**

Verified against `METADATA.pb` in `google/fonts`:

| family           | role in the design    | subsets                                          |
| ---------------- | --------------------- | ------------------------------------------------ |
| Instrument Serif | serif, all 9 screens  | `latin, latin-ext` — **no Cyrillic**             |
| Newsreader       | serif, DS `readme.md` | `latin, latin-ext, vietnamese` — **no Cyrillic** |
| Archivo          | all body copy         | `latin, latin-ext, vietnamese` — **no Cyrillic** |
| JetBrains Mono   | numbers, labels       | `cyrillic, cyrillic-ext` ✅                      |

The default locale is `uk` (SPEC-0007). Every Ukrainian verdict in those
mockups renders in a system fallback serif, not in Instrument Serif; every
Ukrainian sentence of body copy falls back out of Archivo. What was approved
visually was the fallback. Neither the design system's readme nor the nine
screens caught it.

Substituted, both OFL, both verified to carry `cyrillic`:

- **Playfair Display** (serif) — variable 400–900 with a real italic, which is
  the only candidate that keeps the design system's own rule that italic
  carries the coach's quote and the `quiet` button. High stroke contrast, so
  the 52px verdict still reads as display type.
- **Inter** (sans) — `cyrillic` + `cyrillic-ext`, variable.

Rejected with the reason recorded: **Prata** (closest to what the screens
actually draw — DISPLAY, single weight 400, Cyrillic — but no italic at all,
which would force the quote rule to be rewritten) and **Literata** (widest
coverage and an optical-size axis, but a book serif whose low contrast makes
the 52px verdict read calmer than the drawn screens).

### Delivery — zero external runtime calls

The design system loads fonts from Google Fonts via `@import` in
`tokens/fonts.css`, and its `assets/icon.js` pulls Lucide from unpkg. Neither
ships. The backlog priced this in advance: a CDN font call would be the web
app's **first external runtime dependency** and a privacy line.

`.woff2` files are self-hosted under `apps/web/public/fonts/`, declared with
`@font-face` in `apps/web/src/index.css`, `font-display: swap`. The package
declares the **name** (`--font-serif`); the app supplies the **bytes** — so a
future consumer app that ships no font files degrades to the fallback chain
instead of breaking.

### Tone semantics are unchanged

The four tones stay the ceiling and keep their meanings — `positive`,
`negative`, `attention`, `neutral`. No component API changes. What changes is
only what a tone maps to: `emerald/rose/amber/slate` become
`positive/negative/attention/neutral` tokens, each with a border, a background
and an inset tone glow.

**The accent is not a tone.** `--color-accent` `#7DFF9B` is a button, a link, a
focus ring or a glow, and never means "good" — that is `positive`. The sweep
below has to make that call site by site; it is the one place it can go wrong.

### The palette sweep

Every literal palette class in `packages/ui` and `apps/web` maps through one
table (the full table lives in the implementation, summarised here):
`slate-950 → void`, `slate-900 → panel`, `slate-700/600 → raised`,
`border-slate-800 → hairline`, `border-slate-700 → hairline-hi`,
`slate-100/200 → text-hi`, `slate-300 → text-body`, `slate-400 → text-muted`,
`slate-500/600 → text-label`, `emerald → positive | accent`, `rose → negative`,
`amber → attention`, `sky → accent | self`.

One deliberate correction inside the sweep: `text-slate-600` rises to
`text-label`. `#7F9288` is the darkest colour the system permits for text
(4.6:1 on void); darker green-greys are lines, never letters.

### Shape, depth, states

- Radius 0 everywhere. The single exception is hero art at 2px.
- Depth is material — grain on the app background plus an inset tone glow on
  toned panels. **No outer box-shadow anywhere** except the accent glow on a
  hovered primary button.
- Focus is global: `outline 1px var(--color-accent), offset 2px` through
  `:focus-visible`, defined once in the token layer instead of each component
  remembering.
- Disabled is `opacity .35` + `cursor: not-allowed`, never a grey colour.
- Motion: colour and border transitions only, 120ms/180ms, collapsing to 0ms
  under `prefers-reduced-motion`.

### Edge cases / failure modes

- **The Tailwind purge trap, doubled.** A token used only inside
  `packages/ui` is dropped from the built CSS unless the consumer app carries
  the `@source` line — measured on the very first extraction (2026-07-28). This
  spec adds a second line of the same kind (the theme `@import`), so the guard
  test now pins both.
- **Fonts missing at runtime.** Until the `.woff2` files exist, the fallback
  chain (`Georgia` / `system-ui` / `ui-monospace`) renders. Degraded, never
  broken, and never a network call.
- **A Cyrillic glyph gap is invisible to tests.** jsdom does not rasterise, so
  no automated check can prove `ґ є і ї` render in the shipped face. That one
  is a named manual step — and it is precisely the check whose absence produced
  this spec.

## Acceptance criteria (testable)

- [ ] `pnpm lint && pnpm typecheck && pnpm test` green. Exactly three test
      files change — `Card.test.tsx`, `Chip.test.tsx`, `Button.test.tsx` — the
      sanctioned class-assert exception inside `packages/ui`.
- [ ] `pnpm --filter web build`, then `apps/web/dist/assets/*.css` contains
      `#0d1210`, `#7dff9b` and `#2c5f3d`. This is the purge trap, checked by
      the same method that caught it the first time.
- [ ] `apps/web/src/tailwindSource.test.ts` fails if EITHER the `@source` line
      or the theme `@import` disappears.
- [ ] A new test fails if `apps/web/src/index.css` contains `http` — the
      privacy line breaks automatically, not from memory.
- [ ] No literal Tailwind palette class (`slate-*`, `emerald-*`, `rose-*`,
      `amber-*`, `sky-*`) survives in `packages/ui/src` or `apps/web/src`,
      asserted by a test that greps the sources.
- [ ] Manual, and stated as manual: `pnpm dev`, `#/` in Ukrainian, `ґ є і ї`
      render in Playfair Display / Inter rather than a fallback.

## Fair-play check

Not applicable in substance and clean by construction: this is presentation
only. No new data, no vendor call, no GSI, no game-client contact, nothing
that runs during a match. Post-match surfaces are restyled; what they may say
is unchanged and still governed by `.claude/rules/analysis-quality.md`.

## Data & dependencies

No API, no core type, no DB table. New assets only: three `.woff2` families
under `apps/web/public/fonts/`. **No new npm dependency** — the fonts are
committed files, not a package.

## Non-goals / future

- The light theme. Its variables are ported in the same file and nothing
  switches them on; the parity table is its future spec.
- The report screen's information architecture, and the two actions its mockup
  draws — «Спитати коуча "чому"» and «Показати на хронології» — which are
  features that do not exist.
- Porting any of the 18 proposed design-system components before its third
  real duplication (rule of three).
- The design system's own `readme.md` still names Instrument Serif, Newsreader
  and Archivo. That drift is recorded here the moment it is created; correcting
  it inside the founder's design project is his call, not this spec's.
