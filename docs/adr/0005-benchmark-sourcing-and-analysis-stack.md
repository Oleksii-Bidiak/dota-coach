# 0005. Benchmark sourcing + analysis-method stack

- **Status:** accepted
- **Date:** 2026-06-27
- **Deciders:** founder
- **Related:** ADR-0004 (valid-advice grounding + eval), SPEC-0001; skills
  `stratz-graphql`, `coach-report`; subagent `stratz-schema-explorer`

## Context
Two questions shape the analysis core: **(1) where do the benchmarks (the L1
source of truth from ADR-0004) come from, and how do we bootstrap them without a
data cold-start?** and **(2) what method analyses each thing — is everything an
LLM job, and where (if anywhere) do classical methods like gradient boosting or
genetic algorithms fit?**

Key facts: STRATZ/OpenDota have already parsed every public match and expose
bracket-specific aggregates. Benchmarks are **bracket-relative** (a Legend carry
is judged vs Legend carries, not Immortals). Coaching analysis is mostly
*comparison-to-distribution*, not optimisation.

## Decision

### Benchmark sourcing (no cold-start)
Three distinct data needs, three strategies:
- **(A) User's own match data — fetch on demand** when a report is requested. No
  pre-collection; zero cold-start.
- **(B) Benchmarks (L1 truth) — reuse vendor aggregates first.** Use STRATZ/
  OpenDota bracket-specific stats/percentiles directly (verify exact fields via
  `stratz-schema-explorer`). Build our **own** aggregation pipeline **only** where
  vendor aggregates fall short — and then sample **representatively by bracket**
  (thousands of matches across roles/heroes), **not a handful of top players**.
  A few Immortals would measure "what Immortals do", which is the *wrong yardstick*
  for an Archon. An optional *aspirational* layer ("what players who climb out of
  your bracket do more of") sits on top of the bracket baseline — it is not the
  baseline.
- **(C) Golden set (eval, ADR-0004) — top players/coaches as annotators**, not as
  a statistical population. ~50–100 curated matches with expert-annotated ideal
  findings/advice.

So MVP has **effectively no data cold-start**: we ride vendor aggregates. We do
not stand up a data-collection operation we don't need.

### Analysis-method stack (right tool per subtask — not "everything via LLM")
- **Grounding / benchmarking (the bulk):** descriptive statistics + percentiles
  vs the bracket distribution. No LLM, no ML, no GA. Cheap, fast, cacheable,
  explainable.
- **Event / pattern detection** (deaths to repeated ganks, late item timings):
  rules + temporal heuristics. Explainability matters for trust; ML only later if
  needed.
- **Prioritisation / "biggest lever" / contribution:** this is where **ML earns
  its place** over raw stats — a **gradient-boosting (XGBoost-class) win-
  probability model** on match features tells us which behaviours most move win
  probability *in the player's bracket*. This drives L3 prioritisation. (Same
  family of approach as STRATZ's IMP and the published Dota skill-prediction work.)
- **Narrative:** LLM, constrained to the computed findings (ADR-0004) — it writes,
  it doesn't author.

### Genetic algorithms — scoped, optional, Phase 2+
GA is an optimisation/search metaheuristic. It fits **only** combinatorial search
problems with a fitness function — in our product, that's **draft optimisation**
(pick/ban space, fitness = predicted win prob / synergy / counter coverage) and
possibly build/item optimisation. Even there, a **trained win-prob scorer +
greedy/beam search is usually as good and simpler**, and ML draft models already
exist (STRATZ, Dota Coach AI). For the **core coaching analysis** ("what went
wrong"), GA is the wrong tool — that's comparison-to-distribution, not search.

## Alternatives considered
- **Collect our own match corpus from top players to build benchmarks.** Wrong
  population (not bracket-relative), expensive, cold-start, and duplicates vendor
  aggregates. Rejected.
- **Run everything through the LLM.** Unreliable, un-testable, expensive, slow.
  Rejected (see ADR-0004).
- **GA as a core analysis engine.** Mis-applied — coaching analysis isn't a search
  problem. GA reserved for optional combinatorial draft/build search, and even
  then a learned scorer + search is tried first.

## Consequences
- Positive: no data cold-start; cheap/explainable core; ML only where it adds
  real lift (prioritisation); LLM cost bounded; methods match problems.
- Negative: a gradient-boosting impact model needs training data + maintenance
  (defer until prioritisation quality demands it; MVP can prioritise by raw
  bracket-delta magnitude first).
- **MVP shape:** start with stats + bracket benchmarks (vendor aggregates) + a few
  rule-based event detectors and delta-magnitude prioritisation. Add the
  gradient-boosting impact model when better prioritisation is needed. Don't touch
  GA until the draft trainer needs combinatorial search — and try a learned
  scorer + search first.
- Revisit when: vendor aggregates prove insufficient (build own sampler), or
  prioritisation/draft quality demands ML/GA respectively.

## Addendum (2026-07-04): benchmark granularity is bracket-PAIR, not per-medal

Live verification (SPEC-0002 live run, `verify:live`) found STRATZ `heroStats`
aggregates only accept `RankBracketBasicEnum` — four paired brackets
(Herald+Guardian, Crusader+Archon, Legend+Ancient, Divine+Immortal), not our
eight-medal `Bracket`; they also carry **no per-minute gold/XP**
(`goldPerMinute` is null upstream, no XPM field exists), so farm/XP benchmark
comparisons degrade to omission. `packages/dota-client` maps each medal to its
pair before querying, i.e. a Legend player is benchmarked against the
Legend+Ancient pool. This **narrows, not reverses** the "bracket-relative"
decision above — "a Legend carry vs Legend carries" reads in practice as "vs
the Legend+Ancient pool". Revisit via the existing rejected-alternative path
(own representative-sampling pipeline) if per-medal granularity or per-minute
farm benchmarks become a product requirement; `positionIds` (role-filtered
aggregates) exists upstream and is the cheapest next improvement.
