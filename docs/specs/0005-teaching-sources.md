# Spec: 0005 — Teaching sources v1 (death attribution · matchup cards · higher-bracket comparison)

- **Status:** approved (founder, 2026-07-07) — ready to implement
  _[phased 2026-07-12 per ADR-0008: §1 death attribution + §3 higher-bracket
  comparison are pre-beta (on the closed-beta critical path, BACKLOG P0);
  §2 matchup cards and §4 cross-match patterns land after closed beta
  starts (P1)]_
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
}
```

- **Rotation rule (falsifiable, conservative):** `fromRotation = true` only
  when ALL hold: death ≤ 15:00; killer's assigned lane (from match data)
  differs from the victim's lane; killer is a core or roaming support (pos
  2/3/4 — pos 4 only when the data marks them roaming). Anything ambiguous
  ⇒ flag stays unset. Missing killer data ⇒ the source is silent (the
  deaths detector stays an observation).
- **Lesson synthesis:** why = "N of M deaths came from <hero> arriving
  from <lane> at <t1, t2, …>"; action comes from the matchup card (§2) when
  one matches, else from an `explicit-rule` (e.g. the vision-vs-roamer
  rule), else the insight stays an observation with the attribution facts
  in evidence. Attribution alone never invents an action.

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

- **Attachment rule:** a card attaches to a finding only when (a) the enemy
  hero is actually in THIS match's opposing draft, (b) the finding's
  context matches `contextTag` (e.g. ≥2 of the player's deaths attribute to
  that hero for `deaths-in-lane`), (c) role filter passes. One card max per
  insight — the most specific wins (hero+context beats generic).
- **Seed content:** top-30 most-picked heroes at Crusader–Legend (pick
  rates from cached benchmarks/corpus, not vendor calls), 1–3 cards each,
  written by founder+agent, each with `sourceNote`. Cards are patch-checked
  content — the patch-awareness backlog item will later add invalidation.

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

### §4 Cross-match death patterns (founder's ask)

- Over the player's last N ≥ 10 **stored** matches (playerMatchSummaries +
  cached payloads; 0 vendor calls beyond what report flows already cached):
  share of attributed deaths that were rotations, modal killer role, first-
  death attribution.
- **Statistical hygiene (rule file applies):** sample sizes always in the
  text; phrased as correlate/pattern — "у 7 з 10 останніх ігор перша смерть
  — від ротації міда" — NEVER as cause ("бо не було віжена" is banned; the
  honest form is "у виграних іграх обсів до 10:00 було X, у програних Y").
- Ships as an addition to the period/report surface only after §1 works on
  single matches.

## Acceptance criteria (testable)

- [ ] Stripped fixture (no killer data) → deaths insight stays an
      `observation`; no attribution text, no lesson (silence over guessing).
- [ ] Rotation fixture (mid killer, victim offlane, 4:12) → `fromRotation`
      true; same fixture with death at 17:00 or same-lane killer → unset.
- [ ] A matchup card never attaches when its hero is absent from the enemy
      draft, when `contextTag` doesn't match, or when the role filter
      fails (three fixtures).
- [ ] Card content passes SPEC-0003 validation (action has number/trigger);
      a seed card violating it fails the content test suite.
- [ ] Bracket comparison silent when either sample < 100 or player is top
      pair; output contains both sample sizes (regex test).
- [ ] Every lesson emitted by §1–§3 passes `validateReportLessonGate`; the
      WK case (8879735392) gains ≥1 coaching insight IF its payload carries
      killer data, else stays observation-only — the eval expectation file
      records which.
- [ ] Cross-match pattern (§4) output always contains "N з M" sample
      phrasing and no causal connectives ("бо", "тому що", "through",
      "because") — rubric check.
- [ ] All new STRATZ/OpenDota fields live-verified before use and recorded
      in `query-patterns.md` (≤5 probe calls per source).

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
