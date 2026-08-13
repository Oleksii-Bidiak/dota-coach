# Self-hosted fonts (SPEC-0059)

Eight `.woff2` files belong in this directory. They are **not** committed by
the session that wrote this file — it had no network access — so until they
land, the fallback chain in `packages/ui/src/theme.css` renders (Georgia /
system-ui / ui-monospace). Degraded, never broken, and never a network call.

## Why self-hosted at all

A Google Fonts `@import` would be this app's first request to a third party at
runtime. That is a privacy line the backlog priced in advance, and
`apps/web/src/index.test.ts` fails if a URL with a scheme reappears in
`index.css`.

## Why these three families

The design system draws Instrument Serif (all nine screens), Newsreader (its
own readme) and Archivo. Verified against `METADATA.pb` in `google/fonts` on
2026-08-13: **none of the three carries Cyrillic.**

| family           | subsets                                           |
| ---------------- | ------------------------------------------------- |
| Instrument Serif | `latin, latin-ext`                                |
| Newsreader       | `latin, latin-ext, vietnamese`                    |
| Archivo          | `latin, latin-ext, vietnamese`                    |
| Playfair Display | `cyrillic, latin, latin-ext, vietnamese`          |
| Inter            | `cyrillic, cyrillic-ext, greek, latin, latin-ext` |
| JetBrains Mono   | `cyrillic, cyrillic-ext, greek, latin, latin-ext` |

The default locale is `uk` (SPEC-0007), so two thirds of the drawn language
could never reach a Ukrainian reader. Playfair Display replaces the serif
(variable 400–900 with a real italic — the only candidate that keeps the
system's rule that italic carries the coach's quote and the `quiet` button);
Inter replaces the grotesk. All three families are OFL.

## The files

| file                                          | family           | style  |
| --------------------------------------------- | ---------------- | ------ |
| `playfair-display-latin-wght-normal.woff2`    | Playfair Display | normal |
| `playfair-display-cyrillic-wght-normal.woff2` | Playfair Display | normal |
| `playfair-display-latin-wght-italic.woff2`    | Playfair Display | italic |
| `playfair-display-cyrillic-wght-italic.woff2` | Playfair Display | italic |
| `inter-latin-wght-normal.woff2`               | Inter            | normal |
| `inter-cyrillic-wght-normal.woff2`            | Inter            | normal |
| `jetbrains-mono-latin-wght-normal.woff2`      | JetBrains Mono   | normal |
| `jetbrains-mono-cyrillic-wght-normal.woff2`   | JetBrains Mono   | normal |

Names, subsets and weight ranges must match the `@font-face` blocks in
`apps/web/src/index.css` exactly — that file is the contract, this directory
is the delivery.

## Getting them

Variable woff2, already split on the same unicode-ranges `index.css` declares,
published by Fontsource (a repackaging of the upstream OFL files):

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

These are download URLs, not a runtime dependency: nothing in the build or the
shipped page ever reaches for them. If a path 404s, the fallback is the Google
CSS2 API with a modern User-Agent — it answers with `@font-face` blocks whose
`src` are the same kind of per-subset woff2 slices, which can be curled the
same way.

After downloading, record the total size in the SPEC-0059 Done entry and check
what it costs: if the eight files together exceed ~400 KB, subset further
rather than accepting the weight silently.

## The check no test can make

jsdom does not rasterise, so nothing automated can prove the shipped face
actually draws Ukrainian. Run `pnpm dev`, open `#/` in Ukrainian, and confirm
**ґ є і ї** render in Playfair Display / Inter rather than in a fallback. That
is exactly the check whose absence produced this spec.
