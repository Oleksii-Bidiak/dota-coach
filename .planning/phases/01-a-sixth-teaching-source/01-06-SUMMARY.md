---
phase: 01-a-sixth-teaching-source
plan: 06
subsystem: analysis
tags:
  [
    trade-outcome,
    kill-rule,
    laning-deaths,
    withdrawal,
    checkpoint-decision,
    focus-catalog,
    i18n,
    level-investment,
  ]

# Dependency graph
requires:
  - phase: 01-a-sixth-teaching-source (plan 01)
    provides: "The founder's Task-4 routing token — `coverage-kill` vs `write-the-bar` — which this plan's § Branch entry gate reads when `01-03-SUMMARY.md` does not exist. Here it exists, so the gate instead read `01-03-SUMMARY.md`'s own verdict token directly."
  - phase: 01-a-sixth-teaching-source (plan 03)
    provides: "The founder's verdict `kill` (bare token) and the measured bar result (coverage PASS, power FAIL, kill rule (v)) this plan's Task 1 killed row cites and links rather than restates."
provides:
  - 'docs/ANALYSIS-ROUTES.md — a `killed` row for `trade-outcome` with the full numbers, the transferable rule ("a power gate kills a DESIGN against a POPULATION, never an idea"), and an explicit "what is NOT killed" clause; the open-table row flipped `spec''d` → `killed`; the level-investment row named as the NEXT CANDIDATE with its cost (parser extension + `pnpm replay:reparse-local`) and precondition (talent-naming, D-17).'
  - 'packages/core/src/analysis/detectors.ts / i18n/detectors.ts — `laningDeaths` no longer titles a bare death count as a causal claim ("the lane played without you") and no longer emits an uncalibrated `laningDeaths <= 1` focus. The `attributedDeaths`-driven death-attribution coaching path is untouched.'
  - "A measured, zero-delta `pnpm report:candidates` re-run, stated with both halves (corpus/covered) against `01-BASELINE.md`, with the reason the delta is legitimately zero."
  - "The founder's Task-3 decision on swing two (level investment): Shape B — its own planning round, not run inside this phase — recorded together with his actual verbatim words, not a paraphrase presented as a quote."
affects:
  [
    01-a-sixth-teaching-source (any future plan scoping level investment),
    phase-1-closure (the post-phase ROADMAP re-read,
    BACKLOG head row 13),
  ]

# Actuals (#2632)
actuals:
  tokens: 42970
  tasks: 3
  commits: 6

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A render-ref catalog key (ADR-0011: persistence stores refs, display renders through the CURRENT catalog) must never be deleted once any persisted report may reference it, even after the emitting code stops using it — deleting it throws `renderRef: unknown detector catalog key` on every already-stored report that carries it. Caught here by `apps/api/src/services/accountExport.corpus.test.ts` against the REAL corpus, not a fixture. The correct move is: stop emitting, keep the key, comment it LEGACY / render-only."
    - "A withdrawn causal claim that lived only in title copy and an unconditional focus (never in `kind`/`lesson.source`) produces a legitimately ZERO coaching-rate/mechanism-rate delta — those metrics classify on `kind` and `lesson.source`, not on title wording or focus presence. Zero delta here is not evidence of an incomplete fix; it is evidence the fix touched the right, and only the right, layer."

key-files:
  created: []
  modified:
    - docs/ANALYSIS-ROUTES.md
    - docs/BACKLOG.md
    - packages/core/src/analysis/detectors.ts
    - packages/core/src/analysis/detectors.test.ts
    - packages/core/src/i18n/detectors.ts
    - packages/core/src/analysis/analyze.test.ts
    - apps/api/src/routes/progressRoutes.test.ts

