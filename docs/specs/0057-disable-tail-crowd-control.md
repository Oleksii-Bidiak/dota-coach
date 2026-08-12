# Spec: the 9.6% disable tail against the big-fight confound — measure who it blames

- **Status:** approved (founder, 2026-08-12 — shortlist top-3)
- **Owner:** founder
- **Related:** SPEC-0049 (the length measurement that found the tail and
  named its own debt: «конфаунд "велика бійка" НЕ міряний»), the 2026-08-12
  sitting protocol (Q1 of the SPEC-0049 block — the confound explained),
  `.claude/rules/analysis-quality.md` (conservative triggers; relative
  beats absolute), `docs/PRODUCT.md` story W1.

## Problem / why

SPEC-0049 measured: 9.6% of deaths carry ≥5 s of disable in their last 10 s
(median 2.0 s) and called the tail «можна вчити». The claim is unproven
until the confound is controlled: a chain of control from three heroes
measures the ENEMY TEAM's coordination and the draft's disable weight, not
the victim's mistake. A detector built on the uncontrolled tail would blame
players for being focused — the confidently-wrong counterfactual
analysis-quality exists to prevent. This spec buys the verdict, not a
detector.

## Scope

- **In scope:** the conditioned re-measurement (§B), the bracket-relative
  read (§C), and a written verdict against pre-registered outcomes (§D).
- **Out of scope:** any detector, any insight, any UI — a follow-up spec is
  licensed ONLY by outcome (ii) of §D.

## Behaviour (the contract)

### §A Facts already measured — do not re-derive

1. SPEC-0049's published numbers: presence 75.4%; tail 9.6% of deaths with
   ≥5 s disable in the last 10 s; median 2.0 s; add→remove pairing proven
   by the 0.000 s identity on 8,469 intervals; BKB residue 21 deaths = 1.4%
   of 1,474. Its denominators are the ones to reuse — a changed denominator
   is a changed question.
2. Positions are banked at 1 Hz per alive hero on the SAME parses that
   carry the modifier stream (one `ParsedReplay`, one door).
3. The corpus now spans four public rank bands plus the account cohort
   (SPEC-0052 wave), so a per-band read has data.

### §B Crowd, measured without a new constant

For every death in SPEC-0049's tail population (and, as the control group,
every non-tail death with modifier coverage): count ENEMY heroes co-present
with the victim at the death-time position sample.

- Primary crowd measure — **region co-presence**: enemies whose sample at
  death time falls in the SAME `regionAt` region as the victim. This reuses
  the shipped region vocabulary and introduces NO new threshold (the
  analysis-quality category-3 obligation is paid by construction).
- Sensitivity check — radius 16 grid units (the proximity model SPEC-0030
  measured and REJECTED for gifted-space; used here ONLY as a sensitivity
  column, labeled as the rejected model, never as the primary).
- A death whose position sample is missing at death time is COUNTED and
  excluded honestly (the SPEC-0027 completeness rule), never imputed.

Report, for tail vs non-tail deaths: the crowd distribution {0–1, 2, 3+}
co-present enemies, plus disable-seconds by crowd bucket.

### §C The relative read

Tail share (≥5 s in last 10 s) **per rank band**, with sample sizes beside
every cell (windows rule). The question it answers: does the tail shrink as
bracket rises? A tail that is flat across brackets is a property of Dota's
fights, not of skill — and no detector may be built on it regardless of §B.

### §D Pre-registered outcomes — decided before the numbers exist

- **(i) Teamfight verdict.** ≥70% of tail deaths sit in the 3+ bucket AND
  the ≤1 bucket holds <15% → the tail measures enemy coordination. Verdict:
  no detector, ever, from this framing; EVENT-SOURCES and the SPEC-0049
  report get the closure note.
- **(ii) Solo-catch candidate.** ≥30% of tail deaths sit in the ≤1 bucket →
  «пійманий соло під повний ланцюг» exists as a population. A FOLLOW-UP
  spec may then design a teaching source, bracket-relative, with its own
  gates — this spec still ships nothing.
- **(iii) Neither.** The middle ground is a recorded «не розділилось» —
  named, numbered, and left; not massaged toward (i) or (ii).

The thresholds above are pre-registered decision rules (the kill-rule
discipline of SPEC-0045 §C), fixed here so the data cannot pick them.

## Acceptance criteria (testable)

- [ ] Offline probe, 0 vendor calls, over the SPEC-0049 population with its
      denominators reproduced first (the control that must match before
      anything new is claimed: 9.6% and 1,474 reprint or the run stops).
- [ ] Crowd distributions printed for tail and non-tail, both crowd
      measures, missing-sample count stated.
- [ ] Per-band tail table with sample sizes (§C).
- [ ] §D verdict stated against the pre-registered numbers, one of
      (i)/(ii)/(iii), in the spec and in BACKLOG.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green;
      `pnpm report:candidates` delta ZERO (nothing user-facing changed).

## Fair-play check

Green — post-match banked replay data; measurement only.

## Data & dependencies

Banked modifiers + positions (same parses); `regionAt` from
`packages/core`. No migration, no new banking.

## Non-goals / future

The detector itself (outcome (ii)'s follow-up spec, if earned); death
attribution beyond disables; any live surface.
