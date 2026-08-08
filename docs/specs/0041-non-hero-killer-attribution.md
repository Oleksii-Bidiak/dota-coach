# Spec: 0041 — the parser names a hero's killer, including when the killer is not a hero

- **Status:** draft — authored 2026-08-08, from the BACKLOG line the SPEC-0037
  neutral-creep report opened. **Needs founder approval before implementation**
  (four ⚠ questions at the end).
- **Owner:** founder
- **Related:** SPEC-0037 (the parser and its combat-log pass; §F's decode
  discipline), SPEC-0005 §1 (death attribution) and §4 (modal-killer-role
  patterns), SPEC-0039 (the pattern this follows: one parser stream, one
  finding, a route test), ADR-0013 (replays expire — the stream must be banked
  when the replay is acquired, not later), ADR-0015 (unverified enums stay
  banned), ADR-0017 (our corpus is a benchmark source)

## Problem / why

`DeathEvent.killerHeroId` is **absent** whenever a hero was not killed by a
hero. `attributeDeaths` therefore cannot tell _"killed by the jungle"_ from
_"killer unknown"_ and does the correct thing for both: it stays silent. SPEC-
0005 §4's modal-killer-role patterns drop every such death on the floor.

**No vendor can close this.** STRATZ playback carries
`deathTimeRemainingSeconds` on position samples and no death events at all;
OpenDota serves no parsed layer (ADR-0012). This is a fact only our own parse
of the replay holds.

**Measured, not assumed** (2026-08-05, SPEC-0037 «Neutral-creep report»): every
combat-log DEATH entry whose target is a hero names its attacker and carries
`is_attacker_hero` and `attacker_team`. In one match a hero died to a **team-2
`npc_dota_neutral_mud_golem`** — Enchantress's dominated creep — and two heroes
died to **team-3 Wraith King skeletons**.

The product argument is the founder's: a neutral creep has actives and auras,
and **dying to one is a different lesson from dying to a hero**. Dying to a
_dominated_ neutral is a third lesson again, and today all three are the same
silence.

## Scope

- **In scope:** a second event stream from the SAME manta pass — one row per
  hero death with its killer, classified; the core type that carries it; the
  death-attribution lesson learning to speak about a non-hero killer.
- **Out of scope:**
  - **Whether a kill by a WILD neutral pays anybody.** Open in BACKLOG;
    `gold_reason`/`xp_reason` are **0 on every death entry, hero kills
    included** (measured), so the payout travels as its own combat-log entry
    and is a separate §F-style decode. Until it is answered **no finding may
    say or imply that the enemy gained anything** from such a death.
  - `eventLocation` / `neutralCampType` — still opaque ints under the ADR-0015
    ban; the killer's **name** is the identification, exactly as SPEC-0039 reads
    `npc_dota_creep_*_ranged` by name rather than by decoded `npcId`.
  - Re-parsing the banked corpus. New rows get the stream; old ones do not, and
    `parser_version` already records which is which.

## Behaviour (the contract)

### A. The parser stream

One JSONL line per hero death, from the `IsTargetHero` branch the creep
collector currently skips (`creeps.go`), emitted through a third `--deaths-out`
sink.

- **Inputs:** the same combat-log DEATH entries, plus the ownership census
  `attributeOwned` already builds.
