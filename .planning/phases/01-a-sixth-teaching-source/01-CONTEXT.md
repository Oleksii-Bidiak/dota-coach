# Phase 1: A Sixth Teaching Source - Context

**Gathered:** 2026-08-20
**Status:** Ready for planning

<domain>
## Phase Boundary

One probe-first wave that gives the report a mechanism it structurally cannot
teach today. The route is chosen and locked below: **`trade-outcome`** — a
lesson that exists only when a discrete event that already cost something is
joined to **what that event bought or failed to buy**.

Either outcome closes the phase: a sixth member lands in the `LessonSource`
closed union (`packages/core/src/domain/report.ts:27`) and its `LESSON_SOURCES`
runtime mirror and fires on real corpus reports — **or** the route is killed on
its own pre-registered evidence, recorded in `docs/ANALYSIS-ROUTES.md`'s
`killed` table, and the next candidate is named. A kill is a result, not a
failure (SPEC-0064…0067 closed three of four that way).

**Not in this phase:** parser extensions for the eight unbanked replay streams,
the vendor routes, the matchup-card content batch, deploy, rebrand. Those are
other phases or other routes in the `open` set.

</domain>

<decisions>
## Implementation Decisions

### Route selection (the phase's central choice)

- **D-01:** The route is **`trade-outcome`** («розмін») — the sixth teaching
  source is named by a **join**, not by a field. The founder rejected
  single-route selection outright: «давай включимо ці і інші події (їх 17
  здається) … проаналізуємо, яким чином можна їх поєднувати і комплексно
  аналізувати». Verified: the `open` set in `docs/ANALYSIS-ROUTES.md` holds
  exactly 17 rows, so the count is his, not a paraphrase.
  — **Reversibility:** costly — a new `LessonSource` member is a closed-union
  change with a runtime mirror, a validator (`validateReportLessonGate`), and
  persisted reports carrying the value; removing one later is the SPEC-0051
  tombstone-key problem.

- **D-02:** The claim shape is fixed: **a fact without its consequence is a
  stat; the consequence is the mechanism.** All five existing sources are
  single-signal, which is _why_ the report cannot make this class of claim
  today. Derived from the founder's own two examples in one message — a death
  without what it bought, and a level without what it was invested in.

- **D-03:** **First consumer is `laning.deaths`** (`packages/core/src/analysis/detectors.ts:226-299`).
  The founder's critique, verbatim: «хіба справедливий цей висновок? він би був
  справедливий, якщо я помилився і намагаючись щось зробити просто так
  віддався». Measured against the code: the trigger is
  `times.filter(t => phaseOf(t) === "laning")` with severity keyed on count
  alone (`>= 3 ? "major" : "minor"`) and a focus of `laningDeaths <= 1`. The
  detector has **zero inputs about consequence** — it cannot distinguish a
  deliberate pos-4 trade that bought pos-3 farm from a death that bought
  nothing, yet its title asserts «лінія грала без тебе». That is a tier-1 count
  wearing a tier-3 causal claim, which the insight ladder in
  `.claude/rules/analysis-quality.md` bars. **This is the second independent
  hit on the same defect** — the first is recorded in `docs/BACKLOG.md` from
  the 2026-08-20 walkthrough as «laning.deaths trade-blindness (2nd hit)».
  The `laningDeaths <= 1` focus is actively harmful for position 4: it teaches
  a support not to trade.

### The pre-registered bar (anti-fishing)

- **D-04:** The bar is **the join must beat its own best single ingredient.**
  If the joint signal does not separate better than the strongest individual
  factor within it, it is decoration and the route dies by its own rule. Chosen
  because combining signals is the single easiest way to smuggle in the
  post-hoc metric fishing `.claude/rules/analysis-quality.md` bans, and because
  a marginal-contribution bar cannot be bought by moving a threshold.

- **D-05:** The bar, the kill rule and ≥1 control are **written into the spec
  before any number exists** — house rule since 2026-08-15, protocol section in
  `docs/specs/TEMPLATE.md`. Control selection must match the claim's failure
  shape; the SPEC-0065 placebo (same length / random offset / same match) and
  the SPEC-0055 shuffled-assignment control are the two nearest reusable
  precedents, and `docs/DATA-VERDICTS.md` indexes the rest.

- **D-06:** Base-rate trap is pre-named. «Died while disabled» measured 69.7%
  and was dead as a claim precisely because the base rate _is_ the game
  (SPEC-0045 §C → SPEC-0049 → SPEC-0057). Any `trade-outcome` trigger must
  state its fire rate against the same-population base rate before it is
  allowed to mean anything.

