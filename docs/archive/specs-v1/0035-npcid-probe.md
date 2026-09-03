> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0035 — npcId probe (the last csEvents ban)

- **Status:** approved — founder sitting 2026-08-03, as written (authored
  2026-08-03). Unblocks v2.1. **PROBE COMPLETE 2026-08-04 — the gate FAILS
  and the ban STAYS (branch A), but the identity question underneath it
  answers YES on evidence the gate does not read.** Report at the end of this
  file; one Founder-queue question raised, the rule NOT edited.
- **Owner:** founder
- **Related:** SPEC-0027 (the ban's origin — «probe before any detector
  consumes»), SPEC-0030 (settled the `attacker` half over 255,537 events),
  SPEC-0029 (region geometry = the independent signal), ADR-0015 (invented
  meanings rot silently — the rule this probe exists to obey).

## Problem / why

`csEvents.npcId` is the one playback field still banned
(`packages/core/src/domain/playback.ts:18-33`): small ints of unknown
meaning. No decode table exists anywhere in the repo and no in-repo source
can supply one (the mechanics snapshot holds hero abilities + items only).
Consuming it without a probe would put an invented meaning into evidence —
the exact failure ADR-0015 documents. The ban is documentary, not
mechanical, so the longer it stands unprobed the likelier a future session
trips over it.

## Scope

- In scope: one offline probe over the corpus + golden captures (0 vendor
  calls, spaceProbe template) answering «що таке ці ints» to the COARSE
  class level; the unlock-or-keep-ban edit that follows.
- Out of scope: a full creep-type decode table; any detector consuming
  npcId; deny detection or any new insight — this spec produces knowledge
  and a lifted-or-confirmed ban, nothing user-facing.

## Behaviour (the contract)

### The decisive question first: index or identity?

The cheapest fatal outcome: the ints are per-match ENTITY INDEXES, not
creep-type identities. Test H0 before anything else — for the ints that
recur across matches, compare each int's per-match profile (median gold,
median xp, lane-vs-jungle region share). If the same int's profile is
inconsistent across matches (agreement below the thresholds set below),
the ints carry no cross-match meaning ⇒ **the ban stays**, the probe ends,
and the report says so with the numbers. Nothing else is worth measuring
past a failed H0.

### If H0 holds — coarse-class verification (lane / neutral / siege)

Ground truth without a table = correlation against INDEPENDENT signals the
repo has already verified:

1. **Geometry (SPEC-0029 regions, imported never re-declared):** lane-creep
   kills happen overwhelmingly in lane bands; neutral kills in jungle
   regions. Per npcId: region-class share.
