# 0004. What counts as valid coaching advice (grounding) + how we measure quality

- **Status:** accepted
- **Date:** 2026-06-27
- **Deciders:** founder
- **Related:** SPEC-0001, ADR-0002 (LLM port), skills `coach-report`, `dota-domain`

## Context

Coaching is judgment, not statistics. "Your GPM is 450" is a fact; "you should
have pushed the wave and rotated mid at 8:00" is a claim that can be right or
wrong depending on context. So: **what makes a piece of advice valid, and where
is the source of truth?** There is **no single oracle** for "correct Dota
advice" — Dota is too contextual, and an LLM's own Dota opinions are unreliable
and go stale every patch. We must define validity structurally, or the product's
core promise (trustworthy coaching) is unfounded.

## Decision

### 1. Validity is layered (source of truth, strongest → weakest)

- **L0 — Factual consistency (hard floor).** No claim may contradict the match
  data. No invented numbers or events. Automatically checkable.
- **L1 — Empirical, bracket-relative grounding (primary truth).** Advice targets
  a behaviour where the player measurably deviates from the _win-correlated /
  higher-bracket distribution_ in their context (bracket × role × hero ×
  matchup). Source: aggregate data (STRATZ/OpenDota over millions of matches).
  Valid advice = following it moves a measurable behaviour toward the
  higher-win distribution for the player's context. This is _derived_, not opined.
- **L2 — Domain heuristics (the "why").** A curated, **patch-versioned**
  knowledge base of established principles (vision before objectives, itemize vs
  the enemy's damage type, wave control). Translates the L1 delta into human
  coaching language. Guidance, not law — context-dependent.
- **L3 — Prioritisation / causal relevance.** Address the _biggest lever_, not a
  random true fact. "Fix your last hits" when the real problem is dying to ganks
  is _valid but useless_ — a failure. Rank findings by impact.
- **L4 — Actionability.** Specific, measurable, one focus. "Play better" is true
  and worthless.

### 2. The LLM writes; it does not author (structural guarantee)

Split the pipeline:

- **Deterministic analysis layer** (pure functions in `packages/core`): computes
  the _findings_ — phase split, metric deltas vs benchmark, tagged events,
  prioritised by impact. Fully testable, no LLM.
- **LLM narrative layer** (`LlmCoach` port): phrases ONLY the grounded findings
  (+ L2 KB explanations) into coaching language and one focus. It may not
  introduce facts or advice not present in the findings.

Result: validity is **structural** — the LLM is constrained to grounded findings,
hallucination risk drops, and output is testable. The source of truth is the
**aggregate data + the patch-versioned heuristics KB**, never the LLM's own Dota
knowledge.

### 3. How we measure quality (eval)

Distinguish _player metrics_ (input features) from _coach-output quality_
(eval — this section). Four tiers:

- **T1 Automated checks** (every output): groundedness (each claim maps to a
  computed finding), schema validity, benchmark-correctness (cited deltas ==
  computed deltas), fair-play classifier, actionability/specificity score,
  patch-validity.
- **T2 LLM-as-judge** (scaled): rubric scoring — correctness, relevance/
  prioritisation, actionability, clarity, tone, non-redundancy. Calibrate the
  judge against human labels. Used for regression-testing prompt/model changes.
- **T3 Expert review (gold standard):** a **golden set** of ~50–100 matches
  across brackets/roles with expert-annotated ideal findings + advice; small
  high-MMR panel rates samples / does blind A/B between prompt versions.
- **T4 Outcome (ultimate truth, slow):** does following advice help? Track
  focus-adherence → metric improvement next game (the progress feature provides
  this), ideally vs a control. Closes the loop; strongest validity proof + the
  marketing flywheel.
  Plus production signals: thumbs up/down per insight, which insights users act on.

## Alternatives considered

- **Let the LLM be the coach (author advice from its own knowledge).** Simplest,
  but unreliable, un-testable, patch-stale, and hallucination-prone. Rejected —
  it makes validity unprovable.
- **Pure statistics, no narrative.** Trustworthy but not coaching (the user asked
  for a coach, not a dashboard). Rejected — that's the existing stats sites.

## Consequences

- Positive: trustworthy by construction; testable; LLM de-risked; provider-
  swappable (local/Claude/BYOK) without changing what's _true_, only how it's
  phrased; clear path to an eval harness and a marketing-grade outcome metric.
- Negative: more upfront work (analysis layer + heuristics KB + golden set) than
  "just prompt an LLM"; the KB must be maintained per patch.
- **MVP bound (honesty):** API-level metrics + STRATZ event flags ground the MVP
  findings. Deep positional/temporal claims (exact gank reconstruction, rotation
  timing) need `.dem` parsing (Go/manta, Phase 2) — so we **do not give advice we
  can't ground yet**. The validity model defines what we're allowed to say.
- Revisit when: the heuristics KB grows enough to warrant its own format/tooling,
  or when local parsing unlocks deeper findings.

## Next

Build the eval harness + golden set as **SPEC-0002** before scaling prompts.

> **Addendum (2026-07-05):** the eval harness shipped under **SPEC-0001 v1b**,
> not SPEC-0002 as planned above — SPEC-0002 ended up covering period/cross-
> match analysis instead. T1 hard checks live in `eval/hardChecks.ts`
> (schema constraints, groundedness, banned phrases), T2 LLM-as-judge in
> `eval/judge.ts`, orchestrated by `eval/run.ts` (parity rule: the same
> `composeReport` pipeline production serves) and run via `pnpm eval`. No
> decision changed; only the vehicle spec did.
