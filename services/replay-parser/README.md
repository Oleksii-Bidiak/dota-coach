# replay-parser (SPEC-0033 probe scope)

Go module for local, **post-match** `.dem` parsing. Born as the SPEC-0033
probe; the production service — if the probe returns GO — gets its own ADR
and spec first (ADR-0013 §8, SPEC-0033 non-goals).

## Fair play

Everything here reads replays of **finished** matches, downloaded from
Valve's replay hosts. No game-client contact, no memory reads, no input
automation, no live component of any kind (`.claude/rules/fair-play.md` —
Green in substance; the module itself passed the Amber new-native-module
review, recorded in the SPEC-0033 probe report).

## Layout

- `cmd/demsize` — Stage 0 sizing helper: streams a `.dem`/`.dem.bz2` and
  prints compressed/unpacked bytes. No parsing.
- `cmd/replay-parser` — (Stage 1) `replay-parser <file.dem> --out
positions.jsonl`: per-second hero positions `{timeSeconds, heroId, x, y}`
  normalized to the STRATZ playback grid. One binary, no server, no network.
- `internal/dem` — file reader that sniffs the container by magic bytes
  (bzip2 / gzip / zstd / raw `PBDEMS2`): measured 2026-08-04, Valve serves
  fresh replays **zstd**-compressed under the `.dem.bz2` URL while
  two-week-old ones are still bzip2 — the extension is decoration.

## Build & run (Windows, from this directory)

```bash
"/c/Program Files/Go/bin/go.exe" build -o bin/demsize.exe ./cmd/demsize
./bin/demsize.exe ../../data/replays/<matchId>_<salt>.dem.bz2
```

Outside the pnpm workspace on purpose: turbo does not build Go, and the
probe does not need it to (the Nx question is a recorded trigger for the
production service, `docs/ARCHITECTURE.md`).

## Grid transform (Stage 1)

STRATZ playback positions live on a ~0..255 grid whose playable band is
60..196 (`packages/core/src/analysis/regions.ts` constants). Hypothesis to
validate via the diff: `grid = world/128 + 128`, with
`world = cell*128 + vec − 16384` from `CBodyComponent` cell coords. The
diff script (`pnpm probe:replay-diff`) validates range, per-axis bias and
correlation before any verdict is read.
