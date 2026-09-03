> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0005 — Teaching sources v1 (death attribution · matchup cards · higher-bracket comparison)

- **Status:** implemented — §1 + §3 (2026-07-13), §2 + §4 (2026-07-27)
  _[phased 2026-07-12 per ADR-0008: §1 death attribution + §3 higher-bracket
  comparison are pre-beta (on the closed-beta critical path, BACKLOG P0);
  §2 matchup cards and §4 cross-match patterns land after closed beta
  starts (P1)]_
  _[implemented as: `packages/core/src/analysis/lessons/` (pure, fixture-
  tested) + plumbing in `dota-client` (deathEvents.attacker), `reportService`
  (pair-up benchmark fetch, cache-first, sequential), `eval/freeze.ts` +
  `eval/run.ts` (frozen `benchmark-higher.json` per case). Matches cached
  before 2026-07-13 lack `attacker` (ADR-0006: immutable, never re-fetched)
  — attribution degrades to silence on them, honestly. Lesson text is
  bilingual since SPEC-0007 (en/uk formatter catalogs; report locale decides,
  hero/bracket names stay English). A static id→name map
  (`domain/heroNames.ts`) ships alongside so lessons say "Ember Spirit",
  not "hero 106".]_
- **Owner:** founder
- **Related:** SPEC-0003 (the `Lesson` shape these sources fill), SPEC-0004
  (corpus used for threshold tuning), ADR-0005 (+ addendum: bracket pairs),
  `.claude/rules/analysis-quality.md` (insight ladder, statistical hygiene),
  `docs/SKILL-CATALOG.md`, BACKLOG P0 «teaching sources §1+§3» / P1 «§2+§4»

## Problem / why

After SPEC-0003 the reports go quiet: detectors that can't explain "why"
emit facts without advice. This spec re-adds advice **with substance** —
three pre-replay-parser sources that turn a bare fact into
fact → why → lesson, each grounded and conservative. Founder's canonical
target: "3 смерті до 10:00" must become "усі три — від мідера, що приходив
після зникнення з мінімапи; проти роумінг-героя перший обс у ріку до 2:00 —
або грай від тавера, коли його немає на карті".

## Scope

- **In:** three lesson sources as pure functions in
  `packages/core/src/analysis/lessons/` + their data plumbing; a cross-match
  death-pattern extension (founder's ask 2026-07-05); wiring into the
  existing detectors (deaths, laning survival, ward rate first).
- **Out:** replay-tier lessons (positions), scenario-quiz UI (curriculum
  item), auto-generated matchup content (cards are human-curated), any new
  public endpoint (sources enrich the existing report flow).

## Behaviour (the contract)

### §1 Death attribution (`LessonSource: "death-attribution"`)

- **Data (⚠ verify-first, in this order):**
  1. Probe STRATZ match payload for per-death events with killer identity
     via the `stratz-schema-explorer` subagent (≤5 live calls; record
     findings in `query-patterns.md`). Candidate: `players.deathEvents` /
     `players.stats.deathEvents` — field names MUST NOT be assumed.
     _[verified 2026-07-13 (3 live calls): STRATZ HAS killer identity —
     `match.players.stats.deathEvents.attacker` is the killer's heroId
     directly, with `assist: [Short]` and `positionX/positionY`; all 9/9
     populated on the frozen WK case. `attacker` is nullable in schema
     (neutral/tower deaths) — `AttributedDeath.killerHeroId?` stays
     optional. No native rotation flag on the death side; the killer-side
     `killEvents.isGank` exists but the approved lane-based rotation rule
     below does not depend on it. Full field list in
     `query-patterns.md` (2026-07-13 section).]_
  2. If STRATZ lacks killer identity → OpenDota parsed match: the victim's
     deaths are reconstructed from **opponents'** `kills_log`
     (probe-verified field family, 2026-06-18) — this couples §1 to the
     OpenDota flow (P2) and must be said out loud in the report's
     data-coverage note until then. _[not needed per the 2026-07-13
     probe — STRATZ path confirmed.]_
- **Core type:**

```ts
export interface AttributedDeath {
  timeSeconds: number;
  killerHeroId?: number; // absent ⇒ this death contributes nothing
  /** true only under the conservative rotation rule below */
  fromRotation?: boolean;
  /** the killer's position when the draft resolved it — added for §4 */
  killerRole?: Role;
}
```

- **Rotation rule (falsifiable, conservative):** `fromRotation = true` only
  when ALL hold: death ≤ 15:00; killer's assigned lane (from match data)
  differs from the victim's lane; killer is a core or roaming support (pos
  2/3/4 — pos 4 only when the data marks them roaming). Anything ambiguous
  ⇒ flag stays unset. Missing killer data ⇒ the source is silent (the
  deaths detector stays an observation).
  _[implemented as: physical lanes are derived from position+side (pos2→mid;
  pos1/pos5→radiant?bottom:top; pos3/pos4→radiant?top:bottom) — STRATZ has
  no per-player lane field in our payload. pos4 is EXCLUDED entirely: the
  data carries no roaming marker, and a pos4 sharing the offlane is the
  ambiguous case the rule says to leave unset. Cutoff 15:00 = 900s
  (`ROTATION_CUTOFF_SECONDS`).]_
