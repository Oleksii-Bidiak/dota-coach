> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Role resolution — a referee for the 203 skipped reports

- **Status:** CLOSED — probe run 2026-08-13, **BAR 1 PASS · BAR 2 FAIL · BAR 3 FAIL**, so the kill-rule fired: the source is **not adopted**, §B is unimplemented and no table exists. The probe report below is the deliverable. (Approved 2026-08-13, in-chat «затверджую» after the Ukrainian retelling; open questions resolved — decisions recorded in this file.)
- **Owner:** founder
- **Related:** ADR-0019 (gate 2 is BRACKET and stays there — this spec is role
  only) · SPEC-0022 (measured that the unresolved matches are UNPARSED, not
  unlabelled — the reason this is a probe) · SPEC-0054 (the denominator lesson
  §C rests on) · SPEC-0050 / `ranks.go` (the extraction template source (b)
  would follow, if it is ever measured) · `docs/VENDOR-INVENTORY.md` Part 2 +
  Part 5 rows 1 and 21 · `docs/REPLAY-INVENTORY.md` Part 2 (the
  `m_iStartingPosition` trap) · `.claude/rules/analysis-quality.md` (the floor)
  · route sitting 2026-08-13

## Problem / why

`pnpm report:candidates` refuses to compose **203** reports because it cannot
name the player's position. The refusal is one line —
`apps/api/src/services/reportService.ts:352-354` throws `ROLE_UNRESOLVED` when
the viewer's `player.role` is `undefined` — and that field has exactly one
producer in the whole codebase: `roleFromPosition` in
`packages/dota-client/src/stratz/map.ts:59-67`, which turns STRATZ's
`"POSITION_1"` into `"pos1"` and returns `undefined` for anything it does not
recognise, because its own comment says «never guess a role».

So **«our own role detection» is a vendor label**, and that is worth naming
plainly before anything is compared against it: this spec measures a second
vendor against a first vendor, not against ground truth. Nothing below claims
otherwise, and the bars are set where they are because of it.

Two candidate sources are censused and neither is measured:

- **(a) OpenDota parsed `players[]`** — `position_est`, `lane_role`, `lane`,
  `is_roaming` (VENDOR-INVENTORY Part 2: 205 player leaves on a parsed match,
  **we read 0 of them**; Part 5 row 1 queues exactly this comparison). Free,
  and already present on a large minority of matches we hold: `od_data.
has_parsed` was true on **26 of 60** sampled acquired matches (43%,
  Part 5 row 21, measured 2026-08-11).
- **(b) the replay's `m_iStartingPosition`** — a NAMED OPTION, deliberately not
  measured here. See non-goal 4.

**Why this is a probe with pre-registered bars and not an adoption.** SPEC-0022
asked a near-identical question of STRATZ's other role fields and got a hard
answer: the 192 `ROLE_UNRESOLVED` matches of that run were **192 of 192
unparsed**, not unlabelled. A vendor is silent about a match because the match
was never parsed — and if unparsed-on-STRATZ correlates with unparsed-on-
OpenDota, source (a) will agree beautifully everywhere we already know the
answer and resolve nothing where we do not. That is the most likely single
outcome of this spec, it costs ~11 minutes of sequential calls to find out, and
the spec is written so that outcome is a **result**, not a failure.

## Scope

- **In scope:** §A an operator probe measuring source (a) against our labels,
  against bars written before the numbers exist; §B a conditional fallback
  ladder with provenance, only if every bar passes; §C the reach accounting the
  Done entry must quote. The probe report is appended to this spec either way.
- **Out of scope:** any change to a detector, a threshold, a lesson source or
  an insight id. The prize here is **denominator and reach**, nothing else.

## Behaviour (the contract)

### §A The probe — `pnpm probe:role-source`

An operator CLI, never a route (the pin `replay:acquire` already carries).
`--dry-run` plans with **0 vendor calls**.

**A.1 — two populations, two units, on purpose.**

- **CONFIDENT set**: player-rows in corpus matches where our `role !==
undefined`. The unit is the **player-row** `(matchId, steamAccountId)` — one
  fetched match yields up to ten of them, which is why agreement is cheap.
