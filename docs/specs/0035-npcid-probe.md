# Spec: 0035 — npcId probe (the last csEvents ban)

- **Status:** approved — founder sitting 2026-08-03, as written (authored
  2026-08-03). Unblocks v2.1.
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

- [ ] The probe report exists (committed) with the H0 verdict stated first,
      with numbers, before any classification is shown.
- [ ] Every classified id shows its event count, region-share, and
      cross-match agreement; every threshold in the rule above is applied
      as written (95/95/≥10) — no silent loosening.
- [ ] Region geometry is imported from `regions.ts`; grep proves no
      re-declared band constants in the probe.
- [ ] The `playback.ts` ban comment is updated with the probe's date and
      outcome — in BOTH outcomes.
- [ ] If unlocked: `csEventClass` ships with fixtures for one id per class + an unclassified-id case, and no detector consumes raw `npcId`
      directly (grep-pinned, same as today).
- [ ] 0 vendor calls (offline client refuses; the probe prints the line).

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