- **Lesson synthesis:** why = "N of M deaths came from <hero> arriving
  from <lane> at <t1, t2, …>"; action comes from the matchup card (§2) when
  one matches, else from an `explicit-rule` (e.g. the vision-vs-roamer
  rule), else the insight stays an observation with the attribution facts
  in evidence. Attribution alone never invents an action.
  _[implemented as: the lesson fires only on ≥2 laning-stage rotation
  deaths from the SAME hero (founder decision 2026-07-13 — one death is an
  accident, a repeat from one hero is a pattern). §2 cards don't exist yet,
  so the action is always the vision-vs-roamer `explicit-rule`
  (`VISION_VS_ROAMER_ACTION`: first observer on the river flank before
  2:00 / play under tower while the roamer is missing). Below the
  threshold, killer facts still reach the report via
  `laningKillersSummary` appended to the observation's evidence.]_

### §2 Matchup knowledge cards (`LessonSource: "matchup-knowledge"`)

- **Content, not code:** committed data in
  `packages/core/src/analysis/lessons/matchup-cards/` (TS objects → typed,
  reviewed in PRs). No vendor calls, no runtime fetching.

```ts
export interface MatchupCard {
  enemyHeroId: number;
  /** When the card applies, e.g. "deaths-in-lane", "deaths-from-rotation", "low-hp-in-wave". */
  contextTag: ContextTag;
  appliesToRoles?: Role[]; // absent = any
  why: string; // the mechanism, e.g. "ульт Зевса добиває по всій карті"
  action: string; // concrete: number/time/trigger (SPEC-0003 rule 2)
  /** Provenance: why this is true + patch it was checked against. */
  sourceNote: string;
}
```

_[implemented as: `why`/`action` are `Record<Locale, string>`, not plain
strings — the spec predates SPEC-0007 and cards are user-facing text, so
every card ships en+uk (hero/item/ability names stay English in both).
`sourceNote` stays a single English string: it is reviewer-facing provenance
and never reaches a user. `ContextTag` shipped with exactly the two tags the
detectors can actually produce — `"deaths-from-rotation"` and
`"deaths-in-lane"`; `"low-hp-in-wave"` has no finding to attach to yet and
inventing it would be dead code.]_

- **Attachment rule:** a card attaches to a finding only when (a) the enemy
  hero is actually in THIS match's opposing draft, (b) the finding's
  context matches `contextTag` (e.g. ≥2 of the player's deaths attribute to
  that hero for `deaths-in-lane`), (c) role filter passes. One card max per
  insight — the most specific wins (hero+context beats generic).
  _[implemented as: `findMatchupCard(enemyHeroId, contextTags, ctx, cards)`
  in `lessons/matchupCards.ts`. "Most specific" resolves on two axes: the
  caller passes context tags narrowest-first (`deaths-from-rotation` before
  `deaths-in-lane`, since a rotation IS a lane death), and within one tag a
  role-scoped card beats an any-role one. An unresolved player role rejects
  every role-scoped card — the same conservatism as the §1 rotation rule.]_
- **How a card changes the lesson:** the §1 attribution facts stay the
  `why`'s first sentence, the card appends its mechanism, and the card's
  `action` replaces the generic explicit-rule one; `source` becomes
  `matchup-knowledge`.
  _[added 2026-07-27 — the spec said "action comes from the matchup card
  when one matches" without saying what happens to `why`/`source`. Also:
  §1 now recognizes a SECOND pattern — ≥2 laning deaths from the same hero
  with NO rotation flag. That pattern has facts but no mechanism, so it
  teaches ONLY through a card and otherwise stays an observation. Evidence
  for adding it: across the founder's 1045-match corpus the rotation
  pattern fires in 2.6% of games while the plain repeated-killer pattern
  fires in 30.1% — without it, §2 cards would almost never attach.]_
- **Seed content:** top-30 most-picked heroes at Crusader–Legend (pick
  rates from cached benchmarks/corpus, not vendor calls), 1–3 cards each,
  written by founder+agent, each with `sourceNote`. Cards are patch-checked
  content — the patch-awareness backlog item will later add invalidation.
  _[implemented as: heroes ranked by TRIGGER frequency (how often the hero
  actually killed the player ≥2× in lane), not by pick rate. Measured over
  the founder's corpus: a top-30 by trigger frequency covers 59.8% of real
  attachment events, top-30 by pick rate only 49.2% — pick rate
  over-selects heroes that are common but rarely kill in lane (Crystal
  Maiden/Venomancer/Ogre Magi: 88 enemy games, 1 trigger). Seed batch is
  the top of that ranking plus three golden-set heroes so the eval cases
  exercise the §2 path; full hero coverage is a content track, not a code
  task — see BACKLOG. Cards describe STABLE mechanics only (how an ability
  creates lane kills), never patch-volatile numbers, so they age well.]_
  _[batch 2, 2026-07-29: the ranking is now produced by `pnpm cards:coverage`
  rather than by a one-off query, and it reads the trigger off the SHIPPED
  attachment rule instead of a reimplementation — the script hands
  `deathAttributionLesson` a synthetic card for every hero and reads back
  whichever one it returns, so the table can never rank heroes by a rule no
  user meets. Measured effect of the 9 new cards over the 1549-match corpus,
  reproduced on two consecutive runs: §1 coaching lessons **114 → 153** (7.4% →
  9.9% of reports), observation-only reports 1056 → 1026.
  **"Uncovered" is not "silent", and only the second number is the product
  one.** Uncovered triggers went 266 → 214, but a trigger without a card is
  silent only when it is a LANE repeat: a rotation repeat with no card still
  gets the explicit vision-vs-roamer action, and a rotation on a hero that has
  a lane card gets that card, because `findMatchupCard` falls through to the
  next tag. Truly silent triggers went **210 → 171**, and that −39 is exactly
  the +39 in §1 lessons — two independent measurements agreeing. It also says
  the Sniper and Skywrath rotation cards bought **zero** new lessons: they
  replaced a generic action with a hero-specific one, which is worth doing and
  is not what the coverage headline was measuring.
  No golden case moved — none of the 12 has a batch-2 hero as its repeat laning
  killer.]_
  _[founder review, 2026-07-30 — and it produced an authoring rule worth more
  than the individual verdicts. **He rejected positional instructions and asked
  for a purchase or a countable mechanic in every case where both were
  possible.** Three of five verdicts took that shape: Zeus "do not sit below 30%
  HP anywhere on the map" → buy Infused Raindrops; Juggernaut "hold your disable
  until the spin ends" → buy Wind Lace, with his reasoning that holding a stun
  teaches nothing because you cannot land one anyway; Necrophos "drink regen at
  70% HP" → teach the player to reckon Reaper's Scythe damage against their own
  missing health. His two remaining notes were factual: Mana Break also DEALS
  damage from what it burns (the card omitted it), and he accepted the Skywrath
  card while asking it be recorded that he is not strong at that matchup.

  So for the next batch: **prefer a purchase or a number the player can count
  over a rule about where to stand.** A positional rule is easy to write, sounds
  correct, and cannot be followed minute by minute — which is how "banal filler"
  gets past a review that is only checking whether the words are true.

  This also settled the Reaper's Scythe dispute that had been sitting open since
  a425aad, in the founder's favour and against the reviewer: `damage_per_health`
  exists, `stun_duration` is flat, and intelligence appears nowhere in the
  ability. The pulled clause is restored.]_

### §3 Higher-bracket comparison (`LessonSource: "bracket-comparison"`)

- Reuses the existing `benchmarks` table (keyed by bracket pair): fetch the
  player's pair AND one pair up (e.g. CRUSADER_ARCHON → LEGEND_ANCIENT).
  Cache-first like all benchmarks; at most doubles benchmark rows, zero new
  query shapes.
- Fires only when both aggregates have `matchCount ≥ 100`; both sample
  sizes appear in the output text.
- **Phrasing is direction, never cause:** "Legend+Ancient на цьому герої: у
  середньому 1.8 смерті до 10:00 (n=4 210); у тебе 3" — no "тому що", no
  invented reasons. Immortal players (already top pair) → source silent.
  _[implemented as: full-lesson form (founder decision 2026-07-13) — why =
  higher-pair average vs own-pair average with BOTH sample sizes, action =
  "Finish with at most <round(higherAvg)> deaths next game". Compares
  total deaths (the only per-death aggregate in the benchmark payload),
  not deaths-before-10:00. Two extra guards beyond the spec: (a) silent
  when the player already meets `round(higherAvg)`; (b) DIRECTION GUARD —
  silent when the two averages coincide at the printed 0.1 precision
  (adjacent pairs are often within noise; "5.2 vs 5.2" is banal filler per
  analysis-quality). Sample sizes print без thousands separators (n=20660)
  so the groundedness gate's number tracing survives LLM rephrasing.]_
  _[amended 2026-07-28 by SPEC-0009 §E: the aggregate turned out to be a
  minute series, so "total deaths" above was comparing a whole game against
  the pool's average **at minute 35** — a 47-minute game lost by definition.
  Both sides are now read at the same match minute, and the sample size is
  that minute's bucket rather than a whole-pool figure. A third guard joins
  the two above: (c) POOL SYMMETRY — silent unless both pools are the same
  kind of population (both role-filtered on the same role, or both pooled),
  because a role-filtered own pool against an all-roles higher pool would put
  two different populations in one sentence. Measured cost of (c) on the
  1549-game corpus: 210 lessons instead of 215.]_

### §4 Cross-match death patterns (founder's ask)

- Over the player's last N ≥ 10 **stored** matches (playerMatchSummaries +
  cached payloads; 0 vendor calls beyond what report flows already cached):
  share of attributed deaths that were rotations, modal killer role, first-
  death attribution.
  _[implemented as: `analyzeDeathPatterns` (pure, `lessons/deathPatterns.ts`)
  over a 20-game window, silent below `DEATH_PATTERN_MIN_GAMES = 10`. The
  API reads payloads from the cache ONLY and skips misses — a pattern view
  never spends quota (`loadDeathPatterns` in `progressService`). Each share
  carries its own honest denominator: rotations are measured against deaths
  before 15:00 (the only window the §1 rule can fire in — using all deaths
  would understate it), the modal role against deaths whose killer role
  resolved, and first-death attribution per GAME. `AttributedDeath` gained
  `killerRole?` so the modal role needs no second pass over the draft.
  On the ≥10 threshold vs the ≥15 window in `.claude/rules/
analysis-quality.md`: that rule governs period COMPARISONS (two windows
  against each other, where selection bias fakes causal stories); §4
  compares nothing — it counts one pattern over one window and prints the
  denominator beside every claim.]_
- **Statistical hygiene (rule file applies):** sample sizes always in the
  text; phrased as correlate/pattern — "у 7 з 10 останніх ігор перша смерть
  — від ротації міда" — NEVER as cause ("бо не було віжена" is banned; the
  honest form is "у виграних іграх обсів до 10:00 було X, у програних Y").