### Swing budget

- **D-07:** The phase gets **one swing plus a pre-authorised second**, hard
  ceiling of TWO. If `trade-outcome` dies on its own bar, the second swing is
  **level investment (skill build / talents)** — no new approval round. Reason:
  three of the four prior probe waves killed their route, and a kill on swing
  one would leave the founder's actual question («чи буде це продукт, який мені
  подобається») unanswered, which is the reason this phase exists at all.

- **D-08:** Even on a full kill the phase is not empty: removing
  `laning.deaths`'s trade-blind causal claim is a correctness win, because a
  wrong claim withdrawn is worth more than a stat retained (the
  `items.tp-discipline` precedent, `docs/specs/0043-tp-scroll-discipline.md`).

### Source class and code shape

- **D-09:** **A new factor on `EpisodeFacts` («what the death bought») PLUS
  `trade-outcome` as the sixth `LessonSource` member.** Not another
  `episode-rule` (that adds no union member and so fails SOURCE-03), and not a
  standalone detector (that forfeits the `partial`-on-missing-stream semantics
  and does not feed the Phase C gate). `EpisodeFacts` already holds
  independently-optional factors with `partial` when a stream is absent — the
  combination frame is already in the code (SPEC-0068, ADR-0020).
  — **Reversibility:** costly — `match_episode_facts` rows carry an
  `episode_version`; adding a factor means a visible re-bank, and the GDPR
  export/delete manifests must learn any new table or column in the same wave.

- **D-10:** The new source must be **citable by any detector**, not only by
  knowledge-base rules — `laning.deaths` is a detector and is the first
  consumer, so the plumbing has to reach it.

- **D-11:** Being an episode-class source is deliberate: ADR-0020 §9 rewrote
  Phase C gate clause 2 to require ≥1 NEW teaching source of the episode class,
  and Phase 5 (GATE-01) must re-measure that clause at execution time.

### Re-measurement scope

- **D-12:** **One pass: the intersection + a refresh of the populations table.**
  Measure which signals actually co-exist on the SAME match (deaths × episodes
  × per-player series × `laneReport`), and refresh the population figures in
  `docs/ANALYSIS-ROUTES.md` in the same run. 0 vendor calls. Reason: every
  number in that file is cited at 2026-08-12/08-13 and its own maintenance rule
  4 says the figures are not maintained as current; SOURCE-01 requires the
  re-measure anyway, and leaving the other 16 rows stale means the next choice
  starts blind again.

- **D-12a:** **The intersection pass produces a re-runnable coverage artifact,
  not a one-off printout.** Founder direction, 2026-08-20: «повинні ж бути
  методи збирання даних, їх обробці, аналізу і тому подібне». Named honestly:
  the project already has ingestion (budgeted, resumable), raw-vs-derived
  separation (ADR-0006), versioned reprocessing (`PARSER_VERSION` →
  `pnpm replay:reparse-local`), a schema catalogue with automated contract
  enforcement (`docs/generated/replay-schema.json` + `pnpm docs:field-audit`),
  and pre-registered experiment design. **What it has no layer for is the
  JOIN** — every stream is banked separately and only `match_episode_facts`
  puts factors side by side, and only for deaths. So the coverage of signal
  co-existence must land as a queryable artifact (the `pnpm replay:reach`
  precedent: one row per match, keyed, re-runnable, 0 vendor calls), so the
  second swing and every later join start from data instead of blind.
  — **Reversibility:** reversible — it is a read-only measurement artifact.

- **D-12b:** **The corpus is heterogeneous by parse date and the join must say
  so.** `hasDerived` was never extended when the newer streams landed, so rows
  parsed before 2026-08-11 carry none of them (`docs/ANALYSIS-ROUTES.md`,
  `forward` population). Any coverage figure that does not separate "this match
  has no such event" from "this match was parsed before we banked that stream"
  is measuring parse history, not the game.

- **D-13:** **The intersection measurement runs BEFORE the bar is written.**
  Open and unresolved on purpose: whether a per-player gold/XP series of
  sufficient density exists on the same matches that carry deaths. The
  team-level `radiantNetworthLeads` and the vendor-summarised `laneReport` are
  known; per-player density is **not known and was explicitly not guessed**.
  If the intersection is empty, that is a coverage kill (the SPEC-0067 §B.2
  shape) and it must be reported as coverage, not as truth.

### Findings that constrain the work (measured this session, not assumed)