- **UNRESOLVED set**: the matches `report:candidates` skips with
  `ROLE_UNRESOLVED`, i.e. where the **viewer's** role is undefined. The unit is
  the **match**, viewer-row only, because that is the row the skip costs.

Each bar below reads its own unit. Mixing them is how a resolution rate gets
quoted off an agreement denominator.

**A.2 — the fetch.** One `GET /matches/{id}` per sampled match, **sequential**,
**≥2.5 s apart**. That spacing is not caution, it is measured: the Part 5
row-21 run lost its last 16 calls to a 429 and a follow-up **65 s later was
still 429 — the penalty window outlives a minute**. Every call goes through the
daily budget with `vendorCaps(env)` (`.claude/rules/api.md`): a call past a cap
is refused with `QUOTA_BUDGET`, never silently dropped.

The existing `fetchReplayFacts` cannot serve this — `replayFactsSchema`
(`packages/dota-client/src/opendota/client.ts:114-119`) strips `players[]`
whole, on purpose, and that stays true for the acquisition path. The probe gets
its own narrow zod schema in the same client (no inline fetch anywhere else —
`.claude/rules/dota-data.md`), reading the four role fields **and**
`od_data.has_parsed`, so «the source was absent» is never confused with «the
source disagreed».

**Pre-registered sample:** every match in the UNRESOLVED set (203 at last
count) plus **60** confident matches, 10 from each cohort label present in
`corpus_labels`. A cohort holding fewer than 10 contributes what it has and the
shortfall is **stated, never backfilled from another cohort**. Ceiling: **263
OpenDota calls, ~11 minutes**. Written here so the budget is a decision, not a
surprise.

**A.3 — the mapping is a hypothesis, not a decode.** The hypothesis under test
is `position_est: n → posN` for 1–5. VENDOR-INVENTORY's standing rule applies:
**a name is not a meaning.** The probe therefore prints the full confusion
matrix — our `pos1…pos5` against every `position_est` value observed, including
unexpected ones — so a systematic off-by-one or a different vocabulary shows up
as structure instead of hiding inside a low agreement percentage. `lane_role`
and `is_roaming` are printed in the same table and are candidates for nothing:
`lane_role` has four values against our five roles and cannot address the
pos4/pos5 cell by construction. (One sample in Part 2 shows `lane`, `lane_role`
and `position_est` all reading `2` on the same player, which proves exactly
nothing and is the reason the matrix is printed rather than a summary.)

**A.4 — the bars, written before the numbers exist.**

| bar                            | population                                              | threshold                            |
| ------------------------------ | ------------------------------------------------------- | ------------------------------------ |
| **BAR 1 — agreement**          | confident player-rows where the source supplies a value | **≥ 95%**                            |
| **BAR 2 — no hidden position** | each position holding ≥ 30 confident player-rows        | **≥ 85%** agreement, every one       |
| **BAR 3 — reach**              | UNRESOLVED matches, viewer-row                          | source supplies a value on **≥ 50%** |

BAR 2 exists because ADR-0019 gate 2 already learned to report agreement **per
cell rather than in total**; here the axis is position, because pos4/pos5 is
the known-hard cell and a 95% total carried by pos1 and pos5 would be a lie of
composition. A position under 30 rows is printed **"insufficient sample" by
name** and its absence is stated in the report; it is never averaged into
BAR 1.

**All three must pass. Any one failing refuses adoption.**

**KILL-RULE.** If any bar fails: no source is adopted, §B is not implemented,
no schema is added, and **this spec's deliverable is the probe report appended
below**. No bar may be re-read, swept, widened or re-derived once the numbers
arrive. If a bar looks wrong in hindsight, that is a **spec change with the
founder's name on it, written before a second run** — never a re-read of the
first. (`analysis-quality.md`: a rising floor bought by a weaker gate is the
founding defect wearing a metric as a disguise.)