key-decisions:
  - "§ Branch entry gate resolved mechanically to KILL-BAR: `01-03-SUMMARY.md` exists and `grep -Eo '^(ship|kill)$'` over it returns `kill` on a line of its own. Resolved and reported before any file was touched, per the plan's own instruction."
  - 'The kill is banked as a POWER death, explicitly NOT a coverage death (the SPEC-0067 §B.2 shape): coverage passed with room to spare (n1=257, n2=10,146 against a 100-per-bucket floor); what failed is the comparison''s resolving power at today''s bucket sizes (`MDE_lift ≈ 0.193` vs margin `0.10`). No joint figure, no best-single-ingredient figure and neither control (shuffled assignment, placebo window) was ever computed — the spec''s own checking order (ii)→(v)→(iii)→(i)→(iv) stopped the run at (v), two gates short of the bar. This absence is itself the honest content of the "control''s result" cell, not a gap in the row.'
  - '`laningDeaths`''s bare-count causal claim is withdrawn, not softened a third time. The 2026-08-18 retitle ("Ранні смерті: лінія грала без тебе") was itself still a causal claim a count alone cannot support — the founder''s second independent catch (2026-08-20) named the same blindness again. With `trade-outcome` (the join that would have separated a deliberate trade from a mistake) dead on its own bar, withdrawal is the only honest move — the `items.tp-discipline` precedent (D-08): a wrong claim withdrawn is worth more than a stat retained.'
  - 'The `laningDeaths <= 1` focus is dropped entirely rather than recalibrated to a bracket/history comparison. A recalibrated target (e.g. against the bracket average) would still tell a support "die less in the laning phase" without being able to tell a deliberate trade from a mistake — the SAME defect D-03 names, only with a better-derived number attached to it. Only removing the prescription, not re-deriving its threshold, answers the founder''s actual complaint. The player''s own history already offers an equivalent, correctly per-player-calibrated goal via the focus catalog (SPEC-0017, `focusOffersFor`) — a second, uncalibrated version here only contradicted it.'
  - "The `laningDeathsFocus` i18n catalog key is KEPT (not deleted) despite no longer being emitted. ADR-0011 renders a persisted report's `textRef` through the CURRENT catalog at display time; deleting the key throws on every already-stored report that carries it — caught by `accountExport.corpus.test.ts` against the real corpus before this was understood, not assumed. Marked LEGACY, render-only, with the reasoning in a comment at its declaration."
  - 'Two test-suite ripples from the withdrawal, fixed as Rule-1 deviations rather than left broken: `analyze.test.ts`''s own "worst gap" focus-selection fixture (which now surfaces `laning.last-hits`, a real bracket comparison, since `laning.deaths` no longer offers one) and `progressRoutes.test.ts`''s entire "focus follow-through" fixture (built around `laningDeaths`''s bare-count target as its exercising metric; rebuilt around `macro.deaths`, a bracket-relative comparison over the WHOLE match, unaffected by this plan).'
  - '`pnpm report:candidates` re-run (29s vs the `01-BASELINE.md` run''s 28s): ZERO delta on coaching-rate (corpus and covered), mechanism-rate (corpus and covered), the by-source breakdown, and §1. This is reported as the correct, expected result and NOT hidden or reconciled away: the withdrawn claim lived in the title and an un-calibrated focus, neither of which either metric reads — both classify strictly on `kind` and `lesson.source`, and the `attributedDeaths`-driven coaching path (the only thing that can set `kind: "coaching"` on this insight) was never touched.'
  - 'Task 3 (`checkpoint:decision`, `blocking-human`): the founder''s verbatim answer, in full, was «приймаю твою рекомендацію» ("I accept your recommendation") — he did NOT independently name a shape; he accepted the presented recommendation. Recorded as both the actual words AND the token they resolve to (`shape-b-own-round`), per the precedent 01-02''s SUMMARY set for a founder non-answer: the paraphrase is never presented as a quote. Reasons the recommendation rested on: (1) the first swing on this route already cost THREE plans (intersection probe → spec → bar) on data that was already banked; swing two has an entire Go parser-extension project standing in front of its own probe, and absorbing that into a "probe" step breaks the cheapness a probe-first wave depends on — the parser extension is planned as WORK, not swallowed as a step; (2) the stronger reason, and the founder''s own standing instruction (BACKLOG head row 13): when Phase 1 closes he has ordered a re-read of `.planning/ROADMAP.md` asking whether it still wants new SOURCES or new RULES, because 18 of 18 shipped `EPISODE_RULES` moved the floor via `verifiedBy: "datafeed"` inside an EXISTING source, never via a new `LessonSource` member. Shape A would spend the second and FINAL swing (D-07''s ceiling is hard at two) before that re-read, committing the last of the budget under a paradigm the founder is about to reopen; Shape B keeps it alive and named, to be spent once he has decided what he is actually building toward.'
  - "Swing count against the hard ceiling of two (D-07): 1 of 2 used (the mandatory first swing, `trade-outcome`, killed). Swing two (level investment) is authorised in shape but does NOT run inside this phase — it is scoped as its own future planning round."
  - "D-17 (talent-naming precondition) stays UNRESOLVED and is re-verified, not merely re-cited: `data/mechanics-snapshot.json` (patch 7.41e, `takenAt: 2026-07-30`) holds exactly 734 abilities and ZERO `special_bonus_*` entries — confirmed by direct `node` read of the file, not by grep alone. `docs/generated/replay-schema.json` carries exactly 12 distinct `CDOTA_Ability_Special_Bonus_*` entity classes for replay 8916184747 (patch 7.41e) — verified by direct grep, matching the number carried since Plan 01 (D-16) and 01-CONTEXT.md's D-14. All 12 are GENERIC bonus classes (`Armor_5`, `HP_175`, `HP_200`, `HP_300`, `HP_Regen_4`, `Attack_Damage_253`, `Attack_Speed_50`, `Magic_Resistance_15`, `Movement_Speed_15`, `Spell_Lifesteal_8`, `Attributes`, `Base`) — none hero-specific — which SHARPENS D-17 rather than softening it: swing two may measure the FACT that a talent choice happened, never what specific hero-facing option was chosen, until the naming precondition clears. This is a snapshot of ONE replay on one patch, not a claim about the game as a whole."
  - "D-18 (the founder's Juggernaut memory — attributes over the third ability because it paid better on the lane) is recorded as a claim-to-verify, routed to Phase 3's mechanics-verification ledger under ADR-0021 — never asserted as evidence for swing two, and never taken from recollection."

