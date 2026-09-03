> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Composition v2 — the report speaks in episodes

- **Status:** implemented (2026-08-15, the same day as approval — core
  `01c9f19`, api `b0e694b`, web `121be35`, gates `04588e2`; measurement
  report below)
- **Owner:** founder + session
- **Related:** ADR-0020 (episodes are the center; queue row 3), SPEC-0068
  (episode facts), SPEC-0069 (rules + the hybrid basis), SPEC-0031/ADR-0011
  (render-at-display refs), SPEC-0003 (lesson gate), SPEC-0006 (focus loop),
  `.claude/rules/analysis-quality.md`

## Problem / why

Rows 1–2 built the atoms and the knowledge; nothing reaches the player yet.
This spec is the first consumer: the player's episodes enter the report, a
fired rule becomes a coaching lesson (`source: "episode-rule"` — the floor
can finally move by the honest path), the narrative's lead comes from the
top verdict, and two of the founder's 2026-08-15 composition decisions land
(the focus card shrinks to one line; filler strengths die). The
contradiction class the whole ADR started from gets its first structural
fix: a coherence rule that drops praise contradicted by a verdict.

## Scope

- In scope: the episodes block on `Report`; verdict insights; the narrative
  lead; coherence rule #1; fallback-strength removal; the one-line focus;
  the `{rule}` render ref; the api assembly that feeds episodes into the
  analyzer on both the live path and the harness.
- Out of scope: the 2D reconstruction (queue row 5), progress surface v2
  (row 4), glossary tooltip UI (design track), reworking existing detectors
  into pure fact-suppliers, any change to §3 bracket-comparison lessons.

## Behaviour (the contract)

- **`Report.episodes?: ReportEpisode[]`** — up to **4** of the VIEWED
  player's episodes. Present only when episodes are computable for the match
  (positions + a death anchor); absent otherwise, and nothing else in the
  report changes. `ReportEpisode` is display-shaped: `clockSeconds`,
  `killer?`, a compact factor digest (enemies/allies same region, union
  disabled seconds, visible-to-enemy flag, `goldLost`/`downtimeSeconds`/
  `unfarmedGoldEstimate` when present), `firedRuleIds`, `partial`.
- **Selection rule (pinned by fixtures):** episodes where a shipped rule
  fired come first (most expensive first within the group); then the
  remaining deaths by price (`goldLost + unfarmedGoldEstimate`, absent
  treated as 0) descending; chronological as the final tie-break. The cap is
  4 — an output cap like `MAX_SOURCES_PER_HERO`, owing no fire rate.
- **Verdict insights — one per FIRED RULE, aggregated, never per death:**
  - `id` = the rule id verbatim (stable, unique — `GameFocus.insightId` and
    progress tracking address it like any other id).
  - `kind: "coaching"`, `lesson = { why: rule.why[locale], action:
rule.action[locale], source: "episode-rule" }`.
  - `severity`: **major** when ≥2 of the player's episodes matched, else
    **minor** — a stated composition rule, not a calibrated threshold.
  - `title`/`evidence` from `analyze`-catalog templates with args (the match
    count and the matched clocks — every number from this match);
    `lessonWhy`/`lessonAction` refs use a NEW `RenderRef` variant
    `{ rule: <id>, field: "why" | "action" }`, resolved from
    `EPISODE_RULES` at display exactly as `{card}` refs resolve from
    `MATCHUP_CARDS`. **Consequence, inherited from the SPEC-0051 tombstone
    lesson: a rule that has ever shipped is append-only** — retiring one
    keeps its entry (texts intact) so persisted reports keep rendering; the
    rule module's TSDoc states this and the reviewer enforces it.
  - Ordering: verdict insights sort at the HEAD of the majors (before
    benchmark-gapped majors) — the episode verdict is the report's lead
    finding by ADR-0020's design.
- **The narrative leads with the top verdict** when one exists: the template
  path opens with «N смертей — один патерн: …» built from the largest
  verdict, then proceeds as today; with no verdict the narrative is
  unchanged. The LLM path needs no prompt change — it phrases from
  `narratableInsights`, which now include the verdict insight; the
  groundedness gate applies unchanged (ADR-0004: findings computed, LLM
  phrases).
- **Coherence rule #1 (the first cross-insight rule in the product):** when
  ≥1 verdict insight exists, the `macro.kill-participation` STRENGTH is
  dropped from the report — praise for fight participation may not stand
  beside a death-pattern verdict (the exact AM contradiction of
  2026-08-15). Narrow by design; widening coherence is later composition
  work, and this names the pattern.
- **Filler strengths die:** `fallbackStrength` (`macro.victory` /
  `macro.persistence`) is REMOVED — the founder's «похвала має заробити
  місце», applied to the two strengths that never carried evidence. The
  Report doc's «≥1 strength» promise weakens to «strengths first, when any
  earned their place»; a report may now honestly carry none.
- **The focus is one line.** The web's match report renders the focus loop
  as a single line — follow-through on the previous focus (when
  `focusProgress` exists) plus the next goal's text — instead of the large
  cards. `Report.focus`/`focusProgress` data is UNCHANGED (SPEC-0006
  progress tracking keeps consuming it); this is presentation. The full
  focus surface is row 4's spec.
