# design-sync notes — @dotacoach/ui → claude.ai/design

Project: `312224c6-e8fb-48e1-b726-4ef0f92660e1` («DotaCoach packages/ui»).
The OTHER Claude Design project, `1dddff03` («DotaCoach Design System»), is the
hand-drawn canon this repo transcribes FROM (SPEC-0062). It is deliberately not
a sync target: syncing would reverse the arrow and delete its guidelines,
ui_kits and match-report template, none of which exist in git.

## What this repo does differently (read before diagnosing anything)

- **[GENERAL] The package has no `dist` in normal use.** `exports` points at
  `./src/index.ts` on purpose — apps compile the TypeScript themselves through
  Vite, which is what makes a workspace edit visible without a build step. The
  converter needs a built entry, so `pnpm --filter @dotacoach/ui build`
  (`tsc -p packages/ui/tsconfig.build.json`) runs first and `cfg.entry` points
  at `packages/ui/dist/index.js`. `dist/` is gitignored; a fresh clone must
  build before syncing.
- **[GENERAL] `publishConfig.types` is what makes the export scan work.** The
  converter's `exportedNames()` reads `pkg.types ?? pkg.typings ?? index.d.ts`
  and ignores `exports` entirely. Without it the scan found 0 symbols and every
  storybook title was dropped as `[TITLE_UNMAPPED]` — a misleading tag: the
  titles were fine, the export list was empty. `publishConfig` is inert for
  resolvers (pnpm reads it only on publish, and this package is private), so it
  costs `apps/web` nothing.
- **[GENERAL] The component CSS does not exist as a file.** Every component is
  Tailwind v4 utility classes, and v4 emits only what it finds by scanning
  source — the consuming app does that scan, not the package. So there is no
  `cssEntry` to point at; the converter takes the COMPILED css out of the
  storybook build (`[CSS_FROM_STORYBOOK]`, 31 KB). That is the whole reason
  this shape needs a Storybook at all, beyond fidelity.
- **[GENERAL] Fonts: the package names the families, `apps/web` supplies the
  bytes.** `theme.css` declares Inter / JetBrains Mono / Playfair Display;
  the `@font-face` rules and the `.woff2` files live in `apps/web`. All eight
  files are listed in `cfg.extraFonts` (package-relative, `../../apps/web/...`).
  Without them validate prints `[FONT_DANGLING]` and every design renders in a
  fallback face — and since the product is Ukrainian, the CYRILLIC subsets are
  the ones that matter most.
- **[GENERAL] `.storybook/preview.tsx` must not import the stylesheet.** The
  converter bundles that module with esbuild to reuse its decorators as the
  preview wrapper, and esbuild cannot resolve `@import "tailwindcss"` — the
  engine is a Vite plugin, not a package. The css import lives in
  `.storybook/preview-styles.ts`, loaded through `main.ts`'s
  `previewAnnotations` — with an **absolute** path (`join(import.meta.dirname,
…)`), because Storybook resolves that field against the PACKAGE root, not the
  config dir. A `"./preview-styles.ts"` there fails as
  `packages/ui/preview-styles.ts`.
- **[GENERAL] Storybook must be built from `packages/ui`, not the repo root.**
  `npx storybook build` at the root pulls a fresh `storybook` into the npx cache
  and then cannot see `@storybook/react-vite`. Use
  `pnpm --filter @dotacoach/ui exec storybook build -c .storybook -o
D:/projects/dota-coach/.design-sync/sb-reference` (absolute `-o`: the
  converter resolves `.design-sync/` from the repo root).

## Per-component decisions

- **`cardMode: "column"`** on Avatar, ProgressBar, DataTable, QuizQuestionCard,
  Input, Select, Textarea, Tabs — their stories are wider than a grid cell
  (`[GRID_OVERFLOW] … wide`), which crops them in the product card.
- **`cardMode: "single"`, `primaryStory: "Open"`** on Dialog — its open stories
  are `position: fixed` and position outside any cell (`… escape`).
- **Dialog's reference render is GATED, and that is not a defect.** The dialog
  centres in the full storybook viewport, so the reference frame catches only
  the scrim while the preview renders the real dialog. Graded on the preview
  alone, per the rubric's reference-is-the-artifact clause.
- **Toast and Tooltip look like overlays and are NOT.** Toast positions nothing
  — it is a `w-[360px]` block in normal flow. Tooltip's tip is `absolute` inside
  a `relative` span and mounts only while open, which a static capture never
  triggers. Neither needs `cardMode: "single"`; both were checked rather than
  assumed.
- **`InsightCard`'s lesson is inside a closed `<details>`.** Its `Coaching` and
  `Observation` stories therefore render IDENTICALLY, on both panels — the
  cards genuinely are identical until the disclosure is opened. The grade is
  honest; the consequence is not: no preview anywhere shows the «чому / що
  змінити» pair, so the design agent learns the lesson layer exists only from
  `InsightCard.d.ts` and its `.prompt.md`.
- **Pagination's `…` gap is `text-hairline-hi`** — all but invisible against the
  panel at raw resolution. It reads as a blank slot on BOTH panels. Not missing
  content; do not chase it.

## What four fan-out batches learned (folded 2026-09-10)

- **[GENERAL] The generated previews are faithful here — do not fork one
  pre-emptively.** All 39 components graded `match` with ZERO owned previews in
  `.design-sync/previews/`. That includes every hook-driven `render:` story
  (`Pagination/Live`, `Tabs/Live`, `Switch/Live`, `Textarea/WithCounter`,
  `Toast/Dismissable`): the compose wrapper carries the story module's whole
  closure, and the frozen capture clock settles hook state identically on both
  panels. An owned preview is never machine-deleted, so one landed where nothing
  is broken shadows the correct generated preview on every future build.
