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

## Grid transform (measured, not derived)

STRATZ playback positions live on a ~0..255 grid whose playable band is
60..196 (`packages/core/src/analysis/regions.ts` constants). From
`world = cell*128 + vec − 16384` the naive mapping would be
`world/128 + 128`; the SPEC-0033 Stage 1 diff measured a clean +1.00 bias
on both axes, so the real one is **`world/128 + 127`** —
`internal/grid/transform.go`, the single place that constant lives.
Re-check it with `pnpm probe:replay-diff`, which reports range, per-axis
bias and correlation next to the verdict.

## Game clock (measured, not derived)

This build does not network `m_fGameTime` in any spelling (verified with
`--dump-clock`). The clock is
`(NetTick − m_nTotalPausedTicks)/30 − m_flGameStartTime`, pinned to
`m_nPauseStartTick` during a live pause. Samples are emitted at the START
of each second — the convention that matched STRATZ's own sampling phase
when both were measured.
