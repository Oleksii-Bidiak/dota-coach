# Phase 7: Повний запис матчу (Віха «База», 2026-09-03) - Context

**Gathered:** 2026-09-03
**Status:** Ready for planning

> **Decision-id collision warning.** This file's `D-NN` ids are Phase 7's own.
> Phase 1.5's decisions are cited as **`1.5 D-NN`** throughout (its `D-20` is
> "six match views"; this file's `D-20` is "finder columns on Табло"). Never
> resolve a bare `D-NN` against `01.5-CONTEXT.md`.

<domain>
## Phase Boundary

**Phase 7 makes the match page a complete RECORD of what happened, for all ten
players — and says nothing about what should have been done.**

The roadmap's own wording: _"All ten players at **Dota Plus parity**: damage,
mitigation, healing and control-duration tables, the itemisation timeline, and
per-minute economy."_ So yes — this IS the post-match Dota Plus equivalent, by
the phase's own text, not as a side effect.

**Why a record phase is not a stats product.** Phase 7 is deliberately not the
product. Its value is that every later judgement claim becomes checkable by the
reader against a table on the same page — the goal's own clause, _"so that no
later judgement claim is the first place a number appears."_ The roadmap
already encodes this: Phase 1.6 (the dialogue) was moved to run **after Phase
9**, because over Phase 7's parity tables ALONE it would be "a chat interface
on top of restated statistics".

**Two halves, with different provenance.**

1. **Tasks 1-3 — the three finders** (mitigation, healing, control durations),
   relocated verbatim from dissolved Phase 1.9. **Already decided** by
   `1.5 D-06`…`1.5 D-18`. Re-discussing them is how a split leaks scope, and
   this discussion deliberately did not.
2. **The parity half** — the scoreboard, counters, per-minute economy and
   itemisation timeline. Nothing covered this before; it is what this
   discussion decided.

**Out of this phase:** draft and meta (Phase 8); state reconstruction and the
economy planner (Phase 9); episode feasibility (Phase 10); space and role
(Phase 11); pairs and teams (Phase 12). Any verdict about whether a purchase or
a build was correct is a counterfactual and belongs to «Судження», not here.

</domain>

<decisions>
## Implementation Decisions

### Scope of the record

- **D-01: Measure first, then cut.** The phase's first task measures the
  per-field fill rate of `matchMetadataPlayers` on the founder's own matches;
  scope is cut against that measurement, not against a guess. Reason: the
  richest parity source is banked but **unmeasured** —
  `docs/generated/field-coverage-ledger.json` covers combatlog and entities and
  contains none of `graphNetWorth`, `graphHeroDamage`, `levelUpTimes`,
  `abilityUpgrades`, `inventorySnapshot`, `stunDuration` (checked 2026-09-03).
  Postgres was not running at discussion time (5433 refused), so no live read
  was possible.

- **D-02: The measurement answers two different questions.** A fill-rate
  threshold decides whether to **BUILD** a column at all. Presence on **this**
  match decides whether to **SHOW** a value. This keeps
  `.claude/rules/analysis-quality.md` § "Coverage is per match" intact while
  still preventing permanently-dead columns.

- **D-03: "І більше" is exactly Tasks 1-3.** The goal's "and more" is satisfied
  by mitigation, healing and control durations, which are already in the phase.
  **Zero new scope** beyond parity plus the three relocated finders.

- **D-05: Dota Plus parity is a FLOOR, not a target.** D-01's measurement may
  only cut what sits **above** parity. What the Dota client's own post-match
  screen shows renders regardless. — **Reversibility:** costly — this is the
  guard the founder asked for after naming the risk that Phase 1.9's goals
  «могли б згубитись»; removing it re-opens that risk silently.

### Criterion 6 — the founder's own acceptance test

