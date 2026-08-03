# Spec: 0034 — «Подарований простір»: the mirror of space creation

- **Status:** approved — founder sitting 2026-08-03, as written; the open
  question below was answered **«ship»** at approval, so Stage B is
  unconditional. Unblocks v2.2 and v2.3. (Authored 2026-08-03.)
- **Owner:** founder
- **Related:** SPEC-0030 (the direct detector this mirrors; §D4 recorded the
  deferral), SPEC-0029 (regions), SPEC-0021 (honesty rules inherited),
  ADR-0013 (playback coverage cap). ROADMAP: tier-3 track v2.

## Problem / why

SPEC-0030 taught the report to SEE the player creating space: holding a lane
alone while several enemies answer. The mirror — an ENEMY holding a lane
alone while several of US answer and nobody converts the numbers advantage —
was measured at **16.8% of the 131 playback-covered matches** and deferred
(SPEC-0030 §D4: «needs its own no-kill honesty work and has no coaching
mechanism yet»). That 16.8% is a sixth of covered games where the team paid
attention and got nothing for it — a real, positionally grounded pattern the
report currently cannot name.

## The measurement debt this spec settles first

The 16.8% came from the PROXIMITY probe (`findMirrorWindows` in
`apps/api/src/scripts/spaceProbe.ts:540-609`: radius/iso around the holder).
The direct detector REJECTED the proximity model with numbers — 57.7% of its
windows were the laning assignment, not a decision; attention is a
region-level phenomenon (SPEC-0030 probe findings). The mirror inherits that
rejection argument in full, so **the 16.8% may not be quoted as the mirror's
rate** — it is the proximity artifact's rate. Stage A re-measures on the
region model before any detector is written.

## Scope

- In scope: Stage A — the region-model re-measurement (offline, 0 vendor
  calls); Stage B — the `macro.gifted-space` observation, IF the founder's
  answer to the open question below is «ship».
- Out of scope: any coaching/prescriptive form (no mechanism exists — a
  fight/objective timeline would be needed to say what the right answer WAS);
  proximity-model anything; non-covered matches (playback-gated, same cap as
  every tier-3 detector).

## Behaviour (the contract)

### Stage A — region-model re-measurement (extends `spaceProbe.ts`, the kept probe)

Mirror the shipped run-finder with the sides swapped, reusing its constants
by import (never re-declared): an enemy hero is the HOLDER of a lane region
when they dwell there ≥ `SPACE_DWELL_MIN_SECONDS` (60) with their own allies
≥ `ISOLATION_MIN_DISTANCE` (20) away or absent for ≥ `SPACE_SOLO_MIN_SHARE`
(80%) of the window; OUR side's attention = viewer-team heroes' seconds in
that same region during the window, qualifying at
≥ `SPACE_ATTENTION_MIN_ENEMY_SECONDS` (45) from ≥2 of our heroes.

- **Conversion cut (the no-kill honesty core):** a window where the holder
  DIES to our side within the window or ≤15 s after it is a CONVERSION —
  excluded from «подарований» (we answered and it worked; that needs no
  lesson). Mirrors SPEC-0030 D1, where a died run is no strength.
- Dead-mask rule inherited verbatim: seconds where any counted hero is dead
  are excluded; a window with an interior viewer-death is dropped whole.
- Output table: rate over the covered corpus (matches with ≥1 unconverted
  mirror window / 131), per-window dwell + our-attention seconds + our
  farm-loss proxy (viewer-team csEvents in OTHER regions during the window,
  vs the match's own per-minute baseline), and the golden-capture examples
  named case by case (the «say which» rule).
- Both numbers — the new region rate AND the old 16.8% proximity rate — go
  into the Stage-B constant's comment (category-3 obligation: the chosen and
  the rejected value, measured).

### Stage B — the `macro.gifted-space` observation (conditional)

- Fires on playback-covered matches with ≥1 unconverted mirror window;
  reports at most the single longest window.
