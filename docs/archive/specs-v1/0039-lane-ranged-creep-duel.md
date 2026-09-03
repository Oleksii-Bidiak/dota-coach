> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Lane ranged-creep duel — the first detector fed by the replay parser

- **Status:** implemented 2026-08-06 (pre-flight measured the same day with
  `probe:lane-duel`; founder chose the detector and chose to carry both
  halves knowing the last-hit half correlates with cs@10 at r = 0.801)
- **Owner:** Oleksii
- **Related:** SPEC-0037 (the production parser and its `creepDeaths` stream
  — this is the first consumer), SPEC-0028/0029 (the tier-3 finder+detector
  shape this copies), SPEC-0009 §E (the same-population rule that forces the
  core-only cut), SPEC-0027 (playback types), SPEC-0021 (last-known-position
  honesty), ADR-0013 / ADR-0016 (why the parser exists),
  `.claude/rules/analysis-quality.md` (threshold categories, the banality
  ban, the coaching-rate floor), `docs/SKILL-CATALOG.md` §1

## Problem / why

The parser has shipped, the corpus is re-parsed, and **nothing reads its
output on any path to a user**: `reportService.loadPlayback` reads
`match_playback` (STRATZ) only, so `match_replay_derived` is seen by the
decode script, the GDPR export and account deletion — and by no detector.
ROADMAP names the next step as «the first detector fed by it», and
`.claude/rules/analysis-quality.md` holds the coaching-rate as the one metric
that may only be moved by new teaching sources or higher data tiers. The
parser is a higher tier that has so far given it nothing.

The material this detector uses is material **no vendor can serve**: STRATZ
`csEvents` carry no denies at all (measured, SPEC-0037 §F), and they identify
the unit that died only as an opaque `npcId`. The replay's combat log names
it in Valve's own words.

## What the pre-flight measured first (2026-08-06, pre-spec)

`apps/api/src/scripts/laneDuelProbe.ts` over all 149 parsed matches, **0
vendor calls**. Findings that shaped the contract — several of them
overturning what the plan assumed:

- **The vendor's playback is not patchy on the banked corpus.** 145 matches,
  1450/1450 players carry positions. So the parser's value is NOT wider
  coverage of the same streams (it adds 23 matches); it is the streams the
  vendor does not have. The detector therefore reads `creepDeaths`, not a
  better `MatchPlayback`.
- **The pairing is not symmetric, and averaging hides it.** `laneOpponentOf`
  requires the OPPONENT to be a core but lets the viewer be any role. Over
  all viewers the median share of the pair's ranged last hits is 36.4% and
  the median signed gap −4 — an artefact. Split by role: **cores 50.0% /
  gap 0** (as it must be, since both sides of every pair are in the set) and
  **supports 6.7% / gap −7**. A support measured against an enemy core is
  two populations, so **the duel is core-vs-core only**.
- **The lane-region filter holds but does little.** 97.0% of duel events
  already happen inside the pair's own lane corridor (22 569 of 23 273).
  It is applied for correctness — it removes jungle and base kills — and the
  spec says plainly that it is not doing work: the aggregate barely moves
  (36.4% → 35.7%).
- **The mechanism exists and leans one way.** Of the ranged creeps the
  opponent last-hit in the lane, the viewer was **standing in that lane for
  84.2%** of them. So the dominant lesson is mechanical, not positional; the
  positional class is real but small (median 2 events per fired duel).
- **`attackerUnit` is a footnote here.** 1.0% of duel events (224/23 273)
  were killed by a unit the hero owns rather than the hero.
- **The banality warning, and it is the important one.** The last-hit gap
  correlates with the cs@10 gap at **r = 0.801** — i.e. that half largely
  restates a tier-1 number the reports have carried since v1a. The deny half
  is looser at **r = 0.540**, and no vendor can compute it at all. Only 28.0%
  of duels ≥4 ranged creeps behind are NOT also ≥10 cs@10 behind.
  **Founder decision (2026-08-06): ship both halves in one finding**, with
  r = 0.801 recorded as a known property rather than discovered later.

### The ceiling on what this wave can move — and what it actually moved

**149 of 2427 corpus labels have a parsed replay**, which is 149 of the 1606
reports `report:candidates` composes (**9.3%**). That bounds any coaching-rate
movement before a line of the detector is written, and it is stated here so
the measured delta is not read as a weak finding.

**Measured after shipping (2026-08-06, `pnpm report:candidates`, 0 vendor
calls): coaching-rate 380/1606 (23.7%) → 381/1606 (23.7%).** One report. The
three reasons, none of them hidden:

1. **Coverage.** Only 9.3% of reports have a parse at all.
2. **The corpus account wins this duel.** It fires on **8 of 78** judgeable
   core duels for that account (10.3%) against **22.2%** across all ten
   players of the same matches. The duel is zero-sum, so the all-players rate
   is symmetric by construction; a single account below it is winning its own
   ranged creeps more often than losing them. A fact about the player.