patterns-established: []

requirements-completed: [SOURCE-02, SOURCE-03]

coverage:
  - id: D1
    description: "docs/ANALYSIS-ROUTES.md gains a killed row for trade-outcome with the population size, coverage/power numbers, the explicit statement of what was never computed (joint figure, best-ingredient figure, both controls), and the transferable rule; the open-table row flips to killed and links it; maintenance rule 3 (never delete a killed row) honored."
    requirement: "SOURCE-03"
    verification:
      - kind: other
        ref: "pnpm docs:field-audit (exit 0, 123 docs / 395 claims, zero invented fields)"
        status: pass
      - kind: other
        ref: "git diff docs/ANALYSIS-ROUTES.md — killed-table row count 10 -> 11, zero deletions"
        status: pass
    human_judgment: false
  - id: D2
    description: "The level-investment row (experience/levels/skill build/talents/facets) is named the NEXT CANDIDATE with its cost (parser extension + pnpm replay:reparse-local, D-15) and its precondition (talent-naming, D-17) written in, so Task 3 and any future plan reads a written row instead of a memory."
    verification:
      - kind: other
        ref: 'docs/ANALYSIS-ROUTES.md, "On the replay, available but not banked" table, Experience/levels/skill build/talents/facets row'
        status: pass
    human_judgment: false
  - id: D3
    description: "laningDeaths withdraws its causal title and its bare-count focus (both en/uk); the attributedDeaths coaching path is untouched; TDD RED then GREEN."
    requirement: "SOURCE-02"
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/detectors.test.ts (pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts, 78/78 green at 945feda)"
        status: pass
      - kind: other
        ref: "git log: test(9298288) precedes feat(945feda) — RED confirmed by stashing detectors.ts/i18n changes and re-running the new tests against the OLD code before committing them"
        status: pass
    human_judgment: false
  - id: D4
    description: "The two test-suite ripples from the withdrawal (analyze.test.ts's focus-selection fixture; progressRoutes.test.ts's whole focus-follow-through fixture) are fixed, not left broken, and the workspace stays green."
    verification:
      - kind: unit
        ref: "pnpm --filter @dotacoach/core exec vitest run (937/937 green); pnpm --filter @dotacoach/api exec vitest run (704/704 green); pnpm test (workspace-wide, 6/6 tasks green)"
        status: pass
      - kind: other
        ref: "pnpm lint (12/12 tasks green, lint+typecheck)"
        status: pass
    human_judgment: false
  - id: D5
    description: "pnpm report:candidates re-run and the coaching-rate/mechanism-rate delta stated with both halves (corpus/covered), all four figures, against 01-BASELINE.md, including that the delta is exactly zero and why that is the correct result."
    verification:
      - kind: other
        ref: 'pnpm report:candidates (2026-08-21, 29s, 0 vendor calls) — see "The measured delta" section below for the full figure table'
        status: pass
    human_judgment: false
  - id: D6
    description: "docs/BACKLOG.md closes the laning.deaths trade-blindness (2nd hit) row to Done with the delta pair and commit hashes; head-table row 8's reference is updated."
    verification:
      - kind: other
        ref: "docs/BACKLOG.md Done section, 2026-08-21 entry; head table row 8"
        status: pass
    human_judgment: false
  - id: D7
    description: "Task 3 checkpoint:decision (gate blocking-human) — the founder's verdict on swing two's shape and timing, recorded verbatim alongside the token it resolves to, the talent-naming precondition and the Juggernaut claim routing."
    verification: []
    human_judgment: true
    rationale: "Gated blocking-human by design (this plan and .continue-here.md anti-pattern 4): a founder decision cannot be auto-approved or reconstructed from a paraphrase. His literal words are recorded above and in the narrative below; a human (or a later reader) is the only party who can confirm the transcription is faithful."

duration: "not precisely bounded — record_start_time was not run at this session's own start (a process gap, noted below); the plan's commits span 2026-08-21T14:09:00Z (first Task-2 commit, 9298288) to 2026-08-21T14:14:57Z (Task-1 commit, 05fefa9), preceded by an untimed read/exploration phase, followed by this SUMMARY at ~2026-08-21T14:35Z after the founder's Task-3 answer was relayed"
completed: 2026-08-21
status: complete
---

# Phase 1 Plan 06: The trade-outcome kill banked, laning.deaths's trade-blind claim withdrawn (not retitled a third time), and swing two scoped as its own round — Summary

