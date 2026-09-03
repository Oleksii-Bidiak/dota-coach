> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0033 — Go/manta replay-parser probe (the ADR-0013 durable path, probed first)

- **Status:** approved & ARMED — founder sitting 2026-08-03, as written;
  fired only by the ADR-0013 §8 trigger (missing fields or coverage biting a
  shipped detector). (Authored 2026-08-03; this spec makes the probe
  MECHANICAL for a weaker-model session — every step has a testable exit,
  nothing is left to invent.) FIRED 2026-08-04 — founder decision, not a
  §8 bite. **PROBE COMPLETE 2026-08-04 — verdict GO in substance
  (NO-GO by the letter of the rule below); decision artifact:
  [ADR-0016](../adr/0016-go-manta-parser-is-viable.md).**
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
      download ages; window >14d <57d. Both ADR bodies that quote the
      folklore (0012, 0013) are append-only, so the correction lives where
      an ADR takes one: the dated ADR-0013 follow-up note, plus the code
      comment in `probe-opendota.ts`.
- [x] The Stage 1 diff report contains P50/P95/max, shared-second share,
      dead-second count, and region-agreement % — per player and pooled —
      for one named match id present in both sources. ✅ 2026-08-04:
      match 8925566573, tables below.
- [x] The go/no-go table row is filled against the fixed rule above, and the
      decision lands as a dated ADR-0013 follow-up note or a new ADR.
      ✅ 2026-08-04: table below; ADR-0016 accepted, ADR-0013 follow-up
      points to it. The rule's text is NOT edited — the departure is dated
      and argued in the ADR instead.
- [x] `fair-play-reviewer` has passed the Go-module addition (Amber
      new-native-dep review) BEFORE any `.dem` is parsed — recorded in the
      probe report. ✅ 2026-08-04: gate #1 (stdlib scaffold) + re-gate
      (klauspost/compress) + gate #3 (manta v1.5.0, module-cache sources
      inspected, BEFORE the first parse incl. --dump) — all PASS, Green.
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
  _(Not needed — manta read the candidate cleanly.)_

## Probe report — Stage 1 diff (2026-08-04)

Match **8925566573** (founder account, 52 min, container zstd). Parse:
27,186 samples in **7.3 s** wall clock. Stage 1 spent **0 vendor calls** —
the probe's total stands at **14/15**.

### What --dump / --dump-clock corrected before wiring was trusted

- **`m_fGameTime` no longer exists** on `CDOTAGamerulesProxy` in this build
  (any spelling — measured, not assumed). The clock is
  `(NetTick − m_nTotalPausedTicks)/30 − m_flGameStartTime`, pinned to
  `m_nPauseStartTick` inside a live pause; verified exactly at the horn:
  NetTick=6804 → 6804/30 = 226.80 = `m_flGameStartTime`.
- Wire widths moved (`m_lifeState` uint64, `m_iPlayerID` uint32) — the
  extractor coerces numerics instead of asserting widths.
- **Grid origin is one cell off the naive derivation**: measured constant
  bias +1.006/+1.003 on both axes ⇒ `grid = world/128 + 127`
  (`internal/grid/transform.go`, the single place that constant lives).
  After the fix: bias 0.006/0.003.
- **Sampling convention measured**: start-of-second beats mid-second
  (P50 0.81 vs 1.26; agreement 95.57% vs 94.65%) — STRATZ captures its
  sample near the START of the labeled second.

### The diff (per player and pooled)

| hero            | stratz s | manta s | shared | share | P50      | P95      | max  | region agree | dead excl | corpse s |
| --------------- | -------- | ------- | ------ | ----- | -------- | -------- | ---- | ------------ | --------- | -------- |
| Anti-Mage (1)   | 1765     | 2733    | 1713   | 61.5% | 0.82     | 1.21     | 1.94 | 96.73%       | 532       | 11       |
| Axe (2)         | 1914     | 2812    | 1874   | 65.7% | 0.83     | 1.23     | 1.52 | 94.50%       | 453       | 17       |
| Bloodseeker (4) | 1972     | 2652    | 1915   | 70.7% | 0.82     | 1.20     | 1.55 | 96.14%       | 613       | 17       |
| Mirana (9)      | 2207     | 2748    | 2126   | 75.2% | 0.81     | 1.20     | 1.51 | 94.92%       | 505       | 21       |
| Lina (25)       | 2106     | 2805    | 2056   | 72.0% | 0.81     | 1.21     | 1.98 | 96.06%       | 455       | 11       |
| Pugna (45)      | 2048     | 2848    | 2003   | 69.2% | 0.79     | 1.21     | 1.49 | 95.06%       | 417       | 24       |
| Leshrac (52)    | 1712     | 2205    | 1669   | 74.2% | 0.80     | 1.20     | 2.85 | 96.11%       | 1060      | 39       |
| Silencer (75)   | 1948     | 2478    | 1906   | 75.6% | 0.80     | 1.18     | 2.35 | 94.86%       | 766       | 32       |
| Rubick (86)     | 2128     | 2649    | 2055   | 75.5% | 0.80     | 1.21     | 1.40 | 95.96%       | 616       | 9        |
| Medusa (94)     | 2031     | 3044    | 1991   | 64.6% | 0.81     | 1.21     | 2.77 | 95.53%       | 221       | 11       |
| **pooled**      | 19831    | 26974   | 19308  | 70.2% | **0.81** | **1.20** | 2.85 | **95.57%**   | 5638      | 192      |

(manta-only seconds are mostly the ~145 s post-game tail plus seconds
STRATZ's ~1.5 s cadence skipped; share is reported, not judged.)

Diagnostics: manta range x 59.3..193.7 / y 59.6..189.7 (inside the band);
bias dx 0.006 / dy 0.003; Pearson r 0.9998 both axes; clock sweep won at
Δ=0 (P50: 2.58 ← **0.81** → 2.38).

**Border decomposition** (probe ±1.5 units around the STRATZ point):

- interior seconds (91.7% of shared): agreement **99.904%**;
- border-adjacent seconds (8.3%): agreement 47.46% — a coin flip, exactly
  what two samples of the same walk taken at different instants inside the
  second produce on a line;
- **every disagreeing pair sits ≤ 1.44 grid units apart** (P50 0.82) — not
  one geometric error in 19,308 shared seconds.

### Consumer equivalence — the three shipped finders on both playbacks

30 finder runs (10 viewers × dead-map/rotation/space): **18/30
byte-for-byte identical**; 9 more found the SAME finding with evidence
numbers shifted ≤4 s (dwell/absence seconds — STRATZ's coarser cadence);
**3 existence flips on threshold-marginal cases**: Silencer-rotation
disappeared, Axe-rotation appeared, Rubick-space gained a second run. The
recalibration answer: definitions and units transfer as-is; single-match
findings NEAR a threshold are source-sensitive — the production spec must
carry that caveat.

### Verdict

| rule                                    | measured | threshold       | pass |
| --------------------------------------- | -------- | --------------- | ---- |
| region agreement (shared alive-seconds) | 95.567%  | ≥ 99%           | ❌   |
| pooled P95 distance                     | 1.20     | ≤ 18 grid units | ✅   |

By the letter of the fixed rule: **NO-GO (for now)**, failing margin
3.43 п.п. on agreement. **Founder decision 2026-08-04: GO in substance** —
the rule's own rationale ("feed the same detectors without recalibration")
is met away from borders (interior 99.904% ≥ 99%), the entire miss is
measured sampling-phase noise of the ground truth itself (max disagreement
1.44 units), and P95 carries a 15× margin. Decision artifact: ADR-0016;
the marginal-findings caveat travels with it.
