> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The ownership join — the damage view agrees with the Dota client

- **Status:** **implemented (2026-08-11)** — by a key this spec did not name.
  §A's gate answered NO and the session stopped there, as instructed; the
  founder was shown the two probe reports below, asked for the coverage price
  first, and on that measurement amended §A in place. Walkthrough queued in
  `docs/BACKLOG.md`.
  **SUPERSEDED on the crediting rule by SPEC-0058 (2026-08-13)**, which found
  the answer already banked on every entry: `damageSource` names the hero the
  damage happened on behalf of, so no join is needed at all. The kill edge this
  spec built went from being the shipped rule to being the probe's referee —
  112/160 exact against 123/160 — and it was retired not for being wrong but
  for being narrower: structurally blind to summons that never last-hit
  anything, and wrong about illusions, which it credits to the hero they COPY
  rather than to their owner. Everything below stands as the measurement it
  was; `ownedUnitOwners` itself survives, unchanged, for the one thing only it
  can do (§C of SPEC-0058).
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

_[implemented as: **the gate answered NO and the session stopped here**, as
instructed. The two probe reports below are what it produced. The founder was
shown them at the gate, asked for the coverage price first («спочатку виміряти
покриття»), and on that measurement amended §A in place rather than re-speccing:_

> _**the ownership table is the banked audited edge — `creepDeaths.attackerUnit`
> beside `attackerHeroId`, plus the `heroDeaths` `summon` pair — keyed by (unit
> name, team), a conflicting key resolving to silence.** The key `label`/`class`
> named does not exist; this one is already in the same stored row, was resolved
> by Valve's own last-hit counter rather than by a naming coincidence, and
> reaches the gate's 2,797 exactly._

_Everything else in §B stands unchanged, including its scope line: still a
read-time join in `packages/core`, still no parser change, no re-parse, no
migration. Only §B's first bullet is void — `ownedUnits` is not the key, so
`readParsedReplay` does not need to surface it and an unused field is not
shipped. The corresponding `Data & dependencies` entry goes with it.]_

### §B The join

- ~~`readParsedReplay` gains `ownedUnits`~~ _[VOID — see the §A amendment. The
  key is the banked audited edge, which `readParsedReplay` already surfaces as
  `creepDeaths` and `heroDeaths`, so nothing new is plumbed and no unused field
  ships. The ownership table is built by `ownedUnitOwners` in `packages/core`,
  the same pure seam a second reader would use.]_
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
  _[implemented as: an owned unit's NON-hero damage follows it to the owner
  rather than vanishing — creeps/neutrals into `dealtToOther`, illusions into
  `dealtToIllusions`, buildings into `dealtToBuildings`. Founder decision at
  planning, 2026-08-11 («все власнику; споруди — за референсом»): the ward is
  the shaman's spell and the rule must generalise to a future hero with one.
  The building half is not taste either — it is the referee's answer: Shadow
  Shaman's own hand is off by −9,383 against `m_flTowerDamage` and lands at
  +1,226 with his wards, so Valve does credit it. Without this the page would
  silently lose 21,852 on the referee match, which is the failure mode this
  whole stream exists against.]_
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
- [x] After the join, Shadow Shaman's `total` equals Valve's 6,640 EXACTLY;
      the seven already-exact heroes are unchanged; Jakiro (+794) and
      Spectre (−119) are unchanged and stay named in the probe report.
      _[verified by hand, `pnpm damage:summary -- --match 8916184791`:
      27 reads `6640 = 3843 + 2797`, and 99/9/26/41/14/2/106 are unmoved.
      **7 of 10 exact became 8 of 10.** Jakiro 10,744 and Spectre 15,772 are
      unchanged — and the second probe report re-reads the first of those as
      two Valve counters disagreeing rather than as our residual.]_
- [x] A unit owned by nobody stays in `unattributed` — fixture test.
      _[three of them: no owner in the table, an owner on the OTHER team
      (`npc_dota_neutral_alpha_wolf`), and a route-level test that the ownership
      pair actually reaches the wire — the failure a unit test cannot see.]_
- [x] A hero with no owned units renders no breakdown row — accessible-query
      test (`getAllByText(/Від його юнітів/)` has length 1 on a two-hero
      fixture, the count form the illusion row already uses).