- **D-14:** The experience/level layer is **present in the replay and banked by
  nobody.** Verified by `grep` against `docs/generated/replay-schema.json`
  (replay 8916184747, patch 7.41e) per the house rule «нема в дампі = не
  існує»: `m_iCurrentLevel`, `m_iCurrentXP`, `m_iAbilityPoints` (unspent),
  `m_iTotalAbilityPoints`, `m_flStrength`/`Agility`/`Intellect` and their
  `...Total` twins (the difference is the item+talent contribution), `m_iLevel`
  on **170** `CDOTA_Ability_*` entity classes (so the skill build is
  reconstructable level by level), **12** `CDOTA_Ability_Special_Bonus_*`
  talent classes including `Special_Bonus_Attributes`, `m_nHeroFacetKey` /
  `m_bGrantedByFacet` on ability entities, `DOTA_COMBATLOG_XP` (3,620 entries
  carrying `location_x/y`, `value`, `xp_reason`), and
  `m_vecDataTeam.NNNN.m_iTotalEarnedXP`.

- **D-15:** **The parser extracts none of it.** `grep` over
  `services/replay-parser/**/*.go` for every name in D-14: zero hits. So the
  level layer costs a parser extension plus `pnpm replay:reparse-local` before
  any analysis — group (B) cost, which is exactly why it is the SECOND swing
  and not the first.

- **D-16:** **`docs/ANALYSIS-ROUTES.md` has no row for experience, levels,
  skill build, talents or facets** — verified by grep. It is not one of the 17;
  it is an eighteenth the index missed, which is precisely the accident class
  that file was written to prevent («щоб ніхто ніколи більше не сказав: о, а це
  поле виявляється є»). Writing that row is required by the file's own
  maintenance rule 1 and lands in this phase regardless of which swing runs.

- **D-17:** **Talents cannot be NAMED from the datafeed today.**
  `data/mechanics-snapshot.json` (patch 7.41e, taken 2026-08-11) holds 734
  abilities and **zero** `special_bonus_*` entries. The replay gives the talent
  class name; Valve's banked feed does not give its display name, and
  hand-written class→name tables are banned (SPEC-0035, ADR-0015). A named
  precondition for the second swing, not a blocker on the probe itself.

- **D-18:** The founder's «плюсики замість 3-го скіла на джаггернауті» is a
  claim about a game mechanic across patches. `Special_Bonus_Attributes`
  existing as a talent class is consistent with attributes now being a talent
  choice rather than a per-level stat point, but the claim is recorded as
  **claim-to-verify with datafeed/lab provenance** (ADR-0021, Phase 3's
  ledger), never asserted from recollection.

### Claude's Discretion

- Detector/probe file layout, the probe CLI's name and flags, which existing
  probe script to copy the one-payload-at-a-time pattern from
  (`damageEnumProbe.ts:498` is the named model — `probe:attribution` OOMs at
  the default heap because it selects every full `raw` payload at once).
- The exact spec number in `docs/specs/` and its section lettering.
- Which of the two reusable controls (placebo window vs shuffled assignment)
  best matches the final trigger shape, provided the choice is justified in the
  spec before numbers exist.

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The route catalogue and the phase's own contract

- `docs/ANALYSIS-ROUTES.md` — the 17 `open` routes, the `killed` table (read
  before proposing anything touching its fields), the `gated` table, the
  populations table with its growth laws, and the four standing rules.
  Maintenance rule 1 requires this phase to add/update its row in the same
  commit; rule 4 requires re-measuring before quoting any figure.
- `.planning/ROADMAP.md` — Phase 1 goal and its five success criteria.
- `.planning/REQUIREMENTS.md` — SOURCE-01, SOURCE-02, SOURCE-03.

### The rules this phase is graded against

- `.claude/rules/analysis-quality.md` — the insight ladder (advice never
  exceeds its data tier), the coaching-rate/mechanism-rate floor and the rule
  that only new teaching sources or higher data tiers may raise it, the
  pre-registered-bar-and-control rule, «урок або мовчання», and the
  relative-beats-absolute patch-resilience rule.
- `docs/specs/TEMPLATE.md` — the verification protocol section: bar, kill rule
  and control written before any number exists.
- `docs/DATA-VERDICTS.md` — measured verdicts, verified fields, corpses and
  reusable controls. **Check before proposing anything on a field it lists.**
- `.claude/rules/fair-play.md` — post-match only; relevant if a positional or
  vision factor enters the join (post-match Green under the founder's own
  2026-08-11 test, any live form permanently Red).