**`trade-outcome` is recorded as a POWER death (coverage passed, `MDE_lift ≈ 0.193` vs margin `0.10`), not a coverage death; `laning.deaths` no longer titles a bare death count as a causal claim or attaches an uncalibrated `<= 1` focus — the coaching-rate and mechanism-rate delta is measured at exactly ZERO, correctly, because the withdrawn claim lived only in title copy and focus, never in the `kind`/`lesson.source` those metrics read; and the founder, after accepting the recommendation offered to him («приймаю твою рекомендацію»), scoped swing two (level investment) as its OWN planning round rather than spending the phase's last swing before his own ordered ROADMAP re-read.**

## Performance

- **Tasks:** 3/3 complete (Task 3 resolved across a checkpoint pause — the founder's answer was relayed by the coordinator after this plan halted and returned a `checkpoint:decision` report)
- **Commits:** 6 (`9298288` test, `945feda` feat, `84a890d` fix, `ec5048e` docs, `05fefa9` docs, plus this SUMMARY's own commit)
- **Files modified:** 7
- **Vendor calls:** 0 throughout

## The branch entry gate, resolved first

Per the plan's own instruction, resolved mechanically and reported before any file was touched:

1. `ls .planning/phases/01-a-sixth-teaching-source/01-03-SUMMARY.md` → exists.
2. `grep -Eo '^(ship|kill)$' 01-03-SUMMARY.md` → `kill`.

**Gate resolves to KILL-BAR.** All three tasks run in their bar-kill form; `docs/specs/0079-trade-outcome.md` and the verdict row Plan 03 banked in `docs/DATA-VERDICTS.md` both exist and are cited, never restated.

## Task 1 — the kill banked, the rule it leaves behind, the next candidate named

`docs/ANALYSIS-ROUTES.md` gains a `killed` row, **"Trade outcome — a death's price joined to its payoff"**, matching the "Phase linkage" row's three-column structure:

- **Population:** 702 core-join matches → 11,154 laning-phase (< 600 s) episodes → **10,403** carrying both a computable `price` and a computable `payoff` (referee population, `S_joint` does not fire: **10,146**).
- **Coverage (kill rule ii) — PASSED** with room to spare: fires on **257**, does not fire on **10,146**, both clearing the 100-per-bucket floor.
- **Power (kill rule v) — FAILED**: base rate `p = 4,756/10,403 (45.7%)`, `MDE_pp ≈ 8.8` percentage points, **`MDE_lift ≈ 0.193` against `MIN_LIFT_MARGIN = 0.10` — 1.93× over**.
- **What does NOT exist, stated as the point rather than a gap:** no joint figure, no best-single-ingredient figure, no sweep, no tercile/bracket arm, and **neither control** (shuffled assignment, placebo window) was ever computed — the spec's own checking order (ii)→(v)→(iii)→(i)→(iv) stopped the run at (v), two gates short of the bar itself.
- **Fire rate** ("wasted"): 257/10,403 (2.5%), well under the 50% ceiling of kill rule (iii), which was never reached.
- **The projection missed by 7.5×**, named loudly: the pre-run proxy (18.5% fire rate, `MDE_lift ≈ 0.063`, a projected PASS) measured a different quantity (`price.unfarmedGoldEstimate`, always-positive) than the spec's signed growth-rate shortfall.
- **The transferable rule:** a power gate kills a DESIGN against a POPULATION, never an idea. `MDE_lift` scales as `1/sqrt(n)`, so the licensed follow-up is arithmetically fixed (≈3.7× today's firing bucket, ≈2,600 pooled core-join matches against today's 702) — a lower margin is never one of the options.
- **What is NOT killed:** explicitly stated — this is not a coverage corpse (the SPEC-0067 §B.2 shape); the join's two ingredients genuinely co-exist on 10,403 episodes. What died is the comparison's resolving POWER, not the join's truth. Per `.claude/rules/analysis-quality.md` §Deductive lane (2026-08-21), a DEDUCTIVE retry (mechanics-refereed, not population-refereed) is a DIFFERENT instrument and is not foreclosed by this row.

The `open`-table `trade-outcome` row (Composite / join routes) flips `spec'd` → `killed`, linking the new row. `docs/DATA-VERDICTS.md`'s Corpses row (already banked by Plan 03) was read and confirmed correctly placed — **no edit was needed there**.

The level-investment row ("Experience / levels / skill build / talents / facets") is updated to name itself the **NAMED NEXT CANDIDATE**, with its cost (a parser extension plus `pnpm replay:reparse-local`, D-15 — `grep` over `services/replay-parser/**/*.go` for every field D-14 names returns zero hits) and its precondition (talent-naming, D-17 — see Task 3 below for the re-verified numbers) written in, rather than left for a future reader to reconstruct from memory.

**Maintenance rule 3 honored** (a `killed` row is never deleted): `git diff docs/ANALYSIS-ROUTES.md` touches only the level-investment row, the trade-outcome status cell, and one net-new row. Verified directly: 11 killed-table rows after the edit, was 10.

`docs/specs/0079-trade-outcome.md` stays **frozen** — `git diff --name-only -- docs/specs/` is empty for this plan's entire run.

## Task 2 — `laningDeaths`'s trade-blind causal claim withdrawn

### Why withdrawal, not a third retitle

The 2026-08-18 retitle ("Ранні смерті: лінія грала без тебе") was itself STILL a causal claim a bare death count cannot support. The founder's second, independent catch (2026-08-20 walkthrough, on his own report) named the same blindness a second time: a deliberate trade — position 4 dying on purpose to buy the position 3's farm and kills — was still being read as "the lane played without you." The route that would have separated a deliberate trade from a mistake, `trade-outcome`, died on its own pre-registered bar (Task 1, above) before this task ran. With no join available to referee "traded vs mistake," the honest move is withdrawal — the `items.tp-discipline` precedent (D-08): a wrong claim withdrawn is worth more than a stat retained.

### What changed

- **Titles (en+uk, major and minor):** now state only the count — "Multiple deaths in the laning phase" / "Кілька смертей на лінії" (major, 3+); "Two deaths in the laning phase" / "Дві смерті на лінії" (minor, exactly 2). No causal or consequence claim in either.
- **Focus:** the `laningDeaths <= 1` bare-count target is no longer emitted on ANY path. Considered and rejected: recalibrating the target against a bracket/history comparison instead of dropping it — rejected because the defect is not the CALIBRATION of the threshold, it is that "fewer laning deaths" is a prescription no available data can tell apart from "the right amount of laning deaths for a support who trades on purpose." A better-derived number attached to the same prescription does not answer the founder's complaint. The player's own history already offers this exact goal, correctly calibrated per-player, through the focus catalog (SPEC-0017, `focusOffersFor` in `packages/core/src/focuses/catalog.ts`) — a second, uncalibrated version inside the detector only contradicted it.
- **Untouched:** the `attributedDeaths`-driven death-attribution lesson (SPEC-0005 §1) — a real, different mechanism (WHO killed the player, and whether it repeats) that D-08 never asked to be touched.
- **`laningDeathsFocus` i18n key: KEPT, not deleted**, marked LEGACY/render-only. Discovered the hard way: deleting it broke `apps/api/src/services/accountExport.corpus.test.ts`, a test that renders REAL persisted reports from the corpus, with `renderRef: unknown detector catalog key "laningDeathsFocus"`. Per ADR-0011 ("persistence stores refs; display renders them through the CURRENT catalogs"), a persisted `textRef` pointing at a deleted key has no fallback and throws — restoring the key (with its original text, so already-stored reports keep rendering, per ADR-0011's own render-at-display-time contract) was the correct fix, not a workaround.

### TDD gate compliance

`test(01-06): add failing tests for withdrawn laningDeaths trade-blind claim` (`9298288`) precedes `feat(01-06): withdraw laningDeaths trade-blind causal claim` (`945feda`). RED was verified for real, not assumed: `detectors.ts` and `i18n/detectors.ts` were stashed before the test commit, the new tests were run against the untouched (old) implementation and failed for the expected reasons (bare focus still present, old causal titles still rendered), then committed; the stash was restored and the implementation made GREEN. No REFACTOR commit — the implementation needed no follow-up cleanup.

### Two ripples fixed (Rule 1 deviations — see below)

`analyze.test.ts`'s own "worst gap" focus-selection fixture asserted the withdrawn `laningDeaths` focus by literal value; `progressRoutes.test.ts`'s entire "focus follow-through" describe block was built around `laningDeaths`'s bare-count target as its exercising metric. Both fixed — see Deviations.

## The measured delta

`pnpm report:candidates`, 2026-08-21, **29 seconds** (`01-BASELINE.md`'s own run: 28 seconds, sha `d00ed43ea8a7cca1ca7de2d3ba88171a2cb84a05` — close agreement), 0 vendor calls.

| Metric                         | `01-BASELINE.md`  | This run          | Delta    |
| ------------------------------ | ----------------- | ----------------- | -------- |
| Coaching-rate, corpus-wide     | 428/1,633 (26.2%) | 428/1,633 (26.2%) | **zero** |
| Coaching-rate, tier-3-covered  | 139/195 (71.3%)   | 139/195 (71.3%)   | **zero** |
| Mechanism-rate, corpus-wide    | 258/1,633 (15.8%) | 258/1,633 (15.8%) | **zero** |
| Mechanism-rate, tier-3-covered | 128/195 (65.6%)   | 128/195 (65.6%)   | **zero** |

By-source (unchanged): `matchup-knowledge` 150, `explicit-rule` 82, `episode-rule` 78, `death-attribution` 15. §1 lesson: baseline 165 (10.1%) → now 165 (10.1%), **zero** delta.

**Why zero is the correct, not the disappointing, result.** The coaching-rate and mechanism-rate metrics classify strictly on `insight.kind` and `lesson.source`. This plan changed the TITLE (cosmetic wording) and removed the FOCUS (a next-game goal suggestion) — neither field either metric reads. `laningDeaths`'s `kind` is set entirely by whether `ctx.attributedDeaths` supplies a `deathAttributionLesson`, which this plan never touched. §1 (the insight-id-specific figure the rule file separately tracks) staying at exactly 165/10.1% is the strongest available confirmation that the coaching path fires on precisely the same reports as before — the fix landed in the layer it targeted (the causal claim's WORDING and its PRESCRIPTION) and nowhere else.

## Task 3 — swing two, resolved

Task 3 is `checkpoint:decision`, `gate="blocking-human"`. This plan halted, returned a structured checkpoint (four facts, two shapes, a recommendation with a number as its reason — see the plan's own action text), and was resumed after the founder's answer was relayed.

### The founder's verbatim answer, recorded honestly

His full reply, verbatim:

```
приймаю твою рекомендацію
```

("I accept your recommendation.") **He did NOT independently name a shape.** He was presented with Shape A and Shape B and a recommendation of Shape B, and he accepted the recommendation rather than typing the bare token. Per the precedent 01-02's SUMMARY set for a founder non-answer — his actual words are the record, and the token below is what those words RESOLVE to, never presented as if he typed it:

**Resolves to: `shape-b-own-round`.**

`grep -Eo '^(shape-a-now|shape-b-own-round)$'` over this file finds it on the line above, on its own, in case a future plan or gate greps this file the way `01-06`/`01-07` grepped `01-03-SUMMARY.md` for `ship`/`kill`. As of this writing, no downstream plan is known to grep this specific token — stated rather than a gate invented for it.

### The two reasons the recommendation rested on

1. **The parser extension is the larger half of swing two's own work**, re-verified rather than assumed: the first swing on this route (KILL-BAR) already cost THREE plans — an intersection probe (Plan 01), a pre-registered spec (Plan 02), and the bar implementation plus run (Plan 03) — on data that was ALREADY banked, no new extraction required. Swing two has an entire Go parser-extension project standing in front of its OWN probe (D-15). Absorbing that inside a "probe" step is how a probe stops being cheap, and the whole reason a probe-first wave is affordable is that it costs a probe. Shape B plans the parser extension as WORK, not a step swallowed inside one.
2. **The stronger reason, and the founder's own standing instruction** (`docs/BACKLOG.md` head row 13, planted 2026-08-21 before any Phase 1 number existed): when Phase 1 closes, he has ordered a re-read of `.planning/ROADMAP.md` asking whether it still wants new SOURCES or new RULES — because 18 of 18 shipped `EPISODE_RULES` moved the coaching floor via `verifiedBy: "datafeed"` INSIDE an existing source (`episode-rule`), and zero via a new `LessonSource` union member. Shape A would spend the phase's second and FINAL swing (D-07's ceiling is hard at two) BEFORE that re-read — committing the last of the swing budget under a paradigm the founder is about to reopen. Shape B keeps the swing alive and named, to be spent once he has actually decided what he is building toward.

### D-17 — the talent-naming precondition, RE-VERIFIED, still unresolved

Not re-cited from `01-CONTEXT.md` — checked directly, again, in this session:

- `data/mechanics-snapshot.json`: `patch: "7.41e"`, `takenAt: "2026-07-30"` (note: `01-CONTEXT.md`'s D-17 states "taken 2026-08-11" — a discrepancy between the decision text and the file's own metadata, found here and reported plainly rather than silently reconciled; the ability/talent counts below are unaffected by it). Direct `node` read: **734 abilities, 0 `special_bonus_*` entries.**
- `docs/generated/replay-schema.json`: **exactly 12** distinct `CDOTA_Ability_Special_Bonus_*` entity classes for replay 8916184747 (patch 7.41e) — `Armor_5`, `Attack_Damage_253`, `Attack_Speed_50`, `Attributes`, `Base`, `HP_175`, `HP_200`, `HP_300`, `HP_Regen_4`, `Magic_Resistance_15`, `Movement_Speed_15`, `Spell_Lifesteal_8`. Verified by direct `grep`, matching the count carried since Plan 01 (D-16) and `01-CONTEXT.md` D-14.
- **All 12 are GENERIC bonus classes, none hero-specific** — this SHARPENS D-17 rather than softening it: the replay can prove a talent CHOICE happened (which generic class fired), but nothing in the datafeed or the replay itself names which hero-specific option that generic bonus corresponds to. Hand-written class→name tables stay banned (SPEC-0035, ADR-0015). Swing two may measure the FACT of a talent choice; it may not print what was chosen, until this precondition clears.
- This is a snapshot of ONE replay on one patch (7.41e) — the counts are what THAT replay carried, not a claim about the game in general.

### D-18 — the Juggernaut claim, routed, not asserted

The founder's own memory ("плюсики замість 3-го скіла на джаггернауті" — attributes over the third ability because it paid better on the lane) is recorded as a **claim-to-verify**, routed to Phase 3's mechanics-verification ledger under `docs/adr/0021-mechanics-verification-industrialised.md`. It is never asserted as evidence for swing two's design, and never taken from recollection as a fact about the game.

### Swing count against the ceiling

D-07's hard ceiling is **two**. **1 of 2 used** — the mandatory first swing (`trade-outcome`), killed on its own bar. Swing two (level investment) is authorised in SHAPE (Shape B) by this plan, but does **not** run inside this phase; it is scoped as its own future planning round.

## Task Commits

1. **Task 2 (RED):** `9298288` — `test(01-06): add failing tests for withdrawn laningDeaths trade-blind claim`
2. **Task 2 (GREEN):** `945feda` — `feat(01-06): withdraw laningDeaths trade-blind causal claim (D-03/D-08)`
3. **Task 2 (ripple fix, Rule 1):** `84a890d` — `fix(01-06): rebase focus follow-through fixture off the withdrawn laningDeaths focus`
4. **Task 2 (docs):** `ec5048e` — `docs(01-06): close laning.deaths trade-blindness (2nd hit) in BACKLOG`
5. **Task 1:** `05fefa9` — `docs(01-06): bank the trade-outcome kill and name the next candidate`
6. **This SUMMARY + STATE/ROADMAP metadata:** committed immediately after this file (see below).

_Note: Task 1's commit landed after all of Task 2's commits, not before — see "Process deviation" below. Every task is still one atomic, individually-reviewable set of commits; only the ORDER on disk differs from the plan's task numbering._

## Files Created/Modified

- `docs/ANALYSIS-ROUTES.md` — killed row, open-table status flip, level-investment row named next candidate
- `docs/BACKLOG.md` — Done entry with the delta pair; head-table row 8 reference updated
- `packages/core/src/analysis/detectors.ts` — `laningDeaths` no longer emits a focus on the bare-count path
- `packages/core/src/analysis/detectors.test.ts` — RED tests, then passing against GREEN
- `packages/core/src/i18n/detectors.ts` — corrected en/uk titles; `laningDeathsFocus` kept, marked legacy
- `packages/core/src/analysis/analyze.test.ts` — "worst gap" focus fixture updated to the new (still legitimate) winner
- `apps/api/src/routes/progressRoutes.test.ts` — "focus follow-through" fixture rebuilt around `macro.deaths`

## Decisions Made

See `key-decisions` in the frontmatter above — nine decisions recorded there in full, including the founder's Task-3 verbatim answer and the two reasons behind the recommendation he accepted.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `analyze.test.ts`'s report-focus fixture asserted the withdrawn `laningDeaths` focus by literal value**

- **Found during:** Task 2, immediately after the GREEN implementation — `pnpm --filter @dotacoach/core exec vitest run` failed one test.
- **Issue:** The fixture's own comment explained that `laningDeaths` was deliberately the exercising insight for "the report's one machine-checkable focus, taken from the worst gap." With that focus withdrawn, the SAME fixture naturally surfaces `laning.last-hits` (a real bracket comparison) as the report's focus, and the old assertion pinned the wrong value.
- **Fix:** Updated the assertion to the new (still legitimate) winning focus, with a comment explaining WHY the winner changed.
- **Files modified:** `packages/core/src/analysis/analyze.test.ts`
- **Verification:** `pnpm --filter @dotacoach/core exec vitest run` — 937/937 green.
- **Committed in:** `945feda` (part of the GREEN commit — the fixture fix was necessary for the feature itself to be complete under `pnpm test`).

**2. [Rule 1 - Bug] `progressRoutes.test.ts`'s "focus follow-through" suite (SPEC-0006/SPEC-0005 §4/SPEC-0007) was entirely built on `laningDeaths`'s bare-count focus as its exercising metric**

- **Found during:** Task 2, full-workspace `pnpm test` run — 4 failures across `progressRoutes.test.ts`.
- **Issue:** The fixture's `FOCUS_MATCH_ID` deep payload had a pre-existing, unrelated bug — `deathTimes` (5 entries) never reconciled with `deaths` (9) — which happened to disqualify `macro.deaths` from firing at all, so the ONLY major-severity insight offering a focus was `laningDeaths`. With that focus gone, no insight in the fixture offered one, and every follow-through test failed. One test additionally relied on `laningDeaths`'s OWN dependency on deep-payload death timing to deep-fetch and cache "games since" as a side effect — a dependency `macro.deaths` (computable straight off the paged history row) legitimately does not have.
- **Fix:** `FOCUS_MATCH_ID`'s `deathTimes` is now fully reconciled with `deaths` (9 entries, keeping the same 3 laning-phase deaths so `laningDeaths` still fires major, unaffected — it just no longer offers a focus). `cs@10` is kept neutral so `laning.last-hits` does not contest the major tier, leaving `macro.deaths` (minor, target 7, comparator `<=`) the unambiguous winner. The one test that relied on the old deep-fetch side effect now pre-populates the cache itself, the way an earlier session's own reports would have.
- **Files modified:** `apps/api/src/routes/progressRoutes.test.ts`
- **Verification:** `pnpm --filter @dotacoach/api exec vitest run src/routes/progressRoutes.test.ts` — 21/21 green; full `pnpm --filter @dotacoach/api exec vitest run` — 704/704 green.
- **Committed in:** `84a890d`.

**3. [Rule 1 - Bug, discovered via a REAL corpus test] Deleting the `laningDeathsFocus` i18n catalog key broke rendering of already-persisted reports**

- **Found during:** Task 2, full-workspace `pnpm test` run — `apps/api/src/services/accountExport.corpus.test.ts` threw `renderRef: unknown detector catalog key "laningDeathsFocus"` while re-rendering real stored reports from the corpus.
- **Issue:** ADR-0011 renders a persisted report's `textRef` through the CURRENT catalog at display time. Deleting a key that any historical report may still reference has no fallback — it throws, not degrades.
- **Fix:** Restored the key (interface + both locale values, unchanged text), with a comment marking it LEGACY/render-only and explaining why it stays despite `laningDeaths` no longer emitting it.
- **Files modified:** `packages/core/src/i18n/detectors.ts`
- **Verification:** `pnpm --filter @dotacoach/api exec vitest run` — 704/704 green, including the corpus test.
- **Committed in:** `945feda`.

---

**Total deviations:** 3 auto-fixed (all Rule 1 — bugs my own change introduced or exposed, none pre-existing and unrelated to this task).
**Impact on plan:** All three were necessary for `pnpm test`/`pnpm lint` to stay green across the workspace, which this plan's own `<verification>` requires. No scope creep — nothing outside what withdrawing the focus made necessary was touched.

### Process deviation (not a Rule 1-3 auto-fix — noted per the coordinator's instruction)

**Task 1's commit (`05fefa9`) landed after all of Task 2's commits (`9298288`…`ec5048e`), not before**, despite Task 1 being numbered first in the plan. Each task is still exactly one atomic, individually-committed unit of work — the CONTENT of every commit is correct and self-contained — only the ORDER on disk differs from the plan's task numbering, because Task 2's exploration (reading the detector code, the focus-catalog mechanism, and the downstream test ripples) surfaced before Task 1's documentation work was drafted. Worth stating here rather than leaving for a later reader to notice by `git log` alone.

## Issues Encountered

**`record_start_time` was not run at this session's own start** — a process gap in this execution, not a defect in the deliverable. Duration in the frontmatter is bounded by commit timestamps rather than a captured session start; see the `duration` field for the honest accounting.

## Known Stubs

None. No hardcoded empty values, placeholder text, or unwired data sources were introduced by this plan — every change is to existing detector logic, i18n copy, and documentation.

## Threat Flags

None. This plan touches existing report text, i18n copy, and documentation only; no new network surface, auth path, file-access pattern, or schema change at a trust boundary.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- **The kill is banked, provable and reusable.** `docs/ANALYSIS-ROUTES.md`'s `killed` table and `docs/DATA-VERDICTS.md`'s Corpses table both carry the `trade-outcome` result with its numbers and its transferable rule; nobody re-walks this direction blind.
- **`laning.deaths` no longer over-claims.** The report tells a player the count and the killer facts it can actually support; the player's own history offers a correctly calibrated goal for the same metric through the focus catalog, not the detector's own bare constant.
- **Swing two (level investment) is scoped, not spent.** Shape B — its own planning round — with a written cost (parser extension + `pnpm replay:reparse-local`), a written precondition (talent-naming, D-17, re-verified this session), and the Juggernaut claim routed to Phase 3's ledger rather than asserted.
- **What Phase 1 hands to its own closing step:** BACKLOG head row 13's re-read of `.planning/ROADMAP.md` (sources vs rules) is now the gating question for whether and how swing two ever gets planned — this plan deliberately did not answer it, per the founder's own instruction to ask it AFTER the phase closes, not before.
- **Blockers/concerns for the phase closure step:** none new from this plan. The pre-existing `.planning/STATE.md` edits (from Plans 01–03, never separately committed) are picked up and committed together with this plan's own STATE/ROADMAP update, immediately following this SUMMARY's commit.

---

_Phase: 01-a-sixth-teaching-source_
_Completed: 2026-08-21_