**The expected failure is named in advance** so it cannot be reported as a
surprise: if `has_parsed` is false on most of the UNRESOLVED sample, BAR 3
fails, and the finding is _«both vendors are silent about the same matches»_ —
the SPEC-0022 result reproduced on a second vendor, for ~11 minutes of calls.

### §B Conditional adoption — the fallback ladder (only if all three bars pass)

- **Our label first, always.** The validated source is consulted **only** where
  `player.role === undefined`. A match we already label is **never** relabelled
  — which keeps every existing report byte-identical and makes the whole delta
  attributable to the newly-resolved rows.
- **Provenance is on the row**, so a later session can tell what a number rests
  on: `match_role_labels (match_id, steam_account_id, role, source,
fetched_at)`, `source` a closed union — today `"opendota-position-est"` only.
  Nothing ever writes the STRATZ label into it; that label stays in
  `matches.raw`, and this table is strictly the fallback ledger. (This would be
  the first thing we persist from an OpenDota match payload — no such table
  exists in `apps/api/src/db/schema.ts` today. See open question Q1.)
- **`packages/core` learns nothing.** `Role`/`ROLES`
  (`packages/core/src/domain/player.ts:63-65`) and `PlayerPerformance.role`
  (`packages/core/src/domain/match.ts:54`) are unchanged and gain no new
  values. The ladder is applied in `apps/api` where the match is assembled;
  core stays pure and unaware that a second source exists
  (`.claude/rules/core-portability.md`).
- **Filling is an operator CLI** walking the skipped list, budgeted and
  sequential. The request path **reads** the table and never fetches; with an
  empty table it degrades to exactly today's `ROLE_UNRESOLVED` behaviour.
  Pinned by a test, not by intention.
- **No detector text changes.** No threshold moves, no `LessonSource` is added,
  no insight id is created.

### §C Honest reach accounting — read off the code, not guessed

**The naive prediction is that more reports means a lower rate. That prediction
was made in SPEC-0054 and it was wrong**, and the reason is mechanical:
`apps/api/src/scripts/reportCandidates.ts:449-479` pushes a _skipped_ candidate
into `candidates` anyway, with `note: error.code` and `kinds: "—"`, and `base`
(`:307-334`) has already set `hasPlayback` / `hasParse` before the throw. So:

- coaching-rate **denominator** is `candidates.length` (`:558`) — the 203 are
  **already in it**;
- coaching-rate **numerator** is `kinds !== "—" && !kinds.startsWith("0C")`
  (`:524-526`) — the 203 are excluded from it today;
- the mechanism denominators are `candidates.length` and `tier3Covered`
  (`:531-537`) — and `tier3Covered` counts the skipped rows too.

Resolving a role therefore moves **numerators only**. **The expected direction
of coaching-rate and mechanism-rate is UP or FLAT — never DOWN.** BACKLOG's
SPEC-0054 entry states the lesson to keep: _«a report the corpus script skips
is not missing from the denominator, it is sitting in it as a zero»_.

**What genuinely can get worse is THICKNESS, and that is the number to watch.**
The newly-composed reports sit on matches thin enough that STRATZ never
labelled them, so they will land observation-only with few insights — all 8 of
SPEC-0054's did. ADR-0019 gate 5 measured the shape of that defect when IMP was
removed: two-insight reports went **109 → 195 of 1410**. The Done entry must
therefore quote **observation-only and the two-insight count** alongside the
rates, before and after.

**Which numbers to quote, and the caution.** The last measured pair, in the
SPEC-0054 Done entry of `docs/BACKLOG.md`: coaching-rate **393/1621 (24.2%)**,
mechanism **223/1621 (13.8%)** corpus and **93/183 (50.8%)** covered,
`skipped 203`. `.claude/rules/analysis-quality.md` still carries an older
**389/1621 (24.0%)** on its floor line, and `STRATEGY-2026H2.md` /
`REPLAY-INVENTORY.md` quote the skip as «203 of **1,832**» against BACKLOG's
1,621 — the denominators disagree across documents. **None of these is quoted
as a current claim.** The run re-measures `pnpm report:candidates` **twice**
(RUNBOOK §4: one run is not a measurement) and quotes its own fresh pair; the
21.2% baseline stays the fixed reference point and is never restated as
current.

