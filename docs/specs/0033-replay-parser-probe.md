# Spec: 0033 — Go/manta replay-parser probe (the ADR-0013 durable path, probed first)

- **Status:** approved & ARMED — founder sitting 2026-08-03, as written;
  fired only by the ADR-0013 §8 trigger (missing fields or coverage biting a
  shipped detector). (Authored 2026-08-03; this spec makes the probe
  MECHANICAL for a weaker-model session — every step has a testable exit,
  nothing is left to invent.) **FIRED 2026-08-04** — founder decision, not a
  §8 bite; rationale recorded in the ADR-0013 follow-up note. Probe in
  progress.
- **Owner:** founder
- **Related:** ADR-0013 (the trigger and exit criterion this spec expands),
  ADR-0006 (store-once caching), SPEC-0026/0027 (playback capture + mapping —
  the ground truth), SPEC-0029 (map regions — the tolerance definition),
  `.claude/rules/fair-play.md` (Amber: new native module). ROADMAP :197-202.

## Problem / why

STRATZ `playbackData` is the tier-3 bridge and it is perishable and patchy:
~75% coverage inside a ~2-month window, 0% outside, patchy for unexplained
reasons (ADR-0013, measured 2026-07-28 over 39 calls). Every tier-3 detector
inherits that ceiling. A local `.dem` parser (Go + dotabuff/manta) would have
complete coverage of whatever it captured — the durable path ADR-0013 names
but deliberately does not build. This spec is the PROBE that makes the
build/no-build decision cheap and evidence-based when the trigger fires.

**This spec does not start the work.** The ADR-0013 §8 trigger stands: the
probe opens when missing fields or missing coverage **bites a shipped
detector**. Approving this spec arms the probe; the trigger fires it.

## Scope

- In scope: Stage 0 (replay acquisition + retention measured), Stage 1 (one
  manta parse + position diff against `match_playback` for the same match),
  the go/no-go report shape, and the decision artifact (a dated ADR-0013
  follow-up note, or ADR-0016 if the verdict is «go»).
- Out of scope: the production `services/replay-parser` service, any detector
  consuming parser output, corpus-scale parsing, replay storage policy beyond
  probe sizing, auto-download on request paths. All of that waits for the
  post-probe ADR.

## Behaviour (the contract)

### Stage 0 — replay acquisition + retention probe (precondition, ADR-0013 §8)

The repo records NOTHING about `.dem` acquisition — no salts, no URLs, no
retention (ADR-0013:15-18). Known-from-community mechanics are **hypotheses
to verify, not facts to code against**:

- H1: a replay downloads from
  `http://replay{cluster}.valve.net/570/{matchId}_{replaySalt}.dem.bz2`.
- H2: cluster and salt are exposed by a vendor field (STRATZ schema first —
  use the `stratz-schema-explorer` subagent to locate salt/cluster fields on
  the match type; OpenDota `replay_salt`/`cluster` as fallback, budgeted).
- H3: retention «~2 тижні» is folklore (ADR-0013 says so explicitly) — the
  window must be MEASURED.

Steps, each producing a recorded number:

1. **Salt source:** resolve H2 — name the exact vendor field(s), their cost
   (calls per match), and whether salts exist for matches already in the
   corpus cache. Output: a table «source → field → cost → works on match age
   X» in the probe report.
   _[implemented as: no passive field works anywhere — STRATZ exposes
   `replaySalt`/`clusterId` but serves `replaySalt: null` even on matches it
   parsed itself; OpenDota `GET /api/replays` is removed (404). The working
   source is ACTIVE: `POST /request/{id}` → `GET /api/matches/{id}` (2 calls
   - parse-queue latency), which also returns the assembled `replay_url`.
     Salts are minted on demand, not stored vendor-side for reading.]_
2. **Download matrix:** attempt H1 for ~10 matches stratified by age (fresh /
   ~1 тиждень / ~2 / ~4 / ~8 / >8 тижнів), sequential, one attempt each.
   Output: age → HTTP status. The retention window is the oldest age bucket
   that still serves. `.dem.bz2` files land in `data/replays/` (already
   gitignored).
   _[implemented as: the passive pass covered all 6 buckets (12 matches,
   status `no-salt` everywhere); with the only working salt route costing
   2 calls/match, the ≤15-call AC afforded three MEASURED download ages —
   1d, 14d, 57d — which still bounded the window: >14d, <57d. A ~4w
   bisection point costs 2 more calls and belongs to the post-GO spec.]_
3. **Sizing:** record compressed + unpacked size per match; extrapolate
   monthly storage at the founder's play rate next to ADR-0013's 50 MB/month
   playback figure.

### Stage 1 — one manta parse + the diff (exit criterion, ADR-0013 §8)