- **[GENERAL] The Cyrillic faces are real on both sides, and that was checked by
  FILE, not by eye.** `ds-bundle/fonts/` and `.design-sync/sb-reference/fonts/`
  carry the same eight woff2, and `_ds_bundle.css`'s `@font-face` rules point at
  the bundled copies. This matters because the compare oracle is blind to fonts:
  if neither side shipped the face, both would fall back to the same chromium
  default and every sheet would still look like a match.
- **[GENERAL] A preview panel renders 900×700 while a storybook panel is cropped
  to its content**, so every full-width component is legitimately wider on the
  preview side (measured: `868×128` vs `900×700` on a form field). This is the
  framing difference the rubric excludes — do not chase it with a width prop.
  Same class: `StatStrip / Wide` measures ~6px narrower on the preview page and
  moves one secondary line's wrap by a single word.

## `dtsPropsFor` is GENERATED — never hand-edit it

The converter resolves anonymous type literals but keeps a named interface as
its NAME. Measured 2026-09-10 on the first clean build: **15 of 39 components**
shipped a `.d.ts` referencing a type defined nowhere in the project —
`entries: readonly HeroSelectRailEntry[]`, `labels: InsightCardLabels`,
`items: readonly Crumb[]`. A design agent coding against those was guessing.

`.design-sync/expand-prop-types.mjs` inlines them, writing `cfg.dtsPropsFor`.
After the fix only `DataTable: Row` remains, and `Row` is DataTable's own
generic parameter — correct, not a gap.

```bash
pnpm --filter @dotacoach/ui build
node .design-sync/expand-prop-types.mjs
```

Two things to know about it:

- **`dtsPropsFor` is NOT in the grade contract** (unlike `provider` /
  `storyImports` / `extraEntries` / `overrides` / forks), so applying it
  re-emits declarations without clearing a single verified preview grade. That
  is why this route was chosen over forking `lib/dts.mjs`.
- **It is a snapshot of the built declarations.** Change a component's props
  and the config keeps describing the old shape until it is regenerated. Run it
  after any `packages/ui` API change, in the same commit.

## The conventions header is validated, not asserted

`.design-sync/conventions.md` is prepended to the generated README and inlined
into the design agent's system prompt. Every class, token, component and prop
it names was checked against `_ds_bundle.css`, the `components/` tree and the
shipped `.d.ts` before it shipped — the check caught one real error (`mt-3` is
not compiled; only `mt-0`, `mt-1`, `mt-2` are).

That is the header's own central claim, and it holds for anyone editing it:
**the stylesheet is pre-compiled.** 331 selectors, ~170 layout utilities, all
of them present because some component uses them. `p-11`, `text-verdict-xl` and
`glow-accent` are defined as tokens and never generated as classes — they paint
nothing. Re-run the same check after editing the header.

## Environment

- Chromium for the compare harness: `npm --prefix .ds-sync exec -- playwright
install chromium`. Network egress works — the `Avatar / Hero Art` story pulls
  a Steam CDN portrait and it loads on BOTH panels, so `[ASSETS_BLOCKED]` is
  not a live risk on this machine.
- `cd <path> &&` in a compound shell command is unreliable here: the working
  directory silently stays where it was. Use absolute paths, or `pnpm --filter`
  / `--dir`, which work from anywhere.

## Re-sync risks — what to watch next time

- **`dist/` is gitignored and the sync depends on it.** A fresh clone that runs
  the driver without `buildCmd` first gets `[NO_DIST]`. `cfg.buildCmd` names the
  command; run it.
- **The scraped CSS is only as current as `.design-sync/sb-reference`.** Rebuild
  the reference storybook whenever `packages/ui/src` or `theme.css` changes, or
  every grade compares against the old design (`[REFERENCE_STALE?]`).
- **`preview.css` duplicates the `@font-face` block from
  `apps/web/src/index.css`.** Copied deliberately (that stylesheet carries
  app-only rules and `@source` paths that resolve against its own location),
  which means it can drift. If the app adds a face or a subset, add it here too.
- **`cfg.extraFonts` lists eight files by name.** Renaming or re-subsetting a
  font in `apps/web/public/fonts` silently breaks the copy — validate catches
  it as `[FONT_DANGLING]`, so read that warning rather than dismissing it.
- **`tokens/` and `guidelines/` upload empty.** The design language lives in
  `theme.css` and reaches the project compiled into `_ds_bundle.css` (validate
  counts 124 tokens defined). If a future sync wants a readable token sheet,
  that is a `cfg.tokensGlob` decision, not a bug to chase.
- **The stories are the sync's reference render.** A story edited without
  re-running the driver leaves a grade keyed to the old source; the driver
  re-keys them, the targeted `preview-rebuild` loop does not.
- **Tooltip's tip is verified by nobody.** Its bubble mounts only on hover or
  focus, which a static capture never triggers, so the compare harness never
  photographs it on either side. Tooltip's `match` covers the trigger and the
  layout — the popup's own styling (`border-hairline-hi`, `bg-raised`, mono
  uppercase) has never been checked against anything. A story that opens it
  deliberately would close this hole.
- **`InsightCard`'s lesson layer is likewise unverified**, for the sibling
  reason above: it lives behind a closed native disclosure. The prop is typed
  and documented; the rendering is not photographed.
- **Grading was exhaustive, not sampled.** Every one of the 39 components was
  judged story by story from the images — no `sibling-trusted` verdicts were
  written on this first sync. A future run that starts trusting siblings should
  say so here, because that changes what a carried-forward grade means.
