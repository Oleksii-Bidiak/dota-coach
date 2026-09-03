# Analysis quality — insights are the product

Stat dashboards are free (Dotabuff / STRATZ / OpenDota). Those numbers are the
BASE of our product and we ship them — post-match statistics, drafts, meta, the
Dota Plus-equivalent surface. They are table stakes, not the product. What we
sell on top is judgement: what happened, what could have been done instead, and
what it would have cost.

## The goal, in the founder's words (2026-08-21)

> «Витягати із ігор максимум знань» — що зроблено правильно, що неправильно,
> **що можна було б зробити і які були б наслідки**. І **не лише про себе**:
> союзники, вороги, пари гравців, команди.

The last clause is a scope requirement, not a nicety. A finding that can only
ever be about the requesting player is a smaller product than the one being
built.

## The insight ladder — advice never exceeds its data tier

1. **API aggregates** (GPM, KDA, CS@10) → may state deviations vs bracket.
2. **API time-series** (per-minute CS/XP, item timings, ward/death events) →
   may localise _when_ something went wrong, with timestamps.
3. **Replay-derived game state** (positions, resources, cooldowns, lane
   states) → may identify decision triggers ("lane frozen against you, jungle
   empty").
4. **Counterfactual judgement** ("you should have rotated") → needs tier-3 data
   plus a referee: game mechanics (Valve's datafeed, a demo-lobby protocol) or
   an explicit rule. A counterfactual refereed by mechanics is true or false
   about ONE episode and does not need a population to be said.

A confidently wrong counterfactual destroys trust faster than an obvious
correct fact. When certainty is low, **downgrade the claim** — state the
observation, not the prescription.

## Coverage is per match, never a global prohibition

This is the rule that overrides how this file used to work.

A field being absent, noisy or unverified on most matches says **nothing**
about the match where it is present and clean. Availability is computed at
report time from that match's own banked streams, and the lesson **degrades**
down its ladder — it does not disappear from the product.

- Never write "X may not be used" into a document. Write the condition under
  which X is usable, and the fallback for when it is not.
- A rate measured by pooling heterogeneous cases is a description of the pool,
  not a verdict on the field. Split it before concluding anything: the pooled
  mana check read 64.8% and killed a field whose four clean anchors read
  71–88%, because one anchor with a demonstrably wrong referee supplied 41% of
  the denominator.
- A verdict about a field belongs in a generated artifact under
  `docs/generated/`, computed from the current corpus by the current parser.
  A sentence in a hand-written document is a memory of a measurement, and it
  ages without telling anyone.

## Урок або мовчання (founder gate, 2026-07-05)

A _prescription_ ("do X next time") must carry its mechanism: **why** it
happened and **what exactly to change**. A detector that only knows THAT
something happened reports the fact with numbers — or stays silent. "Died 3
times before 10:00 → die less" is the canonical defect. Facts and stats remain
the base layer: necessary, never sufficient. Typed since SPEC-0003:
`kind: "coaching" | "observation"` + `Lesson`, enforced by
`validateReportLessonGate` in `packages/core`.

## Detector rules

- **Falsifiable definition first.** Every detector states its trigger condition
  (thresholds, required fields) in code and ships with fixture tests for fire /
  no-fire / missing-data cases.
- **Conservative triggers.** Fire only when the state is unambiguous; missing
  data ⇒ the detector degrades or stays silent, and the gap is reported via the
  data-coverage note. Numbers are never fabricated.
- **Evidence carries numbers and timestamps** from the actual match. A finding
  a player cannot verify against their own game is a bug.
- **No banal filler.** If the advice reduces to "farm better / ward more / play
  safer" without a concrete number, time window, or trigger, the detector is
  not done. Automated: `BANNED_GENERIC_PHRASES` +
  `OBSERVATION_ADVICE_BLACKLIST` in `packages/core`, enforced by the
  groundedness gate and `eval/hardChecks.ts`.
- **Read a field's meaning before trusting its name.** This parser has twice
  read a field as the thing its name suggested and been wrong (`value` on a
  death entry is not gold — 1.1% agreement; `is_target_hero` is false on a
  purchase whose target IS the buying hero). Check against a known case, and
  never confirm a field because the asker sounded certain.

## Constraints are stated as requirements on the RESULT

"Do not rely on X" takes control of the implementer and outlives its reason.
"Every item in the registry cites an observed event with its tick" does not
narrow the path and cannot rot. Write rules the second way.

## Relative beats absolute — the patch-resilience rule

Prefer a comparison to a threshold — not because it is more accurate, but
because it does not rot. When a patch moves the game, both sides of a
comparison move together and the verdict stays true with nobody editing
anything. Three categories of hardcoded number, with different obligations:

1. **A comparison** (bracket average, the player's own median, the lane
   opponent). Preferred, always. Self-normalising, no obligation.
2. **A game constant** — a fact about Dota (ward duration, laning end). It must
   name the patch it was checked on and its authority.
3. **A calibrated threshold** — our judgement about when something is worth
   saying. Allowed when derived from the corpus and shown to be: the comment
   states the fire rate it produces and the rate the rejected value produced.

A fallback ladder is category 3 in disguise, and is held to the same bar.

## Cross-match / period analysis (statistical hygiene)

- Windows >= 15 games; always surface sample sizes next to any comparison.
- Phrase cross-window differences as **correlates/hypotheses**, never causes:
  selection bias, regression to the mean, and matchmaking pull to 50% all fake
  causal stories.
- No per-match MMR exists in public APIs: windows are winrate/medal-based and
  must be named as such.
- Comparing the founder's own matches to each other is **out** by his ruling
  (2026-09-03) — the background for a lesson is the same hero in the same
  bracket, not his own game history.