- **D-04: One probe claim, not a checklist.** Criterion 6 is discharged by the
  founder naming claims about match `8978267656` and checking whether the
  record contains everything needed to test them. He named **four**, verbatim:

  > «мені не вдалось задомінувати ранню гру на лінії і по грі вцілому. багато
  > помирав, не зміг вифармитись. незнав, чи доречно було купувати радік у тій
  > грі. і взагалі який білд грати»

  The record's resulting obligations, agreed in discussion:

  | claim                            | the record must hold                                                                                                    | source                                                            |
  | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
  | did not dominate the lane        | lane and opponents, LH/DN over minutes 0-10, gold and XP at 10, damage exchanged, when the lane broke                   | `laneCreepDuel.ts`, `graphHeroDamage`, `creepDeaths`, `positions` |
  | nor the game overall             | net-worth curve against the other cores, `netWorthRank` over time                                                       | `graphNetWorth`, `netWorthRank`                                   |
  | died a lot                       | every death with time, killer, place and **gold cost**; buybacks                                                        | `heroDeaths`, `goldLostSteps`, `buybacks`                         |
  | could not farm                   | GPM/XPM per minute, LH/DN over time, stacks, **Devour as ability casts**, `farmScore`                                   | `resourceSamples`, `abilityCasts`, `campsStacked`, `farmScore`    |
  | was Radiance right / which build | purchase timeline with seconds, gold at each purchase, `inventorySnapshot`, **skill build**, enemy items at that moment | `itemPurchases`, `itemStates`, `abilityUpgrades`, `levelUpTimes`  |

  **The fifth is a counterfactual and Phase 7 does not answer it.** Phase 7's
  obligation is only that every number Phase 9+ would answer it with is already
  on the page.

### Where the record lives

- **D-07: One new view, «Табло», first in the row.** The whole parity record
  lives there. Total seven views — the six of `1.5 D-20` plus this one.
  Rejected: folding the purchase timeline into «Хронологія» (risks the one
  thing the founder has praised) and sections inside «Звіт» (buries the
  record). — **Reversibility:** costly — `apps/web/src/routing.ts` carries a
  view pin and `1.5 D-20` already supersedes it once; a second re-cut moves
  addresses again.

- **D-08: Two team blocks, one row per player, metrics as columns.** Reuses
  `packages/ui/src/DataTable.tsx` (a real `<table>` with `<caption>`,
  `scope="col"` headers and an `empty` string). Note `1.5`'s pattern-map debt:
  adopting `DataTable` requires removing `"DataTable"` from `UNUSED` in
  `packages/ui/src/unusedComponents.test.ts` **and** clearing the «no screen
  uses this yet» mark, in the same commit — that test fails both ways round.

- **D-09: The itemisation timeline shares ONE time axis, one row per player.**
  Chosen because it is the only shape where "what did the enemies have at that
  second" is readable — which is what makes the Radiance claim checkable later.

- **D-19: Column order follows the Dota client's own post-match screen.**
  Level, K/D/A, net worth, GPM/XPM, LH/DN, damage, then the rest. Reason: the
  founder's check IS a comparison against the client, so a familiar order makes
  it instant. Rejected: ordering by his current four claims — next match his
  claims differ and the layout would be stale.

- **D-20: The three finders each get ONE summary column on «Табло»**, linking
  into their own detail view. The control-duration column carries its visible
  verdict label per success criterion 5; the structural fence of `1.5 D-07`
  still forbids the value reaching a `CoachInsight` or a Phase 1.6 answer
  payload.

### Per-minute economy

- **D-10: The client's own series is the record.** `graphNetWorth` /
  `graphHeroDamage` from `matchMetadataPlayers` — a banked row with zero
  computation, which satisfies success criterion 3 outright. `resourceSamples`
  is the **fallback** when the client series is absent, never a second
  competing number on the same chart.

- **D-11: The curves are net worth and XP.** LH/DN and GPM are «Табло»
  columns, not curves.

- **D-12: Ten lines, the founder's highlighted, the other nine muted.** Nobody
  is hidden. «Не лише про себе» is a scope requirement
  (`.claude/rules/analysis-quality.md`), not decoration — dropping seven
  players to make a chart pretty is the wrong trade.

- **D-13: The curve carries BOTH death and purchase markers**, and lives as its
  **own tab inside «Табло»** rather than inline in the scoreboard. Founder's
  own words: «Крива стає повною історією економіки в одному місці… можна
  зробити окремою вкладкою в таблиці.» The tab is what answers the noise
  objection.

