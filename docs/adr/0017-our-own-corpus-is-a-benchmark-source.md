# 0017. Our own corpus becomes a second benchmark source, alongside STRATZ

- **Status:** accepted
- **Date:** 2026-08-06
- **Deciders:** founder

## Context

Every comparison the product makes today comes from **STRATZ**: `HeroBenchmark`
is a vendor aggregate per (hero, bracket pair), cached with `fetched_at`
(ADR-0006, ADR-0014). That single source is why
`.claude/rules/analysis-quality.md` can hold its strongest rule — _prefer a
comparison to a threshold, because a comparison does not rot_ — as a practical
rule and not an aspiration.

SPEC-0039 shipped the first finding the vendor cannot serve at all: the lane
ranged-creep duel reads **denies** and Valve's own unit names out of a parsed
replay, and STRATZ `csEvents` carry neither. That bought a real teaching
source and immediately cost the rule: with no vendor aggregate to compare
against, the trigger had to be a **calibrated threshold** (`DUEL_LOST_GAP =
-6`, category 3), and the file says plainly that every hardcoded number spends
some of the engine's patch resilience.

There is no vendor to ask. No public API exposes "how often does a Divine
player lose the ranged creep to their lane opponent", because nobody else
extracts it. The only body of data that can answer it is the one we already
have: 521 in-window public-cohort replays sampled per rank band
(`corpus:ingest --public`), whose cohort names — `public:HERALD_GUARDIAN`,
`public:CRUSADER_ARCHON`, `public:LEGEND_ANCIENT`, `public:DIVINE` — are
already exactly the bracket PAIRS the vendor benchmarks use.

This is hard to reverse in a specific way: once a shipped finding compares a
player against our own numbers, those numbers become a contract with users,
and every later question about them ("is my bracket sample big enough?", "was
this before the patch?") lands on us rather than on a vendor.

## Decision

**We will treat our own parsed corpus as a benchmark source for metrics no
vendor produces, keyed by bracket pair, and hold it to the same standards we
hold a vendor aggregate to.**

Concretely:

1. It applies **only** where no vendor aggregate exists. Anywhere STRATZ has
   the number, STRATZ stays the source — we do not build a parallel authority
   for last hits, GPM or deaths.
2. Every derived benchmark **ships its sample size** and is refused below a
   stated minimum, rather than shipped thin. A comparison whose `n` we hide is
   worse than the threshold it replaced.
3. It is **generated, never hand-written** — a script recomputes it from the
   corpus and writes a file marked as generated, the way
   `csEventClassTable.ts` already is for the npcId decode.
4. The absolute thresholds stay in the code as a **fallback** for an unknown
   bracket or a thin sample, keeping their calibration comments. The rules
   call a fallback ladder "category 3 in disguise", so it is named as one
   rather than treated as a neutral default.
5. It carries the **dating problem the vendor's does** (ADR-0014): our corpus
   also spans patches and cannot be patch-scoped, so a regenerated table
   states when it was built.

**What "adopt the vendor lane" actually covers, stated precisely because the
first draft of this ADR said "everywhere" and shipped something narrower.**
The seam is `laneOf` / `isLaneCore`, and the consumers switched to it are lane
PAIRING — `laneOpponentOf`, and through it `laning.lane-cs-diff` and the
duel. `attributeDeaths` (SPEC-0005 §1) and `rotationKills` (SPEC-0019) still
read `assignedLane` directly, deliberately: their thresholds were calibrated
against the role-derived lane on a corpus that no longer exists to re-measure,
and a 99.8%-agreement field is not a reason to silently re-base a shipped
calibration. Switching them is a separate, measurable wave.

## Alternatives considered

- **Keep the calibrated threshold.** Cheapest, and honest as far as it goes —
  the constant does carry its measured fire rate. But it rots exactly as the
  rules describe: a patch that changes ranged-creep timings moves the player's
  number and leaves `-6` where it was, and nothing in the code would notice.
- **Ask a vendor.** There is nothing to ask. The metric depends on denies and
  on per-second positions at the moment of a creep death; no public API
  exposes either, which is the whole reason the parser exists (ADR-0016).
- **Compare a player against their own history instead of a bracket.** The
  rules explicitly allow this and it needs no new source. Rejected as the
  primary answer for a reason the corpus already measured: it cannot say
  whether a habit is _bad_, only whether it changed, and a player whose lane
  has always been poor would be told they are consistent. Kept as a future
  addition, not a replacement.
- **Compute per report from the database instead of a generated table.**
  Would stay fresh automatically, but `packages/core` may do no I/O
  (`.claude/rules/core-portability.md`) and a per-report sweep over hundreds of
  matches to answer one question is work nobody asked for. Revisit if the
  table's staleness ever shows up in a measurement.

## Consequences

- **Positive:** the duel's trigger becomes a comparison against the player's
  own bracket — category 1 in the analysis rules, which self-normalises across
  patches. It also makes every future parser-only metric answerable the same
  way instead of each one inventing its own constant.
- **Positive:** the public cohorts stop being ingest-only ballast and start
  paying for the disk they occupy.
- **Negative:** we now own a benchmark's correctness. A sampling mistake shows
  up as confidently wrong coaching, and there is no vendor to blame or to
  cross-check against — which is why the sample size is a shipped field and
  not a footnote.
- **Negative:** the table is a snapshot and goes stale as the corpus grows;
  regenerating it is a manual step, and nothing yet forces it.
- **Trade-off accepted knowingly:** the corpus is small next to a vendor's.
  Four bracket pairs of a few hundred duels each is enough for a quartile and
  not enough for a tail, so the design compares against quartiles only.
- **Revisit when:** a bracket pair's sample stops meeting the minimum after a
  window rolls; or the first paying users make per-account history a better
  reference than a bracket; or a vendor ever exposes deny-level data, at which
  point rule 1 above sends us back to them.
