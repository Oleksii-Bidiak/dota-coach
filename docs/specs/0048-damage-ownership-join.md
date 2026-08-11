# Spec: The ownership join — the damage view agrees with the Dota client

- **Status:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім»).
  **§A gate answered NO on 2026-08-11 — implementation STOPPED at the gate, per
  §A's own instruction; the probe report below is the deliverable and the
  decision is in the Founder queue.** The key §A named does not exist; a
  different key, already banked and already audited, reaches the gate's number
  exactly — which is a founder call, not a session's.
- **Owner:** founder
- **Related:** SPEC-0045 (probe report carries the referee table), SPEC-0046
  (the view; §C2 verdict rejected the explanation-block design), founder
  defect 2026-08-11 («розбіжність із клієнтом усе одно з'їсть довіру до всієї
  сторінки»), `docs/VENDOR-INVENTORY.md` Part 6.

## Problem / why

The damage view's per-hero numbers match Valve's own `m_flHeroDamage` exactly
on 7 of 10 heroes — and sit visibly below the Dota client on summon-heavy
heroes, because Valve credits a summon's damage to its owner and we do not.
The founder rejected «show our number + explain the gap»: a block that needs
explaining does not explain. The fix is the join SPEC-0045 deliberately
excluded: credit owned units' damage to their owners.

**The success criterion is already measured**: Shadow Shaman is the one hero
the join moves on the referee match (serpent wards deal 24,649 under their own
unit names; his gap is −2,797). Success is «7 of 10 exact becomes 8, and the
remaining two are Jakiro +794 / Spectre −119» — those two stay UNEXPLAINED and
become a backlog investigation line, not a blocker (founder decision at the
2026-08-11 planning interrogation).

## Scope

- **In scope:** a read-time join in `packages/core` — no parser change, no
  re-parse, no migration. The banked row ALREADY carries the material:
  `contract.json` banks `streams.ownedUnit` (`class`, `ownerHeroId`,
  `instances`, optional `label`), the read edge already has
  `readDerivedOwnedUnits` (`apps/api/src/corpus/readDerivedPlayback.ts:346`),
  and only `readParsedReplay` fails to surface it to consumers.
- **Out of scope:** time-aware ownership (a dominated creep that changes
  owners mid-match keeps its collapsed owner — the known limitation the
  dominated-creep backlog entry already prices); explaining Jakiro/Spectre;
  any change to what the parser extracts.

## Behaviour (the contract)

### §A The probe gate — run FIRST, 0 vendor calls

The join key is the only open risk: damage entries carry the attacker's unit
NAME (`DerivedDamageEvent.attackerUnit`), while `ownedUnit` rows carry a Go
CLASS name plus an optional `label`. Before any code ships, a probe over the
banked rows answers: **for the referee match 8916184791, do Shadow Shaman's
serpent-ward damage entries join to an `ownedUnit` row via `label` (or
`class`), and does the joined sum equal 2,797?**