### Unread values and coverage

- **D-14: On a match page the coverage pair's denominator is TEN PLAYERS**, not
  the corpus. `computeCoveragePair` in
  `packages/core/src/analysis/coveragePair.ts` counts a stream across matches —
  a sibling shape keyed on the ten players of one match is needed. It stays a
  **pair with its denominator, never a ratio and never a percentage**; that
  module's own contract says there is no division in it and never will be.

- **D-15: `—` means not read; `0` means a real zero.** Two different marks for
  two different things. An absent value is never rendered as zero (success
  criterion 4).

- **D-16: The self-describing caption is DEFERRED.** Founder's ruling,
  verbatim: «якщо щось не прочитано - значить того або немає, або щось у
  парсері зламано. поки відкласти підпис.» The dash stays; no wording is
  designed this phase. Recorded consequence: the page does **not** distinguish
  "Valve never recorded it" from "our parser is broken" — that diagnosis
  belongs in `docs/generated/`, not in the UI.

### Background and comparison

- **D-17: The record carries NO background. Bare numbers only.** Comparison
  arrives with «Судження» (Phases 9-12), where it carries a consequence.
  **A collision was surfaced and resolved here:** `matchMetadataPlayers` banks
  `avgGpmX16`, `avgXpmX16`, `bestGpmX16`, `avgStatsCalibrated` — the player's
  own historical averages, which Dota Plus does show, so D-05's parity floor
  would appear to pull them in. They are **NOT shown**: the founder's own
  ruling of 2026-09-03, recorded in `.claude/rules/analysis-quality.md`, is
  that "the background for a lesson is the same hero in the same bracket, not
  his own game history". His rule wins over parity here, and the rules file
  needs no edit. — **Reversibility:** costly — reversing it re-opens a founder
  ruling and edits a rules file that other phases cite.

### Valve's own scores

- **D-18: `farmScore` / `fightScore` / `pushScore` / `supportScore` render, in
  their OWN block, explicitly labelled as Valve's opinion** with an
  undocumented formula — not as our judgement. They are banked rows, so
  criterion 3 passes; D-05's parity floor means hiding them would breach
  parity. The founder asked to see them separately because he wants to know
  what the metric even is: «наразі просто цікаво, що це вхагалі за метрика
  така. можливо для демо просто окремо це показувати».

### Claude's Discretion

- Task and wave decomposition, file layout, test placement.
- The exact view label and route slug for «Табло» (the SET is fixed by D-07,
  not the spelling) — and whether it renames the existing three-view pin
  comment in `apps/web/src/routing.ts` or extends `1.5 D-20`'s rename.
- Which metrics beyond the client's own screen fill the "rest" of D-19's order,
  and the grouping of support counters.
- The concrete threshold in D-02 and how it is stated in the plan (it is a
  calibrated threshold under `.claude/rules/analysis-quality.md` and must carry
  the fire rate it produces).
- Whether the ten-player coverage pair of D-14 extends `coveragePair.ts` or
  lands beside it.
- **Phone shape of «Табло»** — the one gray area the founder chose not to
  discuss. `1.5 D-25`'s floor stands unchanged: every wide table scrolls inside
  its own `overflow-x: auto` container, the view row wraps or scrolls, the page
  body never scrolls sideways, and a test says so. Adding a seventh view must
  not make REPORT-05's accepted gap visibly worse.

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The decisions this phase inherits and must not re-litigate

