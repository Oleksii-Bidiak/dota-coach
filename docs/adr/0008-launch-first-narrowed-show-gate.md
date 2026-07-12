# 0008. Launch-first: show gate narrowed to per-insight quality

- **Status:** accepted
- **Date:** 2026-07-12
- **Deciders:** founder
- **Related:** SPEC-0003 (the show gate this narrows), SPEC-0004
  (dogfood-until-gate), SPEC-0005/0006 (the pre-beta critical path),
  `.claude/rules/analysis-quality.md`, `docs/business/GO-TO-MARKET.md` §7

## Context

The founder decision of 2026-07-05 («урок або мовчання» + dogfood until the
quality gate passes) was recorded in SPEC-0003 as a **product-wide show
gate**: nobody outside the founder sees the product until `pnpm eval` passes
on the full golden set (15–20 cases). A premortem (2026-07-12) identified
this as the top failure risk for the whole venture: with deploy sitting in
P2 and zero distribution steps planned, the product could spend months —
its entire runway — without a single external feedback signal.

The quality bar itself is not in question: a confidently wrong prescription
destroys trust faster than an obvious correct fact. But the bar guards
_insights_, and as written it was guarding _the product_. Observation-only
reports (facts + numbers, zero advice) are honest by design under SPEC-0003
— there is nothing dishonest to hide from testers.

## Decision

**Gate per insight, not per showing.** «Урок або мовчання» stays machine-
enforced on every report (`validateReportLessonGate` + eval hard-fails),
unchanged. The first external showing (closed beta, 5–10 testers) is
unblocked when all of:

1. SPEC-0003 validation is active on every generated report;
2. `pnpm eval` is green on the **current** frozen set — target ≥10 cases
   before beta (15–20 remains the quality goal, no longer the show blocker);
3. SPEC-0003 + SPEC-0005 (§1 death attribution, §3 higher-bracket
   comparison) + SPEC-0006 (progress tracking) are shipped;
4. the app is deployed with minimal instrumentation (activation,
   return-within-48h, focus set/held) and a feedback channel.

Implementation order: **0003 → deathEvents verify → 0005 (§1, §3) → 0006 →
deploy → closed beta** (ROADMAP Phase 1.5). SPEC-0004 runs cohort (a)
(founder history) in the background; cohorts (b)/(c) and SPEC-0005 §2/§4
land after the beta starts.

## Alternatives considered

- **Keep the full gate** (show nobody until 15–20 golden cases pass) —
  strongest possible first impression, but months without market contact,
  compounded by solo-founder velocity risk. The premortem's most likely
  death. Rejected.
- **Drop the gate entirely** (deploy v1b as-is, today) — fastest market
  contact, but first impressions land on pre-gate reports with exactly the
  banal-advice class of output the founder said would make _them_ close the
  service. Rejected.

## Consequences

- Positive: external feedback within weeks, not months; the show date
  becomes a function of a small, shippable critical path; the per-insight
  bar is unchanged, so nothing shown is dishonest.
- Trade-offs: first testers may see observation-heavy («quiet») reports —
  accepted deliberately in exchange for early feedback; golden-set growth
  continues in parallel; tester recruiting is founder work tracked outside
  the code-only BACKLOG.
- Revisit when: closed-beta feedback says observation-only reports feel
  empty (trigger to pull SPEC-0005 §2 matchup cards forward), or the frozen
  set reaches 15–20 cases (the original bar, now a milestone).