**And the third honesty.** `report:candidates` runs on ONE cohort —
`account:<steam32>` (`reportCandidates.ts:236`) — so the 203 are the founder's
own corpus. A source that resolves them changes what the **floor metric** sees;
it does not by itself change what a **beta tester** sees. Say which, every time.

## Acceptance criteria (testable)

- [x] `pnpm probe:role-source --dry-run` prints the planned call count and the
      sample composition per cohort, and makes **0 vendor calls**.
- [x] The live run makes **≤ 263** OpenDota calls, sequential, **≥ 2.5 s**
      apart, every one through the call budget; a run that would exceed a
      vendor cap is refused with `QUOTA_BUDGET` rather than truncated silently.
      _Spent exactly 263; `corpus:stats` confirms the day's opendota counter._
- [x] For the CONFIDENT set the probe prints: total player-rows; rows where the
      source is **absent** (`has_parsed` false, or field missing) counted
      **separately** from rows where it **disagrees**; overall agreement;
      per-position agreement with per-position N; and the full confusion matrix
      including every unexpected `position_est` value observed.
- [x] For the UNRESOLVED set the probe prints: N matches, viewer-row resolution
      rate, and the `od_data.has_parsed` true/false split — so a BAR 3 failure
      is attributable to vendor silence rather than to our join.
- [x] **The probe report is appended to this spec**, with all three bars
      restated and each marked PASS or FAIL against its own number. This is the
      deliverable regardless of outcome.
- [x] **If any bar FAILS:** nothing beyond the probe merges, §B stays
      unimplemented, no table is created, and a BACKLOG Done line records the
      numbers and the kill. `pnpm report:candidates` is **not** re-run for a
      delta claim, because nothing changed. _This is the branch that ran._
- [ ] ~~**If all bars PASS:** a test asserts a match carrying our own label is
      **not** relabelled (its composed report is byte-identical), and a test
      asserts the request path makes **0 vendor calls** with an empty label
      table and degrades to today's `ROLE_UNRESOLVED` behaviour.~~ **N/A — bars
      2 and 3 failed.**
- [ ] ~~**If all bars PASS:** `pnpm report:candidates` is re-run **twice**, and
      the Done entry quotes before/after with denominators for: coaching-rate,
      mechanism-rate on **both** denominators, observation-only, the
      two-insight-report count, and `skipped N: ROLE_UNRESOLVED n`.~~ **N/A —
      nothing changed, so there is no delta to quote.**
- [x] `pnpm lint && pnpm typecheck && pnpm test` green.

## Fair-play check

**Post-match only.** The probe and any backfill are operator CLIs and never
routes — the same pin `replay:acquire` carries. The datum is a role label on a
**finished** match, which any player can read off their own replay or off
OpenDota's public match page: Green under the founder's 2026-08-11 test
(«could any player obtain this themselves?»). Nothing here reads game memory,
automates input, touches game files, or reaches a live match — and §B
explicitly forbids the request path from fetching, so no part of this can drift
onto a live surface. No GSI is involved.

## Data & dependencies

- **Reads (banked, 0 calls):** STRATZ `MatchPlayerType.position` via
  `mapStratzMatch` (`packages/dota-client/src/stratz/map.ts:175`, `:299`),
  stored in `matches.raw`; the skip site
  `apps/api/src/services/reportService.ts:352-354`; the counter
  `apps/api/src/scripts/reportCandidates.ts:479, 547-551, 623`.
- **Fetches:** OpenDota `GET /matches/{id}` → `players[].position_est`,
  `.lane_role`, `.lane`, `.is_roaming`, plus `od_data.has_parsed`
  (VENDOR-INVENTORY Part 2 and Part 5 rows 1 and 21).
- **New:** one narrow zod schema + client function in
  `packages/dota-client/src/opendota/client.ts`; `replayFactsSchema` (`:114`)
  is untouched. §B adds `match_role_labels` to
  `apps/api/src/db/schema.ts` — the first OpenDota-payload-derived table.