- `.planning/phases/01.5-podrobitsi-and-efekti-inserted-2026-08-25/01.5-CONTEXT.md` — `1.5 D-06`…`1.5 D-25`. Tasks 1-3 are fully decided there: `D-06`/`D-07` (durations render behind a STRUCTURAL unverified flag — a field in the type, not a comment), `D-15`/`D-16` (mitigation and healing, probe-first), `D-19` (finders live in `packages/core/src/analysis/`), `D-20` (six match views), `D-21` (coverage computation in core, two renderers), `D-22` (`disableKind()` rewritten onto the datafeed — moves SPEC-0049's and SPEC-0057's published numbers, rated costly), `D-23` (vertical tracer first), `D-25` (mobile floor).
- `.planning/phases/01.9-efekti-mitigatsiya-and-khil-inserted-2026-09-01/01.9-CONTEXT.md` — the pointer file, and its 2026-09-03 stamp discharging both premises of its former blocker. It is also the file that scoped THIS discussion to the parity half.
- `.planning/phases/01.5-podrobitsi-and-efekti-inserted-2026-08-25/01.5-PATTERNS.md` — the pattern map. **Two of its four "No Analog Found" rows are wrong as written**: `packages/ui/src/DataTable.tsx` exists, and `apps/web/src/surfaces/MetricsTableSection.tsx:135` already carries the `overflow-x-auto` wrapper.

### Phase definition and milestone shape

- `.planning/ROADMAP.md` § Phase 7 — the six success criteria.
- `.planning/ROADMAP.md` § Віха «База» and § Віха «Судження» — why parity ships first, and which phase answers which counterfactual.
- `.planning/ROADMAP.md` § Phase 9 — the economy planner, so this phase does not build a verdict it is not asked for.

### Rules that constrain the result