2. **Bounty distributions:** per npcId, the gold/xp value distributions —
   used as CLUSTERS (separation between id groups), never as hardcoded
   bounty constants (patch-volatile numbers stay out of code — the probe
   report may name today's medians as observations).
3. **Cadence:** lane-creep ids should show wave periodicity; neutral ids
   should correlate with camp respawn patterns; volume should be dominated
   by a small lane-id set.

Classification rule (fixed here): an npcId is VERIFIED as class X when ≥95%
of its events sit in X-consistent regions AND its per-match profile
agreement (H0) is ≥95% across every match where it appears ≥10 times. Ids
below either bar stay UNCLASSIFIED — and an unclassified id in a consumer
is a bug, same posture as an unresolvable `dependsOn` ref.

- **Inputs:** `match_playback` rows (131+ covered matches) + 9 golden
  captures; `matches.raw` for cross-checks. **Outputs:** a committed probe
  report — H0 verdict, the id→class table with per-id event counts and
  agreement percentages, the unclassified remainder, and one paragraph
  answering «what does npcId buy that region geometry does not already
  give» (possibly: nothing yet — a legitimate finding that still lifts the
  ban for future consumers). **Errors:** ids seen in one match only are
  reported but never classified (no cross-match evidence). **Edge cases:**
  events with absent gold/xp (~7%, known) enter the geometry/cadence signals
  only.

### The unlock (or the re-confirmation)

- H0 fails or classes stay unverified ⇒ the ban text in `playback.ts` gains
  the probe date + numbers («probed 2026-XX, H0 failed at NN%») — a
  confirmed ban is stronger than an unprobed one.
- Classes verified ⇒ the ban is narrowed in place: verified classes become
  consumable THROUGH a core helper (`csEventClass(npcId)` — one home for
  the mapping, fixture-tested), everything else stays banned; SPEC-0027,
  SPEC-0030 non-goals, SKILL-CATALOG rows and `playback.ts` updated in the
  same commit.

## Acceptance criteria (testable)

- [x] The probe report exists (committed) with the H0 verdict stated first,
      with numbers, before any classification is shown. ✅ 2026-08-04: the
      report below opens on the gate verdict (3 ids, 0.2% of events) and the
      identity evidence; Table 1 comes after it.
- [x] Every classified id shows its event count, region-share, and
      cross-match agreement; every threshold in the rule above is applied
      as written (95/95/≥10) — no silent loosening. ✅ 2026-08-04: **nothing
      classified**, so the clause is satisfied vacuously — but the per-id
      table prints all three figures for the top ids anyway, and the 95/95/≥10
      bars are in code as `MIN_PROFILE_AGREEMENT` / `MIN_REGION_SHARE` /
      `MIN_EVENTS_PER_MATCH` with this spec quoted in each TSDoc.
- [x] Region geometry is imported from `regions.ts`; grep proves no
      re-declared band constants in the probe. ✅ 2026-08-04: `regionAt` and
      `isLaneRegion` imported from `@dotacoach/core`;
      `grep -nE "LANE_CORRIDOR_WIDTH|MID_HALF_WIDTH|BASE_DEPTH|MAP_COORD_" apps/api/src/scripts/npcIdProbe.ts`
      is empty.
- [x] The `playback.ts` ban comment is updated with the probe's date and
      outcome — in BOTH outcomes. ✅ 2026-08-04: branch A taken; the ban now
      carries the date, the gate numbers and the reason it is not evidence of
      meaninglessness.
- [x] If unlocked: `csEventClass` ships with fixtures… — **not unlocked
      2026-08-04, UNLOCKED 2026-08-05 by SPEC-0037 §F.**
      _[The 2026-08-04 verdict was: no id cleared this spec's gate, so no helper
      ships. It stands as written — nothing here was re-run and nothing here was
      wrong. What changed is the SOURCE. This spec could only compare an id's
      statistics against other ids' statistics, which is why its gate failed on
      bounty tracking match duration; §F reads the unit's NAME off the replay's
      own combat log, so identity is no longer inferred from behaviour at all.
      That is the "external decode table or amended H0" this spec's queue question
      named as the unlock path — and it arrived as neither, because Valve's own
      file turned out to be the external source.
      `csEventClass(npcId)` now ships in `packages/core/src/domain/`, fixture-
      tested per class, from a generated table that states its own coverage. The
      ban is lifted ONLY for ids in that table; the rest still return `undefined`,
      and the grep pin that no detector consumes raw `npcId` is unchanged.]_
- [x] 0 vendor calls (offline client refuses; the probe prints the line).
      ✅ 2026-08-04: no client is constructed at all; the probe's last line is
      `0 vendor calls made (no client is constructed).`

## Fair-play check

Green. Offline analysis of already-captured playback of finished matches;
no live path, no game contact, nothing user-facing ships at all.

## Data & dependencies

`match_playback` + golden `.playback.json` files; `regions.ts` (SPEC-0029);
the spaceProbe offline-harness pattern (`apps/api/src/scripts/spaceProbe.ts`)
as the template. No DB changes, no new deps.

## Non-goals / future

A full creep-type table (names per int) — needs an external source the repo
deliberately does not trust unverified. Deny events, ward-kill events, any
new detector — separate specs once a consumer exists. Re-running the probe
after major patches — only if a consumer ships (an unconsumed mapping that
drifts harms nobody; the helper's fixtures catch it the day one appears).

## Probe report — npcId (2026-08-04)

Run: `pnpm --filter @dotacoach/api probe:npcid -- --top 22`
(`apps/api/src/scripts/npcIdProbe.ts`, commit `5b129f5`). Population: 145
`match_playback` rows joined to the `matches` cache, **283,009 csEvents**
pooled across all ten players per match, plus the nine golden captures
(18,121 events). **0 vendor calls** — no client is constructed.

### The H0 verdict, first, with numbers

**The spec's gate FAILS. The question underneath it does not.** Those are two
findings, and collapsing them into one would be the dishonesty this probe
exists to prevent, in either direction.

**The gate, applied exactly as written** (agreement ≥95% over an id's
≥10-event matches, admitted only if it clears the bar at every swept point).
The spec fixes 95/95/≥10 but leaves the implementation two unavoidable
choices — the tolerance at which two profiles count as "the same", and the
median convention for even-length samples — so **both are swept, 4 × 2 = 8
points**, and neither is picked. Rows below are the lower-median half:

| Tolerance                           | ids judged | pass ≥95%  | events they carry |
| ----------------------------------- | ---------- | ---------- | ----------------- |
| strict — gold/xp ±5, lane ±10pp     | 90         | 4 (4.4%)   | 0.3%              |
| medium — gold/xp ±10%, lane ±10pp   | 90         | 3 (3.3%)   | 0.2%              |
| loose — gold/xp ±20%, lane ±20pp    | 90         | 6 (6.7%)   | 0.9%              |
| coarsest — lane-vs-jungle side only | 90         | 54 (60.0%) | 68.9%             |

Admitted at **every** point: **3 ids carrying 0.2% of all events**. 51 ids
pass somewhere and fail elsewhere — their membership is a function of a
choice the spec never fixed, so they stay UNCLASSIFIED by construction
rather than by a pick. That is not a base to classify from: **the gate
fails.**

**The invariance rule earned its keep, and this is worth recording.** The
median convention was not in the sweep at first — it looked like a style nit.
Swapping it alone (lower-middle vs upper-middle element for even samples)
moved the sweep to 7/7/8/54 passing ids and the CLASSIFIED count **from 0 to
2**. A verdict that turns on an arbitrary tie-break is not a verdict, so the
convention joined the sweep rather than getting picked, and under all 8
points the classified count is 0 again. Had the probe simply chosen the other
convention up front, it would have shipped a two-entry `csEventClass` table
built on a coin flip — precisely the invented meaning ADR-0015 is about.

**The identity question answers the other way, on evidence the gate does not
read:**

| Signature                                                                       | Measured                                           | An entity index would give                                                  |
| ------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------- |
| size of the id space                                                            | **154** ids over 145 matches                       | thousands                                                                   |
| distinct ids per match                                                          | p25 74 · p50 **80** · p75 85 · max 101             | ~one per creep spawned                                                      |
| ids seen in ≥2 matches                                                          | **150/154 (97.4%)**, carrying **100.0%** of events | near zero                                                                   |
| ids carrying exactly ONE value of `isCreep`/`isNeutral`/`isAncient` corpus-wide | **150/150 (100.0%)**, 100.0% of events             | impossible — two matches would eventually disagree about what entity #N was |

The last row is the decisive one and it needs **no threshold at all**: exact
constancy, 0% or 100%. An int that means "entity #N in this match" cannot be
a creep in all 145 matches and never once a neutral.

**The two readings reconcile, and the mechanism is measured rather than
asserted.** Per-match median gold tracks match DURATION:

| npcId | matches | Pearson r (median gold vs duration) | median gold range |
| ----- | ------- | ----------------------------------- | ----------------- |
| 10    | 145     | 0.848                               | 37–42             |
| 13    | 145     | 0.812                               | 37–42             |
| 4     | 145     | 0.748                               | 49–58             |
| 7     | 145     | 0.674                               | 48–62             |
| 75    | 142     | 0.735                               | 9–14              |
| 97    | 141     | 0.826                               | 13–24             |

That is how Dota creep bounty works — it scales with game time. So the whole
per-match spread on id 10 is **five gold**, moving with match length at
r = 0.85. Split by dimension, the bundled verdict's failure localises:

| Tolerance | gold passes   | xp passes     | lane-share passes |
| --------- | ------------- | ------------- | ----------------- |
| strict    | 73/90 (81.1%) | 4/89 (4.5%)   | 25/90 (27.8%)     |
| loose     | 71/90 (78.9%) | 10/89 (11.2%) | 41/90 (45.6%)     |

**The bundled gate is penalising time-varying stats, not an unstable
identity.**

### Coarse-class verification: nothing classified

Of the 3 admitted ids, **0** clear the ≥95% region-share bar — lane 0,
neutral 0, unclassified 3. The verdict is invariant to how base-region events
are read (0 ids change verdict when bases are excluded), so that sub-choice
never mattered.

Worth recording for whoever revisits this: the region bar would separate the
classes cleanly **if** the agreement gate let the high-volume ids through.
Lane-creep ids sit at 96.7–98.4% lane (10, 13, 4, 7, 842, 845, 14, 11, 15) —
above the 95% bar. Neutral ids sit at 50.0–72.0% jungle — **below** it,
because `LANE_CORRIDOR_WIDTH = 28` deliberately catches camps adjacent to
lanes (`regions.ts` says so in as many words). So geometry alone verifies
lane ids and cannot verify neutral ones. **SIEGE is not separable by geometry
at all** — siege creeps walk the lane corridors.

Cadence corroborates without verifying: the top-5 ids carry 51.6% of all
events (the small-dominant-set signature of lane creeps), ids 10/13 fire
every ~2 s, 4/7 every ~12 s, 842/845 every ~41 s.

Table 3 (`lastHits` cross-check) printed **INAPPLICABLE**, not 0.00 — with no
verified lane set there is nothing to divide by, and a zero would read as a
measurement.

### The nine golden captures

All nine readable, 18,121 events, 118 distinct ids — and **118/118 (100.0%)
are also corpus ids**. The id space is shared across matches, not minted per
capture: another identity signature, on an independent 17×-smaller sample.
The gate verdict reproduces (7/49 pass at strict, 30/49 at coarsest).

### What npcId buys over what is already consumable — the honest answer: nothing yet

This was the paragraph the spec asked for, and the measurement is blunt.
Every lane id is `isNeutral: false` in 100.0% of its events; every neutral id
is `isNeutral: true` in 100.0% of its events. **`isNeutral` already gives the
lane/neutral split perfectly, on every event, under no ban.** Region geometry
already says where. So the split npcId would unlock is one a detector can
have today without it — and the split it might add (siege, ancient tiers,
per-camp identity) is exactly the one geometry cannot verify.

That is a legitimate finding, and it is the strongest argument for leaving
the ban in place: there is no consumer to serve.

### Outcome: branch A — the ban stays, and becomes a probed ban

Per §The unlock, «classes stay unverified ⇒ the ban text gains the probe date

- numbers». Landed in `packages/core/src/domain/playback.ts`. **The
  classification rule was NOT edited** — a rule rewritten to fit its first
  result is not a rule (`.claude/rules/analysis-quality.md`).

### Founder-queue question this probe raises

> **SPEC-0035 H0 — should the agreement test drop its bounty dimensions?**
> Median gold/xp move with match duration (r 0.61–0.85, whole spread ~5 gold
> on the highest-volume id), which is how creep bounty works. The bundled
> test therefore fails on ids whose identity is otherwise constant across 145
> matches (id 10: 97.8% lane, 100% `isCreep`, every match). Options: (a)
> leave the spec as written — the ban stays and the finding stands; (b) amend
> H0 to geometry + payload-boolean constancy, re-run, and classify. Note that
> (b) buys nothing today: `isNeutral` already provides the only split
> geometry can verify. Recommend (a) unless a consumer appears.

**ANSWERED 2026-08-10, at the combined walkthrough: (a) — leave the spec as
written.** The ban stays, the finding stands, the gate stays FAILED in the
record, and the test keeps its bounty dimensions. Taken immediately after the
founder was walked through why the cheap fix was refused in the first place, so
it rests on the reasoning rather than on the recommendation: choosing a test's
terms after seeing which terms give the wanted answer destroys the evidence
value of both the old number and the new one, and a test that measures
something real but not the intended thing should have its conclusions narrowed,
not its dimensions deleted. Reopens when a consumer exists — or becomes moot if
SPEC-0037 §F's class-name decode answers the underlying question from Valve's
own data, as the backlog note already anticipated.