- Ships as an addition to the period/report surface only after §1 works on
  single matches.
  _[implemented as: the PROGRESS surface (founder decision 2026-07-27) —
  `ProgressReport.deathPatterns`, rendered on the progress page next to the
  focus follow-through and the stat deltas, where the rest of the
  cross-match picture already lives. The period report was the alternative
  and was rejected: it runs on short summary rows that carry no death data,
  so §4 there would mean a second payload load for no product gain.]_

## Acceptance criteria (testable)

- [x] Stripped fixture (no killer data) → deaths insight stays an
      `observation`; no attribution text, no lesson (silence over guessing).
- [x] Rotation fixture (mid killer, victim offlane, 4:12) → `fromRotation`
      true; same fixture with death at 17:00 or same-lane killer → unset.
      _[also: pos4 killer → unset (roaming marker absent in data)]_
- [x] A matchup card never attaches when its hero is absent from the enemy
      draft, when `contextTag` doesn't match, or when the role filter
      fails (three fixtures). _[all three in `matchupCards.test.ts`, plus an
      unresolved-role fixture and the two most-specific-wins cases]_
- [x] Card content passes SPEC-0003 validation (action has number/trigger);
      a seed card violating it fails the content test suite. _[
      `matchup-cards/cards.test.ts` runs per card × per locale: a digit in
      every action, no banned filler, bounded length, real hero id, no
      duplicate hero+context+role, and the whole card through
      `validateReportLessonGate`. 17 seed cards ship.]_ _[batch 2, 2026-07-29:
      9 more cards, 26 total. The suite caught one of them: Witch Doctor's
      Ukrainian action had lost its number in translation while the English
      kept it — exactly the per-locale gap the per-card × per-locale shape
      exists to find.]_