- [x] The backlog gains the Jakiro/Spectre residual investigation line in the
      same commit. _[it already existed; it is now narrowed to Spectre alone,
      with Jakiro's half closed and its evidence recorded. A second line was
      added for the `dealtToBuildings` claim this work refuted.]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green (1,569 tests);
      `pnpm report:candidates` delta stated — **ZERO, as predicted**:
      coaching-rate 389/1621 (24.0%) and mechanism 222/1621 (13.7%), both
      unmoved. Nothing here feeds an insight, so nothing here may move the
      floor.

## Fair-play check

Green. Post-match, own store, replay-derived; the Dota client itself shows
anyone this attribution after the match.

## Data & dependencies

~~`contract.json` `streams.ownedUnit`; `readDerivedPlayback.ts` (surface
only)~~ — void with §B's first bullet. What shipped: `creepDeaths` +
`heroDeaths` (already surfaced by `readParsedReplay`), the new
`analysis/ownedUnits.ts`, `damageSummary.ts`, `damageService.ts`,
`DamageSection.tsx`, `apps/web/src/api.ts`, `i18n.tsx`,
`scripts/damageSummary.ts`, and `scripts/ownershipJoinProbe.ts`
(`pnpm probe:ownership-join`). No migration, no parser change, no vendor calls.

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

## Probe report — the banked edge, priced (2026-08-11, founder asked first)

Founder decision at the gate: «спочатку виміряти покриття». Same command, same
0 vendor calls, two referees added — Valve's per-hero `m_flTowerDamage` off the
on-disk replay, and STRATZ's `heroDamage`, which the match cache already holds.

### Coverage — the edge reaches 5.6% of the damage and ~all of the summons

| population                           |             value |
| ------------------------------------ | ----------------: |
| unattributed hero damage, 16 matches |         1,167,731 |
| covered by the banked audited edge   | 65,845 (**5.6%**) |
| distinct (unit, team) keys covered   |       49 of 1,236 |

**The edge is keyed by (name, TEAM), and a conflict poisons the key instead of
resolving it.** Neither half is theoretical: dominated neutrals carry identical
names on both sides inside one match (`units.go` measured
`neutral_enraged_wildkin` on team 4 and team 2 at once), so a name-only map
would silently credit one team's creep to the other team's hero; and Rubick
stealing a summon puts one name under two owners on one team, which is the
ambiguity the parser's own rule already ends in silence. Tightening the key cost
**8 unit keys and 4,014 damage (6.0% → 5.6%)** and **zero** hero rows in the
table below — coverage is cheaper than a wrong attribution.

**The share is small because of what it is a share OF**: the denominator is
every unit with no hero id, which is overwhelmingly lane creeps and towers —
things that belong to nobody and must never be credited to anyone. What matters
is WHICH units it covers, and the list is the summon roster: Wraith King
skeletons (15,668), **the Witch Doctor death ward (14,366) — the unit SPEC-0041's
class join explicitly could not reach** — Clinkz archers, Venomancer wards,
Visage familiars, Shadow Shaman wards, Invoker forged spirits, Broodmother
spiderlings, Undying zombies, and dominated neutrals (warpine raider, centaur
khan, dark troll, alpha wolf…). It also covers units that dealt zero hero damage
(Zeus cloud, healing ward, land mine), which cost nothing and prove the edge is
not selecting on the answer.

The known hole is structural and stated rather than discovered later: a unit
reaches this edge only by LAST-HITTING something or killing a hero, so a summon
that only ever damaged heroes is invisible to it. Four of the 16 matches cover
0 damage.

### The measurement that decides it — rows that agree with the client

STRATZ carries `heroDamage` per player; the cache holds it; it costs 0 calls.
**Validated before trusted**: on the referee match it reproduces the replay's own
`m_flHeroDamage` on **9 of 10** heroes.

| population        | rows | exact today | exact with the banked edge |
| ----------------- | ---: | ----------: | -------------------------: |
| 16 damage matches |  160 | 119 (74.4%) |            **131 (81.9%)** |

**+12 hero rows land on the vendor's number that do not today, and none stops
matching.** It is not 160/160, and the residual is the structural hole above.