3. **Overlap.** 7 of those 8 reports already carried a coaching insight, so
   only 1 crossed the floor.

**Nothing is being trimmed** — `probe:lane-duel` table 12 and the harness
agree exactly (8 and 8), which rules out the 4–7 insight cap as an
explanation. The lever on this number is parse coverage and more
parser-only detectors, not a looser threshold.

## Scope

- In scope: the seam that lets `composeReport` read `match_replay_derived`,
  **wired through `buildApp` and `server.ts` so a real request reaches it**;
  a pure finder in `packages/core`; the `laning.ranged-creep-duel` detector
  with en/uk messages and a `Lesson`; the probe kept as the committed sweep
  harness; the coaching-rate delta measured and stated.
  The route test (`apps/api/src/routes/reportLaneDuel.test.ts`) is not
  optional and the review found out why: the seam, the finder, the detector
  and the corpus measurement were all in place and green while
  `deps.replays` was still `undefined` on every live request, because
  `buildApp` had no way to accept a store. Every unit test passed throughout.
  Only a test that posts to `/api/reports` can say the feature is connected,
  and it is pinned to fail without the wiring.
- Out of scope: **the source-precedence question** — which source wins when
  a match has both a vendor playback and our parse. It buys 23 matches and
  costs an ADR plus the `findSpaceCreationRuns` fabrication hazard already
  documented in `replayDerived.ts`; the derived row enters as its OWN input
  and `loadPlayback` is not touched. Also out: melee creeps, siege creeps,
  neutral camps, `eventLocation` / `neutralCampType` (opaque ints with no
  enum in manta's protos — the ADR-0015 ban applies until a §F-style decode
  lifts it), and any claim about gold or XP values of a deny.

## Behaviour (the contract)

### Inputs

- `DerivedCreepDeath[]` and the parser's `positions`, from
  `match_replay_derived` — absent for most matches, which is normal.
- The `Match` payload for roles, hero ids and the lane opponent.

### The duel

For a viewing player whose role is `pos1`/`pos2`/`pos3` and whose lane
opponent resolves (`laneOpponentOf` — exactly one enemy core in the same
assigned lane), over ranged lane creeps (`npc_dota_creep_goodguys_ranged`,
`npc_dota_creep_badguys_ranged`) that died at or before `LANING_END_SECONDS`
and were killed by one of the two:

