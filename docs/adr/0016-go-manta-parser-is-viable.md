# 0016. The Go/manta parser is viable — and replays are the perishable half, not playback

- **Status:** accepted
- **Date:** 2026-08-04
- **Deciders:** founder

## Context

ADR-0013 §8 armed a probe rather than a parser: the durable path (local `.dem`
parsing) would only be built once measured, because the repo recorded
**nothing** about `.dem` acquisition — no salt source, no URL, no retention
window, no storage sizing — and "Valve keeps replays about two weeks" was
explicitly labelled folklore. SPEC-0033 fixed the method in advance: Stage 0
measures acquisition, Stage 1 parses one match and diffs it position-by-position
against `match_playback` for that same match, and the verdict follows a rule
written before any number existed (region agreement ≥ 99% AND P95 ≤ 18 grid
units — the tolerance defined by the CONSUMER, since every shipped tier-3
detector eats SPEC-0029 regions, never raw coordinates).

The probe fired on **2026-08-04 by founder decision**, ahead of the §8 "bites a
shipped detector" condition, to buy the acquisition numbers early. It spent
**14 of its 15 permitted vendor calls** and two sessions. All numbers below are
measured; the full tables live in SPEC-0033's two probe-report sections.

## Decision

**The Go/manta parser is viable. We adopt it as the durable tier-3 path**, and
the production service becomes the next spec's subject (not built here).

Four measured facts carry the decision:

1. **Acquisition works, but only actively.** Every passive salt route is dead:
   STRATZ exposes `replaySalt`/`clusterId` yet serves `replaySalt: null` even
   on matches it parsed itself, and OpenDota's `GET /api/replays` no longer
   exists (404). The one working route is **`POST /api/request/{id}` →
   `GET /api/matches/{id}`** — ~2 calls plus queue latency per match, returning
   the assembled `replay_url`. Salts are minted on demand, not stored for
   reading.
2. **The retention window is longer than folklore claimed, and it is the
   binding constraint.** Measured: HTTP 200 at 1 day and at 14 days, **502 at
   57 days**. So `.dem` files live **>14 and <57 days** — while STRATZ playback
   lives ~60. Valve's "gone" is a 502, not a 404.
3. **Fidelity is a match, once two constants are measured rather than
   derived.** On match 8925566573 (19,308 shared alive-seconds): pooled
   **P50 0.81, P95 1.20 grid units** — a 15× margin under the 18-unit rule —
   Pearson r 0.9998 on both axes, clock sweep won at Δ=0.
4. **The headline agreement number missed by 3.43 pp, and the miss is
   explained, not excused.** Region agreement measured **95.567%** against the
   ≥99% rule. The border decomposition says why: **interior agreement is
   99.904%**, while the 8.3% of seconds adjacent to a region border flip at
   47% — a coin toss — and **every disagreeing pair sits within 1.44 grid
   units**. Two samples of the same walk taken at different instants inside the
   same second straddle a line; that is sampling-phase noise in the ground
   truth, not parser error.

**Founder call, recorded as such:** GO **in substance**, NO-GO **by the letter**
of SPEC-0033's rule. The rule's own rationale — "manta can feed the same
detectors without recalibration" — is satisfied away from borders. The letter
of it is retained as written; this ADR is the deliberate, dated departure, not
a retroactive edit of the threshold (`.claude/rules/analysis-quality.md`: a
rising number bought by a weakened gate is the founding defect in disguise).

**Consequence for the rule's future use:** region agreement measured against
STRATZ playback **cannot exceed ~96% for any parser**, because the ceiling is a
property of the reference, not of the parser. A future GO rule must either
measure interior agreement separately or state the border tolerance explicitly.

## Alternatives considered

- **NO-GO by the letter** — defensible and cheap, and it was the recommendation
  the tool printed. Rejected because it would defer on a number whose deficit is
  fully explained by the ground truth's own sampling phase; re-running the same
  probe later would reproduce the same ~95.5% forever.