- `.claude/rules/documentation.md` — behaviour change updates its doc in the
  same commit.

### The code this phase changes

- `packages/core/src/domain/report.ts:27-47` — the `LessonSource` closed union
  (five members, last extended by `episode-rule` on 2026-08-15) and its
  `LESSON_SOURCES` runtime mirror. Both must change together.
- `packages/core/src/analysis/lessonGate.ts:100` — `validateReportLessonGate`
  checks `LESSON_SOURCES.includes(lesson.source)` on deserialized payloads.
- `packages/core/src/analysis/detectors.ts:222-299` — `LANING_DEATHS_INSIGHT_ID`
  and the `laningDeaths` detector: the trade-blind trigger and the
  `laningDeaths <= 1` focus, first consumer of the new source.
- `packages/core/src/analysis/analyze.ts:522` — the `deathTimes` coupling the
  laning detector depends on.

### Episodes — the frame the new factor attaches to

- `docs/adr/0020-episodes-are-the-reports-center.md` — episodes as the report's
  centre; §9 rewrites Phase C gate clause 2 to require a new episode-class
  teaching source.
- `docs/specs/0068-death-episodes-v1.md` — `EpisodeFacts`, independently
  optional factors, `partial` when a stream is absent, `episode_version`
  re-banking.
- `docs/specs/0069-knowledge-base-v1.md` — how episode facts become verdicts
  and how `episode-rule` entered the union.

### Prior probe waves — the pattern to copy, including how they died

- `docs/specs/0064-role-resolution-referee.md` — killed: right but no reach.
- `docs/specs/0065-phase-linkage.md` — killed: the placebo window reproduced
  the effect. **The nearest control precedent for a window-shaped trigger.**
- `docs/specs/0066-bought-but-unused-window.md` — killed: the measure was
  pinned at its ceiling (98.7% vs 99.0%) with no variance to separate.
- `docs/specs/0067-died-with-full-pocket.md` — source survived; the comparison
  died on coverage, not on truth (§B.2 rule (ii)). **The shape a coverage kill
  takes.**
- `docs/specs/0055-ownership-census-exclusion.md` — the shuffled-assignment
  control that reproduced the real run to the unit.
- `docs/specs/0043-tp-scroll-discipline.md` — the shipped-then-withdrawn
  detector; why a wrong claim removed is a win.

### Field existence and mechanic claims

- `docs/generated/replay-schema.json` — regenerated by
  `pnpm replay:schema-dump`. **A field not in this file does not exist**; the
  honest answer is «немає в дампі». Enforced over docs by
  `pnpm docs:field-audit`.
- `docs/REPLAY-INVENTORY.md` — what the dump's fields MEAN, each traceable to a
  dump entry and a measurement.
- `docs/EVENT-SOURCES.md` — banked streams vs detectors; which banked stream
  nobody reads.
- `data/mechanics-snapshot.json` — Valve datafeed, patch 7.41e, taken
  2026-08-11. 734 abilities, zero `special_bonus_*` (see D-17).