**And the tenth hero is a finding, not a footnote.** The one disagreement between
the two referees is **Jakiro: the replay says 9,950, STRATZ says 10,744, and ours
is 10,744** — exactly the +794 SPEC-0045 recorded as unexplained. Half of that
backlog line is now closed: the residual is two of Valve's own counters
disagreeing, and our sum matches the vendor's. Spectre's −119 stays open, both
referees agreeing against us.

### The building question — ANSWERED, and it says «credit them»

Referee: per-hero `m_flTowerDamage`, read from the `.dem` still on disk
(`--census-entities=CDOTA_Data`). Its Radiant five sum to 634 — SPEC-0045's
figure to the unit, so the slot join is confirmed by a number nobody here chose.

| hero               | own hand →bldgs | + owned units | Valve `m_flTowerDamage` |
| ------------------ | --------------: | ------------: | ----------------------: |
| Shadow Shaman (27) |           2,892 |        13,501 |                  12,275 |
| Pudge (14)         |           1,349 |         1,349 |                   1,269 |
| Axe (2)            |           1,470 |         1,470 |                   1,470 |
| Ember Spirit (106) |           3,699 |         3,699 |                   3,465 |
| Spectre (67)       |           5,184 |         5,184 |                   4,734 |
| the Radiant five   |  0/388/0/163/83 |     unchanged |          0/388/0/163/83 |

**Own hand alone: 6 of 10 exact. With owned units credited: 6 of 10** — and the
count is the wrong way to read this table. Shadow Shaman's own hand is off by
**−9,383**, which is Valve crediting him for ward damage we file elsewhere; add
the wards and he lands at **+1,226**. The direction is the answer: **Valve DOES
credit an owned unit's building damage to its owner**, so the founder's rule
(«споруди — за референсом») resolves to crediting them.

The +1,226 overshoot is a SEPARATE, pre-existing defect this measurement
uncovered: Pudge +80, Ember +234 and Spectre +450 all overshoot on their own
hands alone, with no summon involved. `dealtToBuildings` counts every
`targetIsBuilding` — barracks and the ancient included — while
`m_flTowerDamage` counts towers. **SPEC-0046 §A's claim that this column
«reproduced Valve's counter exactly» was a TEAM-level Radiant number (634) that
does not hold per hero** — it is 6 of 10, and the four misses are the four heroes
who hit something that is not a tower. That is its own backlog line, not this
spec's to fix.

### Left open

- ~~**The building question**~~ — **CLOSED the same day** by the second report
  above, which the founder asked for at the gate. The referee was read while the
  `.dem` was still on disk; that window was the perishable half and it is spent.
- The `.dem` being on disk is itself perishable — that measurement has a deadline
  the rest of this does not.
- **`ownedUnits` is not spent, it is unreachable — and that is a backlog line,
  not a closed door** (founder question at handoff, 2026-08-11: «хіба це не ті
  самі значення?»). It is not the same data wearing another name: the census
  keys on the entity CLASS and the damage stream keys on the combat-log NAME,
  which is exactly the missing edge, and the census is **wider** than the key
  that shipped — banked on 480 matches, and it sees owners the
  `creepDeaths`/`heroDeaths` pair never sees, because a unit earns its way into
  that pair only by last-hitting something or killing a hero. The proof is in
  the coverage table above: **4 of 16 matches gained nothing from the join and
  all 16 carry a census.** If an admissible class→name edge is ever found, the
  hole this spec states closes with no new banking. The two named, unmeasured
  candidates and the standing ban on a hand-written table are in
  `docs/BACKLOG.md`.
  _[2026-08-12, SPEC-0055: **one of the two candidates is now measured and
  dead.** Branch ② — the census proposing candidate owners with
  `m_flHeroDamage` as referee — failed its own first kill-rule: a shuffled
  control reproduced the real assignment to the unit (100.0% against an 80%
  ceiling), because the census does not narrow anything. Two classes sit in
  **192 of 192** census matches under **ten owners each**, so every hero owns
  something in every game. The paragraph above stands otherwise — the census
  IS wider than the shipped key, and it is still not a closed door — but the
  live candidate is now branch ① (Valve's datafeed unit names) alone.]_