- [x] Bracket comparison silent when either sample < 100 or player is top
      pair; output contains both sample sizes (regex test).
      _[plus the direction guard: silent when averages tie at 0.1 precision]_
- [x] Every lesson emitted by §1–§3 passes `validateReportLessonGate`; the
      WK case (8879735392) gains ≥1 coaching insight IF its payload carries
      killer data, else stays observation-only — the eval expectation file
      records which. _[recorded: observation-only — the payload HAS killer
      data (9/9) but no ≥2-same-hero rotation pattern exists (one laning
      death), and §3's adjacent averages tie at 5.2; see the case md]_
- [x] Cross-match pattern (§4) output always contains "N з M" sample
      phrasing and no causal connectives ("бо", "тому що", "through",
      "because") — rubric check. _[both asserted per locale in
      `deathPatterns.test.ts` against the shared `findCausalConnective`]_
- [x] All new STRATZ/OpenDota fields live-verified before use and recorded
      in `query-patterns.md` (≤5 probe calls per source). _[3 probe calls
      2026-07-13 + `pnpm verify:live` re-check of the production query]_

## Fair-play check

Post-match only: lessons about finished matches, education between games.
Matchup cards are draft _education_ (Green list) — never delivered into a
live draft or live lane. No memory/automation/file-mod/GSI.

## Data & dependencies

- STRATZ death events (verify) / OpenDota `kills_log` fallback (P2 flow);
  existing `benchmarks` table + one-pair-up fetch; static card content in
  core (pure data, respects core-portability: no I/O).
- Core: `AttributedDeath`, `MatchupCard`, lesson synthesis functions —
  pure, fixture-tested (core rule: 100% new logic unit-tested).
- Consumes SPEC-0003 types; feeds SPEC-0006 (focus quality improves as
  lessons appear).

## Non-goals / future

Replay-derived triggers (rotation _quality_, vision state at death — Phase
2 parser); auto-mined matchup stats (post-corpus idea: validate cards
against corpus winrates); per-hero curriculum links (SKILL-CATALOG §6);
localization of card text.