- If YES → implement §B.
- If NO (names don't join, or the sum is wrong) → **STOP, Founder queue**
  (WORKFLOW §Model capacity). The fallback — banking a name-level ownership
  table in the parser plus `replay:reparse-local` over the replays still on
  disk — is a different spec with a parser change, and it is not authorised
  by this one.

### §B The join

- `readParsedReplay` gains `ownedUnits` (surface the existing stream; type
  from `DerivedOwnedUnit`, `packages/core/src/domain/replayDerived.ts:148`).
- `summariseMatchDamage` (`packages/core/src/analysis/damageSummary.ts`)
  takes the ownership table and adds, per hero row:
  - `fromOwnedUnits` — Σ damage to heroes dealt by units owned by this hero
    (illusion-target and self-damage exclusions unchanged);
  - `total = dealtToHeroes + fromOwnedUnits` — **the primary number, and it
    is the number that matches the Dota client**, because owner credit is
    exactly Valve's own attribution rule.
- The view leads with `total`; own-hand vs owned-units is the breakdown
  underneath, only for heroes where `fromOwnedUnits > 0` (the
  `selfInflicted` rendering rule reused).
- `unattributed` keeps ONLY units that resolve to no owner — it shrinks, it
  does not disappear, and its honesty rule from SPEC-0046 §A stands.
- Route, operator CLI (`pnpm damage:summary`) and web section all reflect the
  same summariser change — nothing computes the join twice (Q4's rule: one
  computed array, many readers).

## Acceptance criteria (testable)

- [x] Probe report appended to this spec: the §A join measured on 8916184791,
      with the joined sum and the per-hero diff table after the join. _[the
      per-hero table is absent BECAUSE the join resolves nothing — printing ten
      rows of «unchanged» would dress a refusal as a result. The diagnosis table
      that replaces it says the same thing honestly: the sum is exact, the key
      is missing.]_
- [ ] After the join, Shadow Shaman's `total` equals Valve's 6,640 EXACTLY;
      the seven already-exact heroes are unchanged; Jakiro (+794) and
      Spectre (−119) are unchanged and stay named in the probe report.
- [ ] A unit owned by nobody stays in `unattributed` — fixture test.
- [ ] A hero with no owned units renders no breakdown row — accessible-query
      test.
- [ ] The backlog gains the Jakiro/Spectre residual investigation line in the
      same commit.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green;
      `pnpm report:candidates` delta stated — expected ZERO (the view feeds
      no insight; SPEC-0046's rule that a dashboard may not move the floor
      carries over).

## Fair-play check

Green. Post-match, own store, replay-derived; the Dota client itself shows
anyone this attribution after the match.

## Data & dependencies

`contract.json` `streams.ownedUnit` (exists); `readDerivedPlayback.ts`
(surface only); `damageSummary.ts`; `damageService.ts`; `DamageSection.tsx`;
`scripts/damageSummary.ts`. No migration, no vendor calls.

## Non-goals / future

- Time-aware ownership (priced elsewhere: 6 Go files, 4 TS, 0 reports moved).
- Explaining the Jakiro/Spectre residuals — its own backlog line; whoever
  takes it starts from the probe report's table, banked data only.

## Probe report — §A, the join key (2026-08-11)

`pnpm probe:ownership-join`, **0 vendor calls**. 990 parsed rows, 16 carrying a
damage stream, 16 carrying both damage and the owned-unit census, 988 carrying a
census at all (the control's population). The referee row `8916184791` carries
28,098 damage entries and 23 census rows, and its `.dem` is still on disk.

### §A ANSWERS NO — the key the spec named does not join

The two sides of the referee match, side by side:

| side   | Shadow Shaman's serpent wards                                     |
| ------ | ----------------------------------------------------------------- |
| census | `CDOTA_BaseNPC_ShadowShaman_SerpentWard`, label EMPTY, 96 units   |
| damage | `npc_dota_shadow_shaman_ward_1` / `_ward_2`, team 3, 1,080 events |
| tails  | `shadowshamanserpentward` against `shadowshamanward1`             |

Four candidate rules, each counted over the 74 unattributed (unit, team) keys of
that match:

| rule           | units resolved | ambiguous | silent | Σ to Shadow Shaman |
| -------------- | -------------: | --------: | -----: | -----------------: |
| label-exact    |              0 |         0 |     74 |                  0 |
| class-exact    |              0 |         0 |     74 |                  0 |
| label-contains |              0 |         0 |     74 |                  0 |
| class-contains |              0 |         0 |     74 |                  0 |

**Every rule is silent on every unit of the referee match.** `label` is empty on
all 23 census rows, so the key the spec names FIRST does not exist here at all;
`class` spells the unit «serpent ward» where Valve's log spells it «ward_1». This
is the SPEC-0041 finding reproduced on a second stream — two independent naming
systems that coincide only by luck (ADR-0015) — and that report had already named
this exact unit among the ones its join could not reach.

### The arithmetic behind the gate is EXACT, which is the useful half

Hand-naming the family `npc_dota_shadow_shaman_ward*` — a **diagnosis, not a
rule**; a hand-written unit table is the banned source, and the probe says so in
its own code — and summing it the way the join would:

| unit                            | →heroes | →bldgs | →other | events |
| ------------------------------- | ------: | -----: | -----: | -----: |
| `npc_dota_shadow_shaman_ward_1` |   1,858 |  1,818 |  2,955 |    440 |
| `npc_dota_shadow_shaman_ward_2` |     939 |  8,791 |  8,288 |    640 |

**Σ to heroes = 2,797 — the gate's number exactly**, and Σ over all targets =
24,649, which is SPEC-0045's figure for these wards to the unit. So the
summariser's buckets and its two exclusions are right, `total` would land on
Valve's 6,640, and the ONLY thing missing is an edge from a log name to an owner.
The gate failed on the key, not on the sum.

### The control — the naming rules never lie, they are merely silent

Every (unit name → owner) pair an audited source already resolved, across all 988
census rows: a creep death whose `attackerUnit` is set, and a hero death
classified `summon`. Valve's last-hit counter named those owners; no naming rule
ever saw them.

| rule           |          agree | disagree | silent |
| -------------- | -------------: | -------: | -----: |
| label-exact    |   140 (100.0%) |    **0** |  4,570 |
| class-exact    |   730 (100.0%) |    **0** |  3,980 |
| label-contains |   670 (100.0%) |    **0** |  4,040 |
| class-contains | 1,634 (100.0%) |    **0** |  3,076 |

4,710 audited pairs, **zero disagreements** — the same result SPEC-0041 got on a
narrower helper, and it still does not help: silence is the failure mode here, not
error. Corpus-wide over the 16 damage rows the best rule leaves 97.6% of units
unresolved, and removing the team filter buys one more resolution at the cost of
one ambiguity — so the filter earns its place if a join ever ships.

### The finding the gate did not ask for: the edge is ALREADY BANKED

The control's own source, asked as a question about the referee match rather than
as a check: the creep stream banks `attackerUnit` beside `attackerHeroId` whenever
a unit a hero owns last-hits something, and the hero-death stream does the same
for a `summon` kill (SPEC-0041). Both are (name → owner) pairs Valve's own counter
resolved.

| unit                            | audited owner      | →heroes |
| ------------------------------- | ------------------ | ------: |
| `npc_dota_shadow_shaman_ward_1` | Shadow Shaman (27) |   1,858 |
| `npc_dota_shadow_shaman_ward_2` | Shadow Shaman (27) |     939 |

**Σ = 2,797 to Shadow Shaman — the gate, exactly, with no naming rule involved.**
The join key SPEC-0048 §A hypothesised does not exist; a different key, already in
the same stored row and already audited, reaches the same number. It is still a
read-time join in `packages/core` with no parser change, no re-parse and no
migration — §B's scope unchanged, only the key different — but it is NOT the key
this spec authorised, so it is a founder decision, not a session's.

### Left open

- **The building question** (founder decision of 2026-08-11, «споруди — за
  референсом») is UNRESOLVED and stays so: with no unit resolved, nothing is at
  stake yet. The wards dealt 10,609 to buildings, Valve's per-hero
  `m_flTowerDamage` is the referee that would settle it, and the named way to get
  it is `--census-entities=CDOTA_Data` on the replay, which is still on disk.
- The `.dem` being on disk is itself perishable — that measurement has a deadline
  the rest of this does not.
