# Self-hosted fonts (SPEC-0059)

The `.woff2` files live in `public/fonts/` and are served from this origin. This
note lives OUTSIDE `public/` on purpose: everything in there is copied into
`dist` verbatim, and internal notes are not a thing to publish.

## Why self-hosted

A Google Fonts `@import` would be this app's first runtime request to a third
party. That is a privacy line the backlog priced in advance, and
`src/tailwindSource.test.ts` fails if a URL with a scheme reappears in
`index.css`.

## Why these three families

The design system drew Instrument Serif (all nine screens), Newsreader (its own
readme) and Archivo. Verified against `METADATA.pb` in `google/fonts` on
2026-08-13: **none of the three carries Cyrillic**, and the default locale is
`uk` (SPEC-0007) — so two thirds of the drawn language could never reach a
Ukrainian reader. Playfair Display replaces the serif (variable 400–900 with a
real italic, which keeps the rule that italic carries the coach's quote and the
`quiet` button); Inter replaces the grotesk. All three are OFL.

## What is on disk (measured 2026-08-13)

| file                                          | bytes                |
| --------------------------------------------- | -------------------- |
| `inter-latin-wght-normal.woff2`               | 48 256               |
| `jetbrains-mono-latin-wght-normal.woff2`      | 40 404               |
| `playfair-display-latin-wght-italic.woff2`    | 38 804               |
| `playfair-display-latin-wght-normal.woff2`    | 38 404               |
| `playfair-display-cyrillic-wght-italic.woff2` | 23 304               |
| `playfair-display-cyrillic-wght-normal.woff2` | 21 152               |
| `inter-cyrillic-wght-normal.woff2`            | 18 748               |
| `jetbrains-mono-cyrillic-wght-normal.woff2`   | 12 108               |
| **total**                                     | **241 180 (235 KB)** |

Comfortably under the 400 KB line the spec set, so no further subsetting.

**What the unicode-range split actually buys, stated honestly.** An English
reader never downloads the three Cyrillic slices — 52 008 bytes saved. A
Ukrainian reader downloads **both** halves, because digits, `DOTACOACH`,
`MATCH 8865035960`, `POS2` and every mono label live in the Latin range, and
this product puts a number in every sentence by rule. So the split is a saving
for Latin-only locales, not for the default one. Worth knowing before anyone
plans an optimisation around it.

## Adding a language later

The service is meant to be multilingual, so the order is: **check coverage
first, promise the language second.** One fetch per family answers it —
`raw.githubusercontent.com/google/fonts/main/ofl/<family>/METADATA.pb`, the
`subsets:` lines.

Today's stack covers `latin`, `latin-ext`, `cyrillic` (+ `cyrillic-ext` and
`greek` for Inter and JetBrains Mono). Two consequences already visible:

- **Greek would break the serif** — Playfair Display has no Greek subset, so
  Greek text would fall back mid-sentence while the rest of the page stayed
  Playfair.
- **CJK, Arabic and Hebrew are covered by none of the three.** Those are a new
  family and a design decision, not an asset task.

Adding a covered language is two files and a `unicode-range` per family, never a
rewrite of the stack.

## Rules for whoever touches these files

- **Variable, not static.** One file per family/style covers 400–900; static
  per-weight files only win below three weights.
- **Never subset to a glyph list.** `pyftsubset`/`glyphhanger` cut to the
  characters found in the source, and this UI renders hero names and player
  nicknames — arbitrary text a glyph-subset font simply cannot draw.
- **The OFL travels with the font.** `OFL-*.txt` sits beside the `.woff2` files
  in `public/fonts/`; distributing the fonts without the licence violates it.
- `font-display: swap` stays — FOUT beats invisible text.
- If a preload is ever added, preload the two first-paint slices only (Cyrillic
  serif + Cyrillic sans), not all eight.

## Re-downloading

```sh
cd apps/web/public/fonts
B=https://cdn.jsdelivr.net/npm/@fontsource-variable
curl -fLO $B/playfair-display/files/playfair-display-latin-wght-normal.woff2
curl -fLO $B/playfair-display/files/playfair-display-cyrillic-wght-normal.woff2
curl -fLO $B/playfair-display/files/playfair-display-latin-wght-italic.woff2
curl -fLO $B/playfair-display/files/playfair-display-cyrillic-wght-italic.woff2
curl -fLO $B/inter/files/inter-latin-wght-normal.woff2
curl -fLO $B/inter/files/inter-cyrillic-wght-normal.woff2
curl -fLO $B/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2
curl -fLO $B/jetbrains-mono/files/jetbrains-mono-cyrillic-wght-normal.woff2
```

Filenames must keep matching the `@font-face` blocks in `src/index.css` — that
file is the contract, `public/fonts/` is the delivery. The build proves the
match: an unresolved path prints `didn't resolve at build time`, and a clean
build prints none.

## The check no test can make

jsdom does not rasterise, so nothing automated can prove the shipped face draws
Ukrainian. Run `pnpm dev`, open `#/` in Ukrainian, and confirm **ґ є і ї** render
in Playfair Display / Inter rather than in a fallback. That is exactly the check
whose absence produced this spec.
