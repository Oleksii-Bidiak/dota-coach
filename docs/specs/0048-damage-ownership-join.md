# Spec: The ownership join — the damage view agrees with the Dota client

- **Status:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім»)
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

- [ ] Probe report appended to this spec: the §A join measured on 8916184791,
      with the joined sum and the per-hero diff table after the join.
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