- `docs/adr/0021-mechanics-verification-industrialised.md` — where a
  claim-to-verify about a game mechanic goes (Phase 3's ledger).
- `docs/adr/0015-*` / `docs/specs/0035-npcid-probe.md` — hand-written
  class→name tables are banned.

### Gates and metrics this phase reports against

- `docs/adr/0019-our-parser-as-the-single-source.md` — the gate structure.
- `pnpm report:candidates` — prints the coaching-rate AND the mechanism-rate,
  corpus AND covered. The wave states the delta pair, **including when it is
  zero**. Never quote only the flattering half.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- **`EpisodeFacts` + `match_episode_facts`** (SPEC-0068): already models
  independently-optional factors with `partial` when a stream is absent. This
  is the combination frame — the phase adds a factor, it does not build a
  mechanism for combining.
- **`probe:episodes` / `probe:episode-rules`** (`episodesProbe.ts`,
  `episodeRulesProbe.ts`): the existing operator-CLI pattern —
  factor-by-factor on one match, or per-factor coverage over the banked
  population, `--write` to re-bank. 0 vendor calls, one payload at a time.
- **`damageEnumProbe.ts:498`**: the memory-safe read pattern — select
  `match_id::text` with a `jsonb_exists` predicate, then read one payload at a
  time. Copy this; `probe:attribution` OOMs at the default heap because it does
  the opposite.
- **`pnpm report:candidates`**: the metric harness; already prints both rates
  and the by-source breakdown, so the delta needs no new tooling.
- **Reusable controls** already written and proven: the SPEC-0065 placebo
  window and the SPEC-0055 shuffled assignment.

### Established Patterns

- **Probe-first, kill rule pre-registered** — four consecutive waves
  (SPEC-0064…0067) closed on their own bars. A kill rule written after the
  numbers is not a kill rule.
- **Operator CLI, never a route** — probes are `apps/api/src/scripts/*.ts`
  behind a `pnpm probe:*` script, budgeted and sequential. Several are
  grep-pinned against becoming endpoints.
- **`LessonSource` is a closed union with a runtime mirror** — the
  classification cannot be bought by moving a threshold, only by adding a
  source. Both declarations change together or `validateReportLessonGate`
  rejects deserialized payloads.
- **Logic lives in `packages/core`** (pure TS: no Node, no DOM, no React); the
  probe CLI lives in `apps/api`; 100% of new core logic ships with vitest
  tests.

### Integration Points

- `packages/core/src/domain/report.ts` — union + mirror (both).
- `packages/core/src/analysis/detectors.ts` — `laningDeaths`, the first
  consumer, plus its focus candidate.
- The episode fact pipeline and `match_episode_facts` — a new factor means an
  `episode_version` bump and a visible re-bank.
- `docs/ANALYSIS-ROUTES.md` — the `trade-outcome` row (updated either way) and
  the new 18th row for the experience/level layer.
- GDPR export/delete manifests — if any new table or column is added, they must
  learn it in the same wave.

</code_context>

<specifics>
## Specific Ideas

- **The founder's fairness test, verbatim** — the acceptance criterion for the
  first consumer: «хіба справедливий цей висновок? він би був справедливий,
  якщо я помилився і намагаючись щось зробити просто так віддався, тоді так».
  A `trade-outcome` verdict must be able to separate those two cases or it
  changes nothing.
- **His worked example:** playing position 4, he traded himself deliberately to
  secure farm for the position 3. Today's report reads that as three early
  deaths and prescribes dying less.
- **His framing of the whole direction:** «давай включимо ці і інші події (їх
  17 здається) … проаналізуємо, яким чином можна їх поєднувати і комплексно
  аналізувати» — the continuation of his «комплексний аудит — ми топчемось на
  місці» ask recorded in `docs/BACKLOG.md`.
- **His Juggernaut memory** (levelling attributes over the third ability on the
  lane because it paid better) is the seed of the second swing: the decision
  class is «what did you invest the level in», and it is invisible to the
  report today.
- The dealt-vs-mitigated row already in `docs/BACKLOG.md` is the same thesis in
  a third costume — an item without what it absorbed is also a fact without its
  consequence. Not this phase; noted so the family is visible.

</specifics>

<deferred>
## Deferred Ideas

- **The other 16 `open` routes** — untouched. The phase commits to one join,
  not to a sweep. Their reach figures get refreshed by D-12 so the next choice
  starts from current numbers.
- **Level investment / skill build / talents / facets as a teaching source** —
  the pre-authorised SECOND swing only (D-07). Costs a parser extension plus
  `pnpm replay:reparse-local` (D-15) and carries the talent-naming precondition
  (D-17). Its `ANALYSIS-ROUTES.md` row is written in this phase regardless
  (D-16).
- **Dealt-vs-mitigated damage (resists/amplification → items and talents)** —
  already a `docs/BACKLOG.md` row and the founder's named first arc of the
  «комплексний аудит». Same thesis, different phase.
- **Raw `npc_dota_neutral_*` ids reaching report text** — separate BACKLOG row.
- **The deliberate suicide-to-creeps misread** — a tier-4 counterfactual
  candidate, explicitly not a wording fix. Gated behind ladder rung 4.
- **`pnpm probe:attribution` heap fix** — known defect, out of scope here;
  copy the safe pattern rather than fix the old script.

### Reviewed Todos (not folded)

- **`root-docs-triage.md`** — matched the phase at score 0.6 but only on
  generic keywords («docs», «written», «2026»). It is root-documentation triage
  (retire `WORKFLOW.md`, propose a `BACKLOG.md` cut, build the type-1 quiz
  ledger) with its own gate list and its own STOP-list for the founder.
  Deferred by founder decision this session: folding it in would dilute a phase
  about a teaching source. Its own verdict — that quiz types 2–3 become
  discuss-phase inputs — is already being honoured by this session.

</deferred>

---

_Phase: 1-A Sixth Teaching Source_
_Context gathered: 2026-08-20_