- **Loosen the 99% threshold in SPEC-0033 and declare a clean pass** — rejected
  outright. Editing a pre-registered gate after seeing the number is exactly the
  move the analysis-quality rule forbids; the honest form is a dated exception
  with its reasoning, which is this ADR.
- **Parse a second match before deciding** — the second downloaded replay
  (8905708764) has no `match_playback` row, so it cannot be diffed; a new
  candidate costs 2 more vendor calls and breaches the probe's own 15-call
  acceptance criterion. Deferred to the production spec, which will validate at
  corpus scale anyway.
- **Keep STRATZ playback as the only tier-3 source** — the status quo ADR-0013
  chose deliberately. Now falsified in one direction: playback is patchy inside
  its window (~75% on the golden set, 20% corpus-wide) while a parsed replay
  covers 100% of whatever was captured, and it carries the ~20 streams playback
  never requested.

## Consequences

- **Positive: coverage becomes a capture-cadence problem, not a vendor
  lottery.** Whatever we download, we can parse completely.
- **Positive: the fields ceiling lifts.** Creep waves, camp state and vision —
  the 🔴 rows in `docs/SKILL-CATALOG.md` — become reachable, since a `.dem`
  carries everything the game networked, not the five streams SPEC-0026 froze.
- **Negative, and it is the sharp one: the operator cadence must get FASTER,
  not slower.** Replays expire in under ~57 days versus playback's ~60, and
  they cannot be re-requested once gone. Any production design must acquire
  within days of the match, not weekly-ish.
- **Negative: storage is ~100× playback.** ≈56 MB compressed per match
  (≈92 MB unpacked) against ~800 KB of playback ⇒ **≈5.2 GB/month** at the
  founder's rate alone. The `.dem` must be treated as a transient artifact —
  download, parse, keep the derived output, delete — never a stored corpus.
  ADR-0006's store-once-immutable rule applies to what we DERIVE, not to the
  replay.
- **Negative: acquisition now depends on OpenDota's job queue**, a free
  third-party service, for a resource with a hard expiry. That is a
  single-point dependency ADR-0012 already warned about, now load-bearing.
- **Caveat that travels to the production spec: threshold-marginal findings are
  source-sensitive.** Running the three shipped finders on both playbacks gave
  18/30 byte-identical, 9 same-finding-with-evidence-shifted-≤4 s, and **3
  existence flips** (one rotation death lost, one gained, one space run gained)
  on cases sitting at a trigger boundary. Definitions and units transfer as-is;
  a single match's marginal finding does not. Corpus-scale fire-rate comparison
  belongs in the production spec, not in a claim made here.
- **The bridge stays.** `pnpm playback:capture` continues unchanged (ADR-0013
  §1's dual track): playback reaches ~60 days where replays do not, and
  SPEC-0036's entitlement capacity formula is built on its call arithmetic.
- **What the one match did NOT validate, and must not be assumed:** hero-slot
  resolution has branches the calibration match never exercised — no
  illusion-heavy hero, no Meepo/clones, no mid-game hero swap, and no pause
  (the clock's pause accounting is read straight off the wire but never fired).
  The 95.567%/99.904% numbers say nothing about those paths. The production
  spec must gate on them explicitly rather than inheriting this ADR's "viable"
  as coverage.
- **Follow-ups, with triggers:** (a) the production `services/replay-parser`
  service needs its own spec — invocation boundary, storage policy, the
  acquisition cadence above, and the unvalidated branches just named; (b)
  revisit if OpenDota's `POST /request` route disappears the way `/api/replays`
  did, which would return acquisition to zero known routes; (c) the retention
  window was bounded to (14, 57) days by three measurements — a ~4-week
  bisection costs 2 vendor calls whenever the production design needs the exact
  number.

> Supersedes nothing. Answers the trigger opened in ADR-0013 §8, whose
> follow-up note points here.