- **Unchanged:** `packages/core` domain types, every detector, every threshold.

## Non-goals / future

1. **No live fetching on any request path.** Probe and backfill are operator
   CLIs; the route reads what is banked or degrades exactly as it does today.
2. **No adoption of `rank_tier` / `computed_mmr` from anywhere.** Bracket is
   ADR-0019 **gate 2** (`m_iRankTier` against the vendor label, reported per
   bracket) and it stays there. This spec touches ROLE only and must not
   smuggle a bracket in on the same fetch merely because the payload carries
   one.
3. **No hand-written role table.** If neither source passes, the answer is that
   the 203 stay skipped — not that somebody types positions in by hand.
   `roleFromPosition`'s own rule holds: **never guess a role.** A guessed label
   is worse than a missing one, because it enters a benchmark cell silently.
4. **Source (b), `m_iStartingPosition`, is a NAMED OPTION measured only if (a)
   fails**, and then in its own spec citing this report. Reasons in order:
   (a) needs no parser work, (b) needs a forward-only extraction — a new
   emitted row type on the `services/replay-parser/internal/parse/ranks.go:
47-59` template, a `contract.json` entry, a `PARSER_VERSION` bump and a
   `pnpm replay:reparse-local` pass. Its one measurement is discouraging:
   REPLAY-INVENTORY Part 2 records it reading **0 for most players and 2 for
   one** on the single match measured, where **0 may mean "unassigned" rather
   than "position 0"**, and _«a role source that is silent on most players
   fixes nothing»_. Two facts a future spec must handle rather than inherit:
   the field sits on the per-**team** entity
   (`CDOTA_DataRadiant`/`CDOTA_DataDire`), so its index runs 0–4 within a team
   and needs a team→slot join, **not** the 11-slot `m_vecPlayerData` layout
   `ranks.go` walks; and only 16 replays are on disk, so (b) can only ever
   **referee**, never **resolve** the 203.
5. **`lane_role` and `is_roaming` are printed by the probe and adopted by
   nothing.**

## Open questions (founder)