1. Scaffold `services/replay-parser/` as a Go module with dotabuff/manta
   (MIT), CLI shape: `replay-parser <file.dem> --out positions.jsonl` —
   emitting per-second hero position samples `{timeSeconds, heroId, x, y}`
   normalized to the STRATZ playback grid. One binary, no server, no network.
   _[implemented as: the module was scaffolded during Stage 0 (stdlib-only
   `cmd/demsize`) so sizing could measure unpacked bytes — Node has no
   bzip2/zstd. fair-play gate #1 passed on the scaffold BEFORE any file was
   read; manta itself still lands here in Stage 1 with its own gate.]_
2. Parse ONE freshly captured match that also has a `match_playback` row —
   any weekly capture supplies it (ADR-0013 §8: «any freshly captured match»).
3. **The diff, position by position:** join manta samples to STRATZ playback
   samples on (heroId, timeSeconds); report per player and pooled:
   P50/P95/max distance in grid units, share of shared seconds, and —
   the decisive column — **SPEC-0029 region agreement** (same 7-region
   label on both sources).
4. Dead-window handling: STRATZ playback pauses on death but ~25% of deaths
   keep sampling at the corpse (SPEC-0030 probe) — seconds where either
   source marks the hero dead are EXCLUDED from the diff and counted
   separately, so a known vendor quirk cannot masquerade as parser error.

### The go/no-go rule (fixed here so no session invents it)

The tolerance is defined by the CONSUMER, not by taste: every shipped tier-3
detector consumes **regions** (SPEC-0029) or region-derived quantities, never
raw coordinates. Therefore:

- **GO** when region agreement ≥ 99% over shared alive-seconds AND P95
  distance stays inside one region band's smallest width (18 units,
  SPEC-0029) — manta can then feed the same detectors without recalibration.
- **NO-GO (for now)** otherwise — the report records which of the two failed
  and by how much; recalibration cost becomes the next decision's input.
- Either way the verdict is numbers-first: the founder reads the table; the
  default above is the recommendation, not an auto-decision.

- **Inputs:** vendor salt fields (Stage 0), one `.dem`, one `match_playback`
  row. **Outputs:** the probe report (committed markdown table, like the
  spaceProbe/ADR-0013 precedents) + the decision artifact. **Errors:** a
  download 404 is DATA (a retention point), never a retry loop; a manta parse
  crash on the chosen replay picks the next captured match and records the
  failure. **Edge cases:** salts absent for cached matches ⇒ Stage 0 says so
  and the probe proceeds on fresh matches only.

## Acceptance criteria (testable)

- [x] Stage 0 report names the exact salt/cluster source field(s) with a
      verified example (one real match id → one successful download), or
      records that no source works — with the failing statuses. ✅ 2026-08-04:
      `POST /request/8925566573` → salt 1473825276 → HTTP 200, 58.6 MB.
- [x] The retention matrix has ≥5 age buckets with recorded statuses; the
      measured window replaces the «~2 тижні» folklore wherever quoted.
      ✅ 2026-08-04: 6 buckets recorded (passive `no-salt` ×12) + 3 measured
      download ages; window >14d <57d; folklore corrected in the ADR-0013
      follow-up and `probe-opendota.ts` (ADR-0012's body is append-only —
      the follow-up is its correction).
- [ ] The Stage 1 diff report contains P50/P95/max, shared-second share,
      dead-second count, and region-agreement % — per player and pooled —
      for one named match id present in both sources.
- [ ] The go/no-go table row is filled against the fixed rule above, and the
      decision lands as a dated ADR-0013 follow-up note or a new ADR.
- [x] `fair-play-reviewer` has passed the Go-module addition (Amber
      new-native-dep review) BEFORE any `.dem` is parsed — recorded in the
      probe report. ✅ 2026-08-04: gate #1 (stdlib scaffold) + re-gate
      (klauspost/compress) both PASS; the manta diff still gets its own
      gate in Stage 1 before the first parse.
- [x] Vendor calls across the whole probe ≤ 15 (salt lookups + nothing else),
      all through the budget counter; downloads from Valve's replay hosts are
      not vendor-API calls but are still sequential with ≥1.5 s spacing.
      ✅ 2026-08-04: stratz 3 + opendota 11 = 14/15; Stage 1 needs 0 more.
- [x] No file under `data/replays/` is ever committed (gitignore already
      covers it; the AC pins the intent). ✅ held through every Stage 0
      commit (`git status` clean of `data/`).

## Fair-play check

Green in substance, Amber in process. Reading a finished match's `.dem` is
post-match analysis — exactly what the product exists for; no live component,
no game-client contact, no memory/input/file-mod. The Amber gate is the NEW
NATIVE MODULE rule: the Go binary goes through `fair-play-reviewer` before
first use (AC above). Nothing here can produce an in-match edge: replays of
finished games only.

## Data & dependencies

STRATZ schema (salt/cluster fields — to be named by Stage 0), possibly
OpenDota as fallback (budgeted, ADR-0012 caveats); Valve replay hosts;
`match_playback` (SPEC-0026) as ground truth; SPEC-0029 region geometry
(`packages/core/src/analysis/regions.ts`) reused for the agreement metric —
the probe must import it, never re-declare it (the matchupCardCoverage
lesson). New: `services/replay-parser` Go module (probe-scoped), dotabuff/manta
dependency — justified in the PR per house rule.
_[implemented as: plus `github.com/klauspost/compress` v1.19.1 (zstd decoder
only, pure Go, zero transitive deps) — Stage 0 measured that fresh replays
arrive zstd-compressed under the `.dem.bz2` URL and Go stdlib has no zstd;
fair-play re-gate passed on that exact diff (commit 9288e6e).]_