- **Assembly (api):** the report path computes `MatchEpisodes` via the ONE
  extraction (`computeMatchEpisodes`) from the sources it already loads
  (parsed replay → playback fallback, cached-match roster, `HERO_SPIKES`,
  the activatable-item set), and hands the viewed player's `EpisodeFacts[]`
  plus the fire context (heroId, isRadiant, resolved role — `positionScope`
  finally applies at fire time) into `analyzeMatch`. **Live path and
  harness share this assembly** — the SPEC-0039/0043 «connectedness proves
  only on the route» lesson; an integration test on the report endpoint
  pins it. The banked `match_episode_facts` table stays the corpus/
  validation instrument; the report path does not read it (no staleness
  coupling).

## Acceptance criteria (testable)

- [x] Episodes block: present/absent per coverage; cap 4; the selection
      rule pinned by fixtures (rule-fired first, price order, tie-break).
- [x] Verdict insight: aggregation per rule with the severity rule; passes
      `validateReportLessonGate` in both locales; refs resolve through the
      new `{rule}` variant; a locale switch re-renders rule text (the
      SPEC-0031 guarantee).
- [x] Coherence rule #1: fixture — kill-participation strength present
      without a verdict, dropped with one.
- [x] `fallbackStrength` gone; no fabricated strength appears on a report
      with none earned; doc comment updated in the same commit.
- [x] Focus renders as ONE line in the web report (accessible-query tests,
      uk + en); progress tracking behaviour unchanged (existing tests
      stay green untouched).
- [x] Integration test on the report route: a covered match serves a report
      whose episodes block and verdict insight exist end-to-end.
- [x] `pnpm report:candidates` re-run; the Done entry quotes the floor PAIR
      (coaching-rate and mechanism-rate, corpus and covered) — the first
      wave since 2026-08-11 where they may move, and only via the new
      source.
- [x] `pnpm eval` run over the golden set (report shape changed); results
      stated honestly in the Done entry.
- [x] `pnpm lint && pnpm test` green.

## Fair-play check

Post-match only, over already-banked/derived data. No live surface, no new
data collection. The fog-derived surprise digest follows the SPEC-0068
Green ruling and never leaves the post-match report.

## Data & dependencies

SPEC-0068 extraction + SPEC-0069 rules/spikes (both shipped), the report
pipeline (`reportService`, `analyzeMatch`, `selectInsights`,
`buildNarrative`, render catalogs), `ReportView` + i18n, the mechanics
snapshot loader in api. Checked against `docs/DATA-VERDICTS.md` — no new
field enters; everything consumed is already verified or shipped.

## Verification protocol (required)

This wave makes NO new statistical claim: rules were shipped through
SPEC-0069's loop, facts through SPEC-0068's reproduction bars, and
composition is presentation over both. The controls are therefore the
existing gates, exercised, not waived: the lesson gate on every verdict
insight (both locales, fixture-pinned), the groundedness gate on the
narrative, the eval harness over the frozen set, and the floor pair printed
from `report:candidates` so any movement is attributable to the one new
source. A verdict lands in `docs/DATA-VERDICTS.md` only if the wave
measures something new about data (none is expected; stating the
expectation is the pre-registration).

## Measurement report — the floor moved by the honest path (2026-08-15)

`pnpm report:candidates` after the wave, the full pair as
`analysis-quality.md` demands:

- **coaching-rate 396/1625 (24.4%)** — was 394/1625 (24.2%) the same
  morning. The first movement attributable to a NEW teaching source since
  the tier-3 detectors of 2026-07-30.
- **mechanism-rate 227/1625 (14.0%) corpus · 97/187 (51.9%) covered** — was
  224 (13.8%) · 94/187 (50.3%). The covered figure is the Phase C clause-1
  number: +1.6 pp toward the 60% gate.
- **by source: `episode-rule` 5** — the closed union did its job: the only
  way the number moved was rules actually shipping. (explicit-rule also
  79 → 80: a freed slot under the 7-insight cap, the SPEC-0051-measured
  mechanic, not a new source.)

`pnpm eval`: **deterministic gate PASS**; judge signal avg 3.65 with 3 case
drops > 0.3 — the judge is a SIGNAL, not a gate (measured noise ±1.5/case),
and the drops are quoted rather than hidden. One frozen case (8879735392)
ships the template narrative after the groundedness gate rejected an LLM
sentence — the gate working.

Two gate updates the wave forced, both recorded where they live: the eval
hard check `minStrengths` 1 → 0 (it demanded the fabrication this spec
removed; the coach-report schema doc updated in the same commit), and the
BACKLOG flaky-timeout filler closed on the way (per-package
`testTimeout: 30_000` sized from measured runtimes, after the 5 s default
red-flagged an unrelated suite mid-wave).

## Non-goals / future

The 2D reconstruction; progress surface v2; glossary tooltips; widening
coherence rules past #1; thesis synthesis richer than the top-verdict lead
(grows with the rule base); detector-to-supplier refactor.