- an event **counts** only when the killer stood in the pair's own lane
  region at that second (`regionAt` over the parser's own positions — the
  combat log's `location_x/y` are 0.0 and unusable);
- `contested` = events that are not denies;
- `gap` = the viewer's last hits minus the opponent's;
- `denyChances` = ranged creeps of the VIEWER's own team that a hero killed
  in the lane — each is either the viewer's deny or the opponent's last hit;
- `denyRate` = the viewer's denies ÷ `denyChances`;
- `stoodThere` = of the ranged creeps the opponent last-hit, how many the
  viewer was in that lane region for.

**Events with `attackerUnit` set are excluded from the duel entirely**, and
the reason is the lane filter rather than fairness: an event is placed on the
map by the KILLER's hero position, and `attackerUnit` says the hero was not
the killer — so such an event cannot be located at all, and a duel scoped to
a lane corridor cannot admit an unlocatable event. Counting it in the totals
while exempting it from the filter would be two rules where one will do.
Measured cost: **1.0%** of duel events (224 of 23 273).

### Trigger

Fires when `contested ≥ 12` **and** (`gap ≤ −6` **or**
(`denyChances ≥ 8` and `denyRate ≤ 5%`)).

**Calibrated, not picked** (probe table 11, 658 judged core duels, the probe
mirroring the shipped rule including the `attackerUnit` exclusion): this fires
on **22.2%**, of which **6.7%** lose BOTH halves. The rejected values and
their rates: `gap ≤ −4 / denyRate ≤ 10%` fires on **38.3%** — more than a
third of core laners, and the looser gap is exactly where the cs@10
correlation dominates; `gap ≤ −6 / denyRate ≤ 10%` fires on **32.1%**, where
the deny half alone accounts for 111 of those 211 fires; `gap ≤ −5 /
denyRate ≤ 5%` fires on 26.3%. The 5% deny bar rather than 0% because 0% is
brittle — a single deny in twenty chances would flip it, and that is not a
different behaviour. `contested ≥ 12` judges 658 of 732 duels; lowering it to
8 judges 728 and moves the rate to 21.4%.

### Output

One insight, `id: "laning.ranged-creep-duel"`, `phase: "laning"`:

- **severity** `major` when both halves qualify, else `minor`.
- **kind** `coaching` with a `Lesson`, because the mechanism is present:
  `why` names the split (`stoodThere` of the creeps he took, you were in the
  lane), `action` names the half that is worse. If `stoodThere` cannot be
  computed for any event (no position samples), the insight degrades to
  `kind: "observation"` carrying the counts only — a prescription without its
  mechanism is what «урок або мовчання» forbids.
- **evidence** carries the counts and the timestamps of the opponent's
  ranged last hits, so the player can find them in their own replay.
- Copy must not restate cs@10. What it may say is what cs@10 cannot: the
  contested denominator against **this** opponent, the denies, and where the
  player stood.
- **The action must carry a digit.** SPEC-0003 rule 2 ships with an empty
  trigger registry, so a prescription without a number is degraded to an
  observation — silently, and with the detector's own output still looking
  correct. Enforced by a test in both locales.

### One lane pair, one lesson (`dropRedundantLaneCsFinding`)

When this insight fires, `laning.lane-cs-diff` (SPEC-0024 §B) is **dropped
from the report** unless its severity is `strength`. The two compare the same
two players over the same ten minutes and the duel says strictly more: the
contested creep, the denies, where the player stood. Shipping both spends two
of a 4–7 slot report on one fact, and the measured r = 0.801 says how much of
one fact it is.

The ahead case survives because the duel only ever fires on a loss, so a
`strength` cs-diff is saying something this insight never says. SPEC-0024's
acceptance criterion for `laning.lane-cs-diff` therefore holds at the
detector level and is narrowed at the report level, on matches that have a
parse — recorded there too.

### Errors / failure modes / edge cases

- No derived row, no creep stream, or `creepDeathsUnavailable` → the finder
  is not run and the detector is silent. Never an error, never a zero.
- Viewer is a support, or the lane opponent is ambiguous → silent (the
  populations differ; this is the SPEC-0009 §E rule).
- `contested < 12` → silent. A short duel is not evidence.
- Positions missing for the viewer at an event → that event is excluded from
  `stoodThere` and its denominator, never counted as "was not there".
- Denies are never added to `contested`, and `contested` is never presented
  as "creeps available" — ranged creeps that died to non-heroes are not in
  the stream at all.

## Acceptance criteria (testable)

- [x] Given a derived row with a creep stream and a resolved core duel where
      `contested ≥ 12` and `gap ≤ −6`, the detector emits one
      `laning.ranged-creep-duel` insight with `kind: "coaching"` and a
      `Lesson`.
- [x] Given the same duel with `gap = −5` and `denyRate = 40%`, nothing is
      emitted.
- [x] Given a duel where both halves qualify, `severity` is `major`; where
      only one does, `minor`.
- [x] Given a viewing player with role `pos5`, nothing is emitted regardless
      of the numbers.
- [x] Given no `match_replay_derived` row, `composeReport` produces exactly
      the report it produces today (byte-identical), spends 0 vendor calls
      and does not throw.
- [x] Given a creep stream but no positions for the viewer, the insight is
      `kind: "observation"` and carries no `Lesson`.
- [x] A kill whose `attackerUnit` is set is excluded from every count — it
      cannot be placed on the map, and the duel is lane-scoped.
- [x] Every emitted insight passes `validateReportLessonGate` and the
      groundedness gate in both `en` and `uk`.
- [x] `pnpm probe:lane-duel` reproduces the fire rate this spec states.
- [x] `pnpm report:candidates` is re-run and the coaching-rate delta is
      stated with both halves (overall and §1 mechanism).
- [x] The `lesson.action` carries a digit in BOTH locales. Not a style rule:
      SPEC-0003 rule 2 ships with an EMPTY trigger registry, so a
      prescription without a number is silently degraded to an observation —
      which is exactly what the first draft of this copy did, on every report
      it fired for, while the detector's own output looked correct.

## Fair-play check

**Green.** Post-match only. The input is a `.dem` replay of a FINISHED match,
downloaded from Valve's own replay service after the game ended, parsed
locally. No game memory is read, no process is injected, no input is
automated, no game file is modified. Nothing here can run during a live match
and nothing produces a live edge — a laning report about a game that is over
is exactly the product's stated purpose.

## Data & dependencies

- Tables: `match_replay_derived` (read), `matches` (read). No writes, no
  migrations, **0 vendor calls**.
- Reused without rewriting: `getDerived` (`postgresReplayStore`),
  `readDerivedCreepDeaths` / `readDerivedPlayback`, `laneOpponentOf` and
  `assignedLane`, `lastKnownAt`, `regionAt` / `isLaneRegion`,
  `LANING_END_SECONDS`, `refRenderer` / `insightWith`,
  `validateReportLessonGate`.
- New: `packages/core/src/analysis/laneCreepDuel.ts`, the detector in
  `detectors.ts`, en/uk strings, `loadReplayDerived` in `reportService.ts`,
  and the optional input on `AnalyzeInput`.

## Non-goals / future

- Melee and siege creeps, and the neutral camps the decoded `npcId` table
  would now support — a separate finding with a separate denominator.
- The killer-of-a-hero stream (BACKLOG, «the parser can name a hero's
  KILLER») — a different spec, and it needs a re-parse.
- Source precedence between vendor playback and our parse — deferred with
  its reason above; it becomes urgent only when a detector needs a stream
  both sources carry.
- Raising the parse coverage above 6.1% of corpus labels, which is what
  actually bounds this finding's reach.