- **Outputs**, per death: `timeSeconds`, `clockSeconds`, `victimHeroId`,
  `killerIsHero`, `killerTeam`, `killerUnit` (Valve's own key), and
  `killerHeroId` — **the hero when the killer IS one, and the OWNER when the
  killer is a unit a hero controls**. The second is the whole point: the
  Enchantress case is only attributable because the census already resolves
  `npc_dota_neutral_mud_golem` on team 2 to its owner.
- **Classification** is derived at the edge, never in `core`, into a closed set:
  `hero | hero-owned | wild-neutral | lane-creep | tower | other`. Anything the
  parser cannot place lands in `other` **with its name kept**, so an unhandled
  case is a visible row rather than a silent one.
- **Errors:** the same partial-vs-failed posture as the creep stream. A death
  whose killer cannot be resolved does **not** fail the match and does **not**
  fail the stream — it is emitted as `other`. Withholding is reserved for the
  case the creep collector already defines: an ambiguous OWNER, where two
  candidates survive `counterAdmits`.
- **Edge cases:** a hero denied by their own team (`killerTeam` equals the
  victim's) is classified and kept, not dropped — it is a real and teachable
  event. Deaths after the game ends are kept, matching the positions stream's
  post-horn tail.

### B. The core type

`DeathEvent` gains an optional `killer: { kind, heroId?, unit? }`. `killerHeroId`
**stays exactly as it is** — a vendor-shaped field with vendor-shaped absence —
so nothing that reads it today changes behaviour. A detector reading the new
field must handle its absence: 90.7% of the corpus has no parse at all.

### C. The finding

`attributeDeaths` learns one new case and no more: **a death to a non-hero
killer is reported with what killed you, and stays an `observation` unless the
parse also places the victim.** Per «урок або мовчання», the prescription needs
its mechanism — knowing THAT a mud golem killed you is a fact; the lesson needs
where you were and what else was on the map.

## Acceptance criteria (testable)

- [ ] Given a replay where a hero is killed by a hero, the stream names that
      hero and `killerIsHero` is true.
- [ ] Given the measured Enchantress match, the death to the team-2
      `npc_dota_neutral_mud_golem` is classified `hero-owned` and
      `killerHeroId` is the **Enchantress**, not the golem.
- [ ] Given a death to a Wraith King skeleton on team 3, same: `hero-owned`,
      owner resolved.
- [ ] Given a killer the census cannot place, the row is emitted as `other`
      with its name, and neither the stream nor the match fails.
- [ ] The parser emits the stream from the SAME manta pass — asserted by a test
      that the parse count per match does not change.
- [ ] `contract.json` names the new stream and both the Go test and the TS test
      read it (the SPEC-0037 pattern).
- [ ] The stored row is validated on write, and a row without the stream reads
      back as absence, not as an empty list.
- [ ] A **route test** proves the finding reaches a real request — SPEC-0039
      learned this the hard way (`deps.replays` was `undefined` on every live
      request while every unit test stayed green).
- [ ] No finding claims a gold or XP consequence for a wild-neutral kill.
- [ ] `pnpm report:candidates` is re-run and the **coaching-rate delta is stated
      in the Done entry**, per `.claude/rules/analysis-quality.md`.
- [ ] 0 vendor calls for everything above — it reads banked rows and replays we
      already hold.

## Fair-play check

**Green, and structurally so.** This reads a `.dem` of a FINISHED match that
`pnpm replay:acquire` already downloaded. No game-client contact, no memory
read, no input automation, no file modification, no live component. Acquisition
stays an operator CLI that no HTTP route may reach — pinned by
`replayAcquisitionBoundary.test.ts`, which this spec must not weaken.

## Data & dependencies

- **Parser:** `internal/parse/creeps.go` (the `IsTargetHero` branch),
  `ownership.go` (already resolves owners), a third `jsonlSink` in
  `cmd/replay-parser`.
- **Vendors:** none. Zero calls.
- **DB:** no new table — the stream joins the existing
  `match_replay_derived.raw` jsonb, the way `creepDeaths` did.
  `parser_version` must be bumped: the output changes.
- **Core:** `DeathEvent` (`domain/match.ts`), `lessons/deathAttribution.ts`.

## Non-goals / future

- The gold/XP payout question (its own decode, its own spec).
- SPEC-0005 §4's modal-killer-role patterns learning the new classes — a
  follow-up, because it is a cross-match aggregate and this is a per-match fact.
- Anything about the *enemy's* decisions. A per-match observation about an
  opponent is one thing; a persistent profile of a named person who never
  signed up is another product with another legal shape (BACKLOG says so
  already, and it applies here too).

## ⚠ Questions for the founder

1. **Is `hero-owned` one class or two?** Dying to Enchantress's dominated
   ancient and dying to a Wraith King skeleton are arguably different lessons
   (the first is an item/hero you let get value, the second is a summon in a
   fight). One class is cheaper and less to explain; two needs a rule for
   telling them apart that is not a hardcoded unit list.
2. **Does this outrank the dominated-creep hole?** That one is 10 of 1259
   hero-matches (0.8%) of last-hit correctness; this is a new mechanism on a
   source no vendor has. The BACKLOG line already suspects it does.
3. **How many deaths per report may speak?** `attributeDeaths` has a cap today;
   a non-hero killer is rarer and arguably always worth a line.
4. **Coverage is 9.3%.** This finding can only ever reach reports with a parse.
   Is that acceptable for a first cut, or should acquisition widen first?