- `kind: "observation"`, phase `macro`, severity `minor` always (a pattern to
  notice, not a verdict) — and it NEVER counts toward the coaching-rate
  (wave-8 rule; this is not a teaching source until a mechanism exists).
- Evidence carries only presence and numbers, never intent (SPEC-0021 rule,
  inherited by SPEC-0030): «{hero} сам тримав {лінію} {N} с; {A} і {B} з
  вашої команди провели там {M} с; розміну не сталося» — no «злякалися», no
  «мали вбити», no counterfactual. The uk/en templates land in the SPEC-0031
  catalog like every other insight.
- The narrator does not receive it (context-insight precedent, SPEC-0019 —
  handing a model the enemy's holding pattern invites the causal excuse the
  ladder bans).
- Missing playback ⇒ silent, counted in the data-coverage note exactly as
  the direct detector is.

### ⚠ The open question FOR THE FOUNDER at approval (both branches written)

> **ANSWERED at approval (2026-08-03): «ship».** Stage B proceeds as the
> observation below once Stage A's re-measurement lands. The branch text is
> kept for the record.

An unconverted mirror window is a fact without a lesson: we cannot say what
the right play was, only that numbers went one way and nothing came back.

- **Branch «ship» (recommendation):** ship Stage B as the observation above —
  it is honest, positionally grounded, and symmetric with the strength the
  product already leads with; the player sees both sides of the same coin.
- **Branch «park»:** accept Stage A's numbers into the spec, mark Stage B
  deferred until a fight/objective timeline gives a mechanism, and the spec
  stays approved-but-dormant. No third option; loosening the observation
  into advice is forbidden by the ladder either way.

## Acceptance criteria (testable)

- [ ] Stage A report exists (committed, spaceProbe extension) with the
      region-model rate, the conversion-cut count, and per-golden-capture
      verdicts; the proximity 16.8% is quoted next to it as the rejected
      model's number.
- [ ] Every constant in Stage A is IMPORTED from `spaceCreation.ts` /
      `regions.ts` / `rotationDeath.ts` (`ISOLATION_MIN_DISTANCE` lives in
      the last one — `spaceCreation.ts` imports it without re-exporting) —
      a re-declared threshold fails review by rule.
- [ ] (Stage B) Given a covered match with an unconverted mirror window, when
      the report is composed, then `macro.gifted-space` appears as
      observation/minor with both timestamps and all three numbers, in both
      locales, and the narrator prompt does not contain it.
- [ ] (Stage B) Given the window's holder died to our side inside/≤15 s after
      it, then the detector is silent — pinned by fixture both ways.
- [ ] (Stage B) Given an uncovered match, then silence + the data-coverage
      note — pinned.
- [ ] `pnpm report:candidates` gains a `gifted` column; coaching-rate
      unchanged (stated in the Done entry with the printed pair).
- [ ] Fair-play wording sweep covers the new templates (no intent verbs).

## Fair-play check

Green. Post-match analysis of captured playback of finished matches; no live
data path exists (capture is the weekly operator CLI). Nothing here can
advise during a game.

## Data & dependencies

`match_playback` (SPEC-0026) via `mapStratzPlayback`; region geometry from
SPEC-0029 (`packages/core/src/analysis/regions.ts`); constants from
`packages/core/src/analysis/spaceCreation.ts`; csEvents attacker semantics
(settled, SPEC-0030) for the farm-loss proxy — `npcId` stays banned
(SPEC-0035 is its probe). No vendor calls anywhere; no DB changes.

## Non-goals / future

A coaching form («треба було розміняти/відступити») — requires a
fight/objective timeline mechanism that does not exist; explicitly deferred,
not designed around. Multi-window listing (one longest window only — the
SPEC-0030 `MAX_LISTED` restraint precedent). Cross-match «ти часто дариш
простір» aggregation — cross-match rules (SPEC-0002 hygiene) would apply and
nothing licenses it yet.