- `.claude/rules/analysis-quality.md` — "Coverage is per match, never a global prohibition" (D-02); "Relative beats absolute" and the three categories of hardcoded number (D-02's threshold); the 2026-09-03 ruling that the founder's own match history is not the background (D-17); «не лише про себе» (D-12).
- `.claude/rules/frontend.md` — surfaces vs views and `#/match/<id>/<view>` addressing (D-07); one charting library, recharts (D-12); tokens are the meaning; accessible-query tests only.
- `.claude/rules/core-portability.md` — why every finder and every computation lands in `packages/core`.
- `.claude/rules/documentation.md` — a blocking sentence carries a Verify command.
- `.claude/rules/fair-play.md` — read for context only. `1.7 D-21` carries forward: no per-route fair-play screening and no plan budget spent on it. Nothing here is live; the input is a finished replay.

### The code this phase reads and extends

- `apps/api/src/corpus/streamManifest.ts` — `DERIVED_STREAMS`. `matchMetadataPlayers` is commented there as "The Dota client's own post-match scoreboard".
- `apps/api/src/corpus/readDerivedPlayback.ts` — the zod doors, including `matchMetadataPlayersSchema` (`graphHeroDamage`, `graphNetWorth` at lines ~857-858), `itemPurchasesSchema` (`timeSeconds`, `clockSeconds`, `item`, `buyerHeroId`), `playerStatsSchema` (`lastHits`, `networth`, `obsWardsPlaced`, `slowDuration`, `stunDuration`).
- `services/replay-parser/internal/parse/metadatafile.go` — `MatchMetadataPlayer`, the full field roster the parity half draws from.
- `packages/core/src/analysis/coveragePair.ts` — the pair contract and its "there is no division here, and there never will be" clause (D-14).
- `packages/core/src/analysis/laneCreepDuel.ts` — already computes the lane duel with frozen thresholds (the lane-domination claim).
- `packages/core/src/analysis/damageSummary.ts` — the precedent `1.5 D-19` copies.
- `packages/ui/src/DataTable.tsx` and `packages/ui/src/unusedComponents.test.ts` — D-08's asset and the two-way test it trips.
- `apps/web/src/match/MatchPage.tsx` and `apps/web/src/routing.ts` — the current three views and the pin D-07 changes.

### Skills to use

- `.claude/skills/replay-analysis` — how to interrogate the corpus without repeating paid-for mistakes (D-01's measurement).
- `.claude/skills/analysis-design` — how to design the computation.

### Not a source

- `docs/archive/` — HISTORICAL, non-citable. It may never be used to justify or refuse work.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- **`matchMetadataPlayers`** is the parity half's spine and is ALREADY BANKED:
  per-player `farmScore` / `fightScore` / `pushScore` / `supportScore`, the
  counters family (`campsStacked`, `observerWardsPlaced`, `sentryWardsPlaced`,
  `wardsDewarded`, `couriersKilled`, `supportGoldSpent`, `rampages`,
  `tripleKills`, `aegisSnatched`, `rapiersPurchased`), `graphNetWorth`,
  `graphHeroDamage`, `levelUpTimes`, `abilityUpgrades`, `inventorySnapshot`,
  `items`, `kills`, `netWorthRank`, and `stunDuration`. The parity half is
  largely a RENDER of banked data, not new parsing.
- **`packages/ui/src/DataTable.tsx`** — D-08's table, already built with
  `<caption>`, `scope="col"` and an `empty` string.
- **`packages/core/src/analysis/coveragePair.ts`** — criterion 4's shape,
  already a pure typed pair with no division.
- **`packages/core/src/analysis/laneCreepDuel.ts`** — the lane-domination claim
  already has a finder.
- **`apps/web/src/surfaces/MetricsTableSection.tsx:135`** — the
  `overflow-x-auto` wrapper `1.5 D-25` needs, already present.

### Established Patterns

- **The renderer computes nothing** (success criterion 3). Every number is a
  banked row, or a named pure function in `packages/core` over banked rows plus
  the datafeed with its patch stamp.
- **ADR-0011** — store structured findings, render every string at display
  time. `1.5 D-21` already splits the coverage pair this way: one source of
  numbers, an English CLI sentence and a Ukrainian web string.
- **Views are lenses on one match**, addressed `#/match/<id>/<view>`; top-level
  navigation names SURFACES only.
- **Absence is `undefined`, never `[]` or `0`** — `postgresReplayStore` already
  round-trips an absent `matchMetadataPlayers` as undefined, and a legacy NULL
  row must keep reading.

### Integration Points

- A new «Табло» view registered in `apps/web/src/match/MatchPage.tsx` and
  `apps/web/src/routing.ts`, alongside the rename `1.5 D-20` already schedules.
- An `apps/api` endpoint shaping the ten-player record; logic in
  `packages/core`, handler thin (`.claude/rules/api.md`).
- The ten-player coverage pair beside `coveragePair.ts`.

</code_context>

<specifics>
## Specific Ideas

- **The founder's four claims about match `8978267656`, verbatim** — these ARE
  criterion 6's content, quoted in D-04 above. The match is his Doom pos3 game.
- **The economy curve as its own tab inside «Табло»** — his own resolution of
  the marker-noise objection (D-13).
- **Valve's four scores shown separately so he can see what the metric even
  is** (D-18). The formula is not published; only an empirical probe against
  the corpus could characterise it, and that is deferred below.
- **The coverage caption stays unwritten for now** (D-16) — his reasoning is
  that an unread value means either the data is absent or the parser is broken,
  and one caption cannot honestly say both.

</specifics>

<deferred>
## Deferred Ideas

- **Itemisation judgement has NO phase in the roadmap.** Found during this
  discussion and confirmed against `.planning/ROADMAP.md`: Phase 9 is economy,
  10 is episode feasibility, 11 is space and role, 12 is pairs and teams.
  Nothing turns the purchase timeline into a verdict, so the founder's own
  «чи доречно було купувати радік… і взагалі який білд грати» is unanswerable
  by the committed roadmap. Phase 1.3 had already recorded "meta heroes and
  item builds" among what it does not decide. **Founder's ruling: record it as
  a roadmap gap, decide a new «Судження» phase separately — not in this
  discussion.** Phase 7 must still leave every input on the page (D-04).
- **A probe characterising Valve's four scores.** What do `farmScore`,
  `fightScore`, `pushScore` and `supportScore` correlate with? The formula is
  undocumented; only a corpus probe can answer it. Not this phase.
- **Phone-specific shape for «Табло».** Offered twice, not taken. `1.5 D-25`'s
  floor stands; REPORT-05 remains the accepted gap.

### Reviewed Todos (not folded)

- `root-docs-triage.md` — matched Phase 7 at score 0.6 on generic keywords
  ("2026", "later", "everything"). **Not folded**, by founder decision: it is
  documentation housekeeping under ADR-0024, not the match record.

</deferred>

---

_Phase: 7 — Повний запис матчу (Віха «База», 2026-09-03)_
_Context gathered: 2026-09-03_
