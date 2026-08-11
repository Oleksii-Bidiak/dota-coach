# replay-parser (production — SPEC-0037)

Go module for local, **post-match** `.dem` parsing. Born as the SPEC-0033
probe, which returned GO (ADR-0016); **shipped as the production service by
SPEC-0037 on 2026-08-05** and now run weekly through
`pnpm replay:acquire` (RUNBOOK §1c). It stays outside the pnpm workspace on
purpose — turbo does not build Go.

**It is never invoked as a built binary.** `apps/api` spawns it with
`go run ./cmd/replay-parser`, because Windows Smart App Control (enforcement)
blocks freshly built executables of this repo and signing does not help — see
the note in `apps/api/src/corpus/replayParse.ts` for the measurement. `go` on
PATH is the only requirement.

## Fair play

Everything here reads replays of **finished** matches, downloaded from
Valve's replay hosts. No game-client contact, no memory reads, no input
automation, no live component of any kind (`.claude/rules/fair-play.md` —
Green in substance; the module itself passed the Amber new-native-module
review, recorded in the SPEC-0033 probe report).

## Layout

- `cmd/demsize` — Stage 0 sizing helper: streams a `.dem`/`.dem.bz2` and
  prints compressed/unpacked bytes. No parsing.
- `cmd/replay-parser` — `replay-parser <file.dem> --out positions.jsonl` plus a
  flag per optional stream. **Seven streams, ONE manta pass**, because the
  acquisition loop pays that pass once per replay: per-second hero positions
  `{timeSeconds, heroId, x, y}` normalized to the STRATZ playback grid, and
  `--creeps-out` hero-credited creep deaths (SPEC-0037 §F), `--deaths-out` hero
  deaths with their killer named even when it is not a hero (SPEC-0041),
  `--items-out` purchases (SPEC-0042), `--item-uses-out` item USES — a
  different event, and the only one that says a player HAD the item
  (SPEC-0044) — and `--damage-out` / `--modifiers-out`, the two largest
  families in the combat log, verbatim (SPEC-0045: ~28,000 and ~15,900 entries
  a match). No server, no network.
  - When a creep attacker cannot be resolved to a hero of the match (measured:
    Lone Druid's `npc_dota_lone_druid_bear1`), it prints
    `creep-deaths-unavailable: <reason>` on stdout, exits **0**, and the
    positions stand. Partial, not failed — the reason lands in the stored row
    so nobody re-derives it from a replay that has expired.
- `cmd/salt` — mints a `replay_salt` over an authenticated Steam session for
  matches OpenDota reports as `has_gcdata: false` (SPEC-0038). Credentials on
  stdin only; one outbound message type, pinned by `internal/fairplay`.
- **Censuses — what is in the file, as opposed to what we read.** Everything
  else here answers a question somebody already thought to ask;
  `--census-entities[=ClassSubstring]` lists all 385 entity classes and every
  property key of the ones matching, and `--census-combatlog` lists, per combat
  log type, which of the 78 message fields the wire actually populates. Both
  print type and sample and **interpret nothing** — this parser has twice read
  a field as the thing its name suggested and been wrong. Findings are written
  up in `docs/REPLAY-INVENTORY.md`; re-run before quoting any number.
- `internal/dem` — file reader that sniffs the container by magic bytes
  (bzip2 / gzip / zstd / raw `PBDEMS2`): measured 2026-08-04, Valve serves
  fresh replays **zstd**-compressed under the `.dem.bz2` URL while
  two-week-old ones are still bzip2 — the extension is decoration.

## Run (Windows, from this directory)

```bash
go run ./cmd/replay-parser ../../data/replays/<matchId>.dem.bz2 \
  --out /tmp/positions.jsonl --creeps-out /tmp/creeps.jsonl \
  --damage-out /tmp/damage.jsonl --modifiers-out /tmp/modifiers.jsonl
go test ./...
```

`go run`, not `go build`, and not by preference — see the Smart App Control
note above. The `bin/` binaries that predate 2026-08-05 still execute because
they earned reputation before enforcement turned on; a rebuild of any of them
will not.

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

**Computed in whole ticks, not in seconds (fixed 2026-08-08).** The formula
above is the definition; evaluating it in `float64` seconds is not the same
thing. Two rounded decimals do not subtract exactly — at the 300 s mark of the
probe match `15804/30` is `526.79999999999995` against a `startTime` of
`226.80000000000001`, so the difference is `299.99999999999994` and the floor
returned **299**. The horn itself (6804 → 0) landed exactly, which is why the
one measurement anybody checked agreed. The positions stream absorbed the error
— its catch-up loop emits the second one tick later — but the creep stream
reads this clock once per event with nothing to correct it, so a death on an
exact second boundary was stamped a second early. SPEC-0037 §F recorded "log
clock vs the parser's own clock max divergence 1.00 s" without an explanation;
this is the most likely one. Rows banked before this date carry the old phase
and nothing re-parses them — most of those replays are past the 57-day window.
Pinned by `TestMatchClockIsExactOnSecondBoundaries` over 3600 seconds.

## Tests

`go test ./...` in CI (`.github/workflows/ci.yml`, job `go`) — the module sits
outside the pnpm workspace, so `pnpm test` never reaches it and the Linux
runner is the only place the gate can live: Smart App Control blocks `go test`
and `gofmt` on the operator machine non-deterministically.

Everything here runs without a `.dem`, which is the point — the replay that
proved the parser works expires in under 57 days and cannot be re-acquired,
while this arithmetic does not.