1. **Storage form vs ADR-0006.** ADR-0006 says cache the raw vendor payload
   once. The parsed OpenDota match payload is ~205 leaves × 10 players and we
   want four numbers out of it. **Proposal:** bank only the extracted
   per-player role fields (§B's `match_role_labels`), not the raw payload, and
   record the deviation here rather than opening an ADR. Confirm — or bank raw?

   **Decision (founder, 2026-08-13, in-chat):** as proposed — bank only the
   EXTRACTED per-player role fields in the dedicated `match_role_labels` table,
   not the raw OpenDota payload. The ADR-0006 deviation is recorded in this
   spec; no new ADR is opened.

2. **If BAR 3 fails while BARs 1–2 pass** — the SPEC-0022-shaped outcome, where
   the source is accurate exactly where we already know the answer and silent
   exactly where we do not — the kill-rule as written refuses adoption and this
   spec ends. **Confirm that is what you want.** The alternative is taking on a
   permanent second-vendor dependency to recover a handful of reports, for
   reach we could not state.

   **Decision (founder, 2026-08-13, in-chat):** confirmed as written — the
   kill-rule stands and the spec ends. No permanent second-vendor dependency is
   taken for a handful of reports.

## Probe report

**Run 2026-08-13** — `pnpm probe:role-source`, 263 OpenDota calls (exactly the
pre-registered ceiling), sequential at 2.5 s, every one through the daily
budget; `pnpm corpus:stats` confirms `2026-08-13 opendota 263 calls` against a
same-day baseline of zero. 0 fetch failures, 0 rate-limiting, run not
truncated. Sample as pre-registered: **203** UNRESOLVED matches + **60**
confident matches (10 from each of the 6 cohort labels — no cohort fell short,
so no shortfall to state). The two populations turned out disjoint, so the
union was the full 263.

### The bars

| bar                                              | number                                                 | verdict  |
| ------------------------------------------------ | ------------------------------------------------------ | -------- |
| **BAR 1** — agreement ≥ 95%                      | **97.1%** (136/140 supplied rows)                      | **PASS** |
| **BAR 2** — ≥ 85% per position holding ≥ 30 rows | **no position reached 30 rows** (every one sits at 28) | **FAIL** |
| **BAR 3** — reach ≥ 50%                          | **9.9%** (20/203 UNRESOLVED viewer-rows)               | **FAIL** |

**Verdict: the KILL-RULE fires. No source is adopted, §B is not implemented, no
table is created, `packages/core` is untouched and `report:candidates` was not
re-run for a delta claim — nothing changed.** The deliverable is this report.

### BAR 2 failed on SAMPLE, not on accuracy — and that is still a FAIL

Every position supplied exactly **28** rows against a pre-registered minimum of
30, so no cell was gradeable and the bar is unevaluable. The arithmetic is
mechanical: a parsed match supplies 10 rows, i.e. 2 per position, and **14 of
the 60 confident matches were parsed** — the bar needed 15.

The per-position rates the run printed (pos1 96.4%, pos2 100%, pos3 96.4%,
pos4 96.4%, pos5 96.4%) are recorded here as observations and are **not a bar
result**. Reading them as one would be exactly the re-read the kill-rule
forbids. **And it changes nothing either way: BAR 3 refuses adoption on its
own**, and BAR 3's number is a fact about corpus coverage, not about how many
matches we sampled — a bigger confident sample would grade BAR 2 and would not
move the reach by a single match.

### Where the source is silent, and it is the same place we are

- **UNRESOLVED set:** `od_data.has_parsed` was **false on 184 of 203** matches.
- **CONFIDENT set:** **455 of 600** player-rows carried no `position_est`, and
  **all 455** sat on `has_parsed:false` matches; 5 more were unjoinable
  (anonymous profile).

**This is the SPEC-0022 result reproduced on a second vendor, for 11 minutes of
calls, exactly as the spec predicted in advance.** A vendor is silent about a
match because nobody parsed it, and the two vendors are silent about the same
matches. The 203 stay skipped.

_One nuance worth banking rather than smoothing:_ **20** viewer-rows supplied a
value while only **19** matches reported `has_parsed:true` — so one match
carried the role fields with the flag false. `has_parsed` is a good predictor of
those fields' presence, not a guarantee, and a future reader should not use it
as a proxy for «the role fields exist».

### What the confusion matrix says — a real finding that does not change the verdict

Rows: our label · columns: the observed `position_est`. Only the values 1–5 were
ever observed; no unexpected vocabulary appeared.

|          |   1 |   2 |   3 |   4 |   5 |
| -------- | --: | --: | --: | --: | --: |
| **pos1** |  27 |   0 |   1 |   0 |   0 |
| **pos2** |   0 |  28 |   0 |   0 |   0 |
| **pos3** |   0 |   0 |  27 |   1 |   0 |
| **pos4** |   0 |   0 |   0 |  27 |   1 |
| **pos5** |   1 |   0 |   0 |   0 |  27 |

The hypothesis `position_est: n → posN` is **confirmed as the vocabulary** where
the source speaks: 4 off-diagonal cells out of 140, no systematic off-by-one, no
pos4/pos5 confusion cluster, and nothing outside 1–5. That is worth citing in a
future spec — it means the source's problem is reach, not meaning. It is
**not** an adoption: two vendors agreeing where both were parsed by the same
kind of pipeline is weak evidence about ground truth, and §A said so before the
numbers existed.

`lane_role` (1:56, 3:53, 2:31), `lane` (1:55, 3:54, 2:31) and `is_roaming`
(false:125, true:15) were printed over the same 140 rows and are **adopted by
nothing** (non-goal 5).

### Scope of the claim

The UNRESOLVED set is cohort `account:1088267496` — **the founder's own
corpus**. A source that resolved them would have moved what the **floor metric**
sees; it would not by itself change what a **beta tester** sees.

Source **(b)** `m_iStartingPosition` remains the named option under non-goal 4,
now with this report to cite. It inherits the two facts recorded there — the
per-team entity layout, and that only 16 replays are on disk, so it can
**referee** but never **resolve** the 203.