## Non-goals / future

The production parser service (own ADR + spec after a GO). Corpus-scale
backparsing. Replay auto-download on request paths (fair-play-adjacent and
cost-bearing — needs its own review). Non-position streams from manta
(combat log, item events) — the probe proves the seam on positions only;
stream widening is the post-GO spec's job. Replacing playback capture — the
weekly CLI continues regardless (the bridge and the durable path overlap on
purpose until the parser is production-real).

## Probe report — Stage 0 (2026-08-04)

Trigger: founder decision 2026-08-04 (recorded in the ADR-0013 follow-up
note) — §8 had not formally bitten. Deviations recorded inline above.

### Salt-source table (H2)

| source                                                  | field(s) / route                                                    | cost                       | works at age                                                                                                                                           |
| ------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| STRATZ `match(id:)`                                     | `replaySalt`, `clusterId` (introspected — local refs had neither)   | 1/match (+1 introspection) | **dead**: `replaySalt: null` at 1d AND 90d, even where STRATZ itself parsed the match (fresh bucket carries playbackData); `clusterId` fills (274/191) |
| OpenDota `GET /api/replays`                             | —                                                                   | —                          | **endpoint removed**: HTTP 404 `{"error":"Not Found"}`, multi- and single-id                                                                           |
| OpenDota `GET /api/matches/{id}` (passive)              | `replay_salt`, `cluster`                                            | 1/match                    | no salt without GC data — `has_gcdata: false` on every probed match, fresh included                                                                    |
| **OpenDota `POST /request/{id}` → `GET /matches/{id}`** | job (≈2–5 min queue) → `replay_salt`, `cluster`, ready `replay_url` | **2/match + latency**      | ✓ 1d · ✓ 14d · ✓ **57d** — GC data (the salt) outlives the file                                                                                        |

ADR-0012's "alive but untested" `POST /request` turned out to be the ENTIRE
acquisition story: salts are minted on demand, never exposed passively.

### Download matrix (H1/H3)

Passive pass: 12 matches × 6 age buckets (1/7/14/28/57/90 d), status
`no-salt` on all — see the `probe:replay-retention` output. Request-route
measured ages:

| match      | age | container | HTTP    | on disk | unpacked        |
| ---------- | --- | --------- | ------- | ------- | --------------- |
| 8925566573 | 1d  | zstd      | 200     | 58.6 MB | 99.1 MB (1.69x) |
| 8905708764 | 14d | bzip2     | 200     | 54.1 MB | 84.0 MB (1.55x) |
| 8842742716 | 57d | —         | **502** | —       | —               |

- **H1 confirmed verbatim** — OpenDota returns the assembled `replay_url`:
  `http://replay274.valve.net/570/8925566573_1473825276.dem.bz2` → 200.
- **Measured retention window: >14 days, <57 days.** The «~2 тижні»
  folklore retired in the unexpected direction — the window is LONGER.
  Valve's "gone" is **HTTP 502**, not 404. A ~4w bisection point costs
  2 calls and belongs to the post-GO spec.
- **Container change caught live:** fresh = zstd under the `.bz2` URL,
  14d = bzip2; `dem.Open` sniffs magic bytes, never the extension.

### Sizing

Median ≈56 MB compressed / ≈92 MB unpacked per ~30-min match. Founder rate
87 matches/28d ⇒ **≈5.2 GB/month compressed** (≈8.6 GB unpacked) against
ADR-0013's ~50 MB/month playback — a ~100× ratio. Reading for the post-GO
spec: the `.dem` is a transient artifact (download → parse → keep derived
output), not a stored corpus.

### Gates & budget

- fair-play gate #1 (stdlib-only scaffold): **PASS**, before any file read.
- fair-play re-gate (klauspost/compress v1.19.1, zstd): **PASS, Green** —
  zero transitive deps, pure Go.
- Vendor calls: **stratz 3 + opendota 11 = 14/15**, all through
  `createPostgresCallBudget` (visible in `pnpm corpus:stats`). Stage 1
  needs 0 more — 14 is the probe's final spend unless the fallback below
  fires.
- Valve downloads: 3, sequential, ≥1.5 s spacing. Nothing under
  `data/replays/` committed.

### Stage 1 hand-off

- Candidate: **8925566573** (31 min) — `.dem` on disk AND a
  `match_playback` row.
- 8905708764 is downloaded but has no `match_playback` row today, so it
  cannot serve the diff.
- Fallback if manta crashes on the candidate: 8925659507 (fresh, has
  playback) needs a salt via the request route = 2 calls → the probe would
  end at 16/15. That breach is the founder's call, not a session's.
