# Spec: ownership via census exclusion — branch ②, with the referee, and unit names as game knowledge

- **Status:** approved (founder, 2026-08-12 sitting: branch ② chosen over ①;
  requirement attached the same day — see §Problem)
- **Owner:** founder
- **Related:** SPEC-0048 (the kill-edge join and its §A probe), SPEC-0035 (the
  hand-written class→name ban), SPEC-0041 (`killerJoinProbe`), BACKLOG
  «`ownedUnits` знає власників…» line, `docs/PRODUCT.md` stories W2/W3.

## Problem / why

The damage view attributes a unit's damage to its owner only when the unit
has KILLED something (`creepDeaths.attackerUnit` / `heroDeaths.killerUnit` —
the SPEC-0048 edge). A unit that only DEALS damage stays an orphan: **4 of 16
damage-stream matches got nothing from the join while the `ownedUnits` census
is present on all 16**. The census knows owners the kill-edge never sees, and
today we cannot apply that knowledge because the census speaks CLASSES
(`…ShadowShaman_SerpentWard`) while the damage stream speaks NAMES
(`npc_dota_shadow_shaman_ward_1`), and the replay itself carries no edge
between the two vocabularies (measured: `m_iUnitNameIndex` resolves in none
of the 20 string tables; `UNIT_SUMMONED` combat-log entries: zero).

The founder's requirement (2026-08-12, verbatim intent): the probe must
DOUBLE as verified game-world knowledge — «користувач хоче навчитись грати
на Чені: як йому це зробити, не вивчаючи нейтральних кріпів?» Unit identity
is teaching material (Chen/Enchantress domination, Doom's Devour), not only
a join key. **Chen is the test hero.**

## Scope

- **In scope:** the measured probe (§B), the measured class↔name evidence
  table (§C), and — ONLY if the §B gate passes — extending the read-time
  owner resolution the same way SPEC-0048 §B did, behind the same door
  (`readParsedReplay` consumers unchanged).
- **Out of scope:** branch ① (Valve datafeed unit names — needs its own
  census first); any detector; any UI change beyond rows moving out of the
  «no owner established» block; micro-control drills (M3, post-beta).

## Behaviour (the contract)

### §A Facts already measured — do not re-derive

1. Census present 16/16 on damage-stream matches; banked on ~480 matches
   total. Kill-edge join gave nothing on 4 of the 16.
2. Shadow Shaman reads Valve's 6,640 exactly through the kill-edge join —
   this number is a REGRESSION FLOOR: no change may move it.
3. Per-hero `m_flHeroDamage` is extractable from the replay entity state and
   `pnpm probe:ownership-join` already reads it (the SPEC-0048 tower/Jakiro
   referee). STRATZ `heroDamage` is cached for corpus matches (0 calls) as
   the second referee.
4. Hand-written class→name tables are FORBIDDEN (SPEC-0035). Every edge this
   spec produces must be measured from banked data, per match.

### §B The probe — exclusion with a referee, killed in advance if it lies

Mechanism (branch ② as recorded in BACKLOG): for each orphan damage-dealer
NAME in a match, the census proposes CANDIDATE owners = heroes on that
unit's team whose census rows are not already consumed by the kill-edge
join. The referee decides: an assignment is accepted only if it moves the
assignee's TOTAL toward `m_flHeroDamage` (residual strictly shrinks) — the
same «second independent side picks one» shape `attributeOwned` uses for
creep deaths.

Pre-committed controls and kill-rules (the SPEC-0045 §C discipline):

1. **Shuffled control first.** Randomly permuting candidate owners within
   the team must NOT shrink residuals comparably (report both numbers). If
   the shuffled control performs within 20% of the real assignment, the
   referee cannot discriminate — **STOP, Founder queue**, nothing ships.
2. **Ambiguity is not resolved by force.** If ≥2 candidates tie (residual
   improvement within the referee's own noise on that match), the unit
   stays an orphan and the tie is COUNTED. Ties on >20% of orphan damage
   value → measurement publishes, wiring does NOT ship.
3. **The floor stands.** Any regression on the 8 exact heroes of the
   SPEC-0048 reference match (SS 6,640 included) kills the wiring.

### §C The knowledge half — names, measured, Chen first

- Enumerate damage-stream matches whose census contains dominated-unit or
  summon classes (Chen 66 / Enchantress 58 / Doom 69 first; then the rest).
  If no Chen match carries the damage stream yet, say so and run on what
  exists — the wave keeps adding matches weekly.
- Deliverable: a per-match measured evidence table «census class ↔ combat-log
  names it can only co-occur with», with counts, appended to
  `docs/REPLAY-INVENTORY.md`. Neutral-creep names that surface (the
  Chen/Doom teaching material) are listed explicitly — this table is the
  data spine PRODUCT.md story W3 waits for.
- The table records EVIDENCE, not a shipped mapping: nothing downstream may
  read it as a constant (SPEC-0035 stands).

## Acceptance criteria (testable)

- [ ] Probe runs offline over banked rows, 0 vendor calls; prints the real
      vs shuffled residual improvement and the tie share, per match and
      pooled.
- [ ] Kill-rules evaluated IN THE REPORT with their pre-committed numbers;
      each answered PASS/FAIL explicitly.
- [ ] If §B passes: read-time resolution extended; the 4 empty-join matches'
      «no owner established» share stated before/after; the SPEC-0048
      reference match byte-identical on its 8 exact heroes.
- [ ] §C evidence table appended to REPLAY-INVENTORY with match ids and
      counts; Chen/Doom-relevant neutral names called out or honestly
      absent.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green;
      `pnpm report:candidates` delta stated (expected ZERO — no detector).

## Fair-play check

Green — post-match banked replay data only; nothing reaches a live surface.

## Data & dependencies

Banked `match_replay_derived` rows (damage + census + creep/hero deaths),
`probe:ownership-join` as the starting harness, cached STRATZ `heroDamage`.
No DB migration; no new banking.

## Non-goals / future

Branch ① (datafeed unit-name census); a micro-control detector (needs this
evidence first); M3 drills. Each is its own line, none is licensed here.
