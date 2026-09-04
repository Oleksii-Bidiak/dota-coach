import {
  mapReplayDerived,
  repairKillerKind,
  type DerivedCreepDeath,
  type DerivedHeroDeath,
  type DerivedDamageEvent,
  type DerivedItemPurchase,
  type DerivedItemUse,
  type DerivedModifierEvent,
  type DerivedOwnedUnit,
  type DerivedOwnedUnitSample,
  type DerivedGoldLostStep,
  type DerivedPlayerRank,
  type DerivedItemStateSample,
  type DerivedResourceSample,
  type DerivedHealEvent,
  type DerivedAbilityCast,
  type DerivedAbilityTrigger,
  type DerivedCriticalDamage,
  type DerivedPlayerStatsEvent,
  type DerivedTeamBuildingKill,
  type DerivedKillStreak,
  type DerivedMultiKill,
  type DerivedBuyback,
  type DerivedFirstBlood,
  type DerivedGameStateEvent,
  type DerivedMatchMetadataPlayer,
  type DerivedGameEvent,
  type Match,
  type MatchPlayback,
  type ParsedReplay,
} from "@dotacoach/core";
import { z } from "zod";

/**
 * The edge for our own parser's output (SPEC-0037 ⚠ Q2).
 *
 * `packages/core` carries no runtime dependencies, so the mapper there takes a
 * typed input and this module is where an untyped jsonb row becomes that type.
 * The stored payload is ours rather than a vendor's, but it still crossed a
 * database and a schema migration to get here, and "we wrote it" is not the
 * same as "it is the shape we think".
 *
 * The roster comes from the cached match, not from the replay: a `.dem`
 * identifies heroes, and only the match payload knows the people behind them.
 *
 * **Since SPEC-0085 (01.3-07) the stored ROW and the payload these functions
 * read are no longer the same object.** `match_replay_derived` now carries
 * one nullable jsonb column per stream plus `raw` for the residue; the
 * composition back into the single payload shape below happens in the
 * SELECT (`apps/api/src/db/derivedPayload.ts`), before any function here
 * ever sees the result. Every reader in this file still takes the COMPOSED
 * payload and its signature has not moved — a reader grepping the stored
 * `raw` column for `damage` on a recent row will not find it there, and that
 * is the storage shape rather than a gap.
 */

const derivedSchema = z.object({
  positions: z.array(
    z.object({
      timeSeconds: z.number(),
      heroId: z.number(),
      x: z.number(),
      y: z.number(),
    }),
  ),
});

const creepDeathsSchema = z.object({
  creepDeaths: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        target: z.string(),
        attackerHeroId: z.number(),
        attackerIsIllusion: z.boolean(),
        isDeny: z.boolean(),
        value: z.number(),
        lastHits: z.number(),
        eventLocation: z.number(),
        neutralCampType: z.number(),
        // Optional, and listed rather than left out: a zod object STRIPS keys
        // it does not name, so omitting this would silently discard the one
        // field that says a hero's own unit made the kill while the hero was
        // somewhere else.
        attackerUnit: z.string().optional(),
      }),
    )
    .optional(),
});

/**
 * SPEC-0086 Task 3 (01.3-09). Every one of the 31 fields Task 1's parser
 * change added to `heroDeath` is `.optional()` here, and UNBOUNDED — no
 * `.int()`, no `.nonnegative()`, no `.min()` — for the same two reasons
 * `resourceSamplesSchema` above states: a bound on an unmeasured field
 * deletes exactly the rows a later probe exists to characterise, and this
 * schema reads the BANK rather than the parser.
 *
 * `pnpm replay:reparse-local` reaches 16 of 1,178 `heroDeaths`-carrying rows;
 * the other 1,162 are past ADR-0013's <57-day window forever, 473 of them
 * carry hero-death rows and all 473 have episode facts. Requiring even one
 * new field here would throw a `DerivedReplayShapeError` on every consumer
 * of every one of those matches.
 *
 * This is the OPPOSITE choice from the one Plan 06 (01.3-06) made for
 * `itemStates`, and the two are not inconsistent: that stream is carried by
 * 16 rows, every one of them re-parseable, so refusing the old shape cost
 * nothing and bought a loud half-migration signal. `heroDeaths` is carried
 * by hundreds of rows nobody can ever re-parse — refusing the old shape here
 * would break the validation population the whole knowledge base rests on.
 */
const heroDeathsSchema = z.object({
  heroDeaths: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        victimHeroId: z.number(),
        // The closed set, enforced here rather than trusted: an unrecognised
        // kind means the parser learned a class the reader does not know, and
        // banking it silently is how a corpus that cannot be re-acquired ends
        // up holding a value nothing can interpret.
        killerKind: z.enum([
          "hero",
          "dominated-neutral",
          "summon",
          "wild-neutral",
          "lane-creep",
          "tower",
          "other",
        ]),
        killerTeam: z.number(),
        killerUnit: z.string(),
        // Optional, and listed rather than left out — a zod object STRIPS keys
        // it does not name, and this is the field the whole spec is for.
        killerHeroId: z.number().optional(),
        // SPEC-0086 Task 3 (01.3-09) — the 31 widened fields, all optional
        // and unbounded, for the same two reasons `resourceSamplesSchema`
        // above states: a bound on an unmeasured field deletes exactly the
        // rows a later probe exists to characterise, and this schema reads
        // the BANK rather than the parser. `pnpm replay:reparse-local`
        // reaches 16 of 1,178 `heroDeaths`-carrying rows; the other 1,162
        // are past ADR-0013's <57-day window forever, and 473 of them carry
        // hero-death rows with episode facts on every one. Requiring even
        // one new field would throw a `DerivedReplayShapeError` on every
        // consumer of every one of those matches — the OPPOSITE choice from
        // the one Plan 06 (01.3-06) made for `itemStates`, whose 16 carrying
        // rows are ALL re-parseable, so refusing its old shape cost nothing.
        victimUnit: z.string().optional(),
        victimTeam: z.number().optional(),
        victimIsHero: z.boolean().optional(),
        victimIsIllusion: z.boolean().optional(),
        victimIsBuilding: z.boolean().optional(),
        killerIsHero: z.boolean().optional(),
        killerIsIllusion: z.boolean().optional(),
        targetIsSelf: z.boolean().optional(),
        damageSource: z.string().optional(),
        targetSource: z.string().optional(),
        inflictor: z.string().optional(),
        value: z.number().optional(),
        health: z.number().optional(),
        networth: z.number().optional(),
        lastHits: z.number().optional(),
        // Opaque integers, like DamageEvent's own pair (SPEC-0056).
        damageType: z.number().optional(),
        damageCategory: z.number().optional(),
        eventLocation: z.number().optional(),
        atNightTime: z.boolean().optional(),
        attackerHasScepter: z.boolean().optional(),
        willReincarnate: z.boolean().optional(),
        isUltimateAbility: z.boolean().optional(),
        spellGeneratedAttack: z.boolean().optional(),
        longRangeKill: z.boolean().optional(),
        // The fog pair, on damageSchema's own terms.
        visibleToRadiant: z.boolean().optional(),
        visibleToDire: z.boolean().optional(),
        neutralCampTeam: z.number().optional(),
        neutralCampType: z.number().optional(),
        buildingType: z.number().optional(),
        totalUnitDeathCount: z.number().optional(),
        timestampRaw: z.number().optional(),
      }),
    )
    .optional(),
});

/**
 * SPEC-0086 Task 3 (01.3-09). The time-aware sibling of `ownedUnitsSchema`,
 * on `resourceSamplesSchema`'s exact absence contract: `undefined` = a row
 * parsed before this stream existed, and an EMPTY array is a real answer —
 * a hero who owned nothing at any observed second, distinct from a parse
 * that never looked.
 */
const ownedUnitSamplesSchema = z.object({
  ownedUnitSamples: z
    .array(
      z.object({
        timeSeconds: z.number(),
        ownerHeroId: z.number(),
        class: z.string(),
        // Optional AND listed, for the reason every sibling schema in this
        // file carries the same note: a zod object strips keys it does not
        // name.
        label: z.string().optional(),
        unitId: z.number(),
      }),
    )
    .optional(),
});

const ownedUnitsSchema = z.object({
  ownedUnits: z
    .array(
      z.object({
        class: z.string(),
        // Optional AND listed, for the reason the two schemas above carry the
        // same note: a zod object strips keys it does not name.
        label: z.string().optional(),
        ownerHeroId: z.number(),
        instances: z.number(),
      }),
    )
    .optional(),
});

const itemPurchasesSchema = z.object({
  itemPurchases: z
    .array(
      z.object({
        timeSeconds: z.number(),
        // Not `.nonnegative()` — a pre-horn buy is NEGATIVE by design and is
        // the starting-item decision (SPEC-0042 §A). A bound here would drop
        // exactly the records the stream exists for.
        clockSeconds: z.number(),
        // Valve's key, never a number: the replay's own id space is not
        // STRATZ's (replay 43 is `item_branches`, STRATZ 43 is the sentry).
        item: z.string(),
        buyerHeroId: z.number(),
      }),
    )
    .optional(),
});

const itemUsesSchema = z.object({
  itemUses: z
    .array(
      z.object({
        timeSeconds: z.number(),
        // Unbounded for the same reason as its sibling above: the two streams
        // share one clock convention, and a bound here would make them
        // disagree about the same match.
        clockSeconds: z.number(),
        // `inflictor_name` — already a Valve key on the wire, unlike a
        // purchase's item, which arrives as a name-table index.
        item: z.string(),
        userHeroId: z.number(),
      }),
    )
    .optional(),
});

const damageSchema = z.object({
  damage: z
    .array(
      z.object({
        timeSeconds: z.number(),
        // Unbounded, like every other combat-log stream: one clock convention
        // is what would let any of them be joined.
        clockSeconds: z.number(),
        attackerUnit: z.string(),
        targetUnit: z.string(),
        // Optional because a side that is not a hero has NO id — never 0. The
        // unit name above always survives, so the entry stays attributable
        // when ownership becomes time-aware.
        attackerHeroId: z.number().optional(),
        targetHeroId: z.number().optional(),
        attackerTeam: z.number(),
        targetTeam: z.number(),
        value: z.number(),
        health: z.number(),
        // Opaque integers by decision, not by omission (SPEC-0045 Scope).
        damageType: z.number(),
        damageCategory: z.number(),
        networth: z.number(),
        lastHits: z.number(),
        damageSource: z.string(),
        targetSource: z.string(),
        inflictor: z.string().optional(),
        attackerIsHero: z.boolean().optional(),
        attackerIsIllusion: z.boolean().optional(),
        attackerHasScepter: z.boolean().optional(),
        targetIsHero: z.boolean().optional(),
        targetIsIllusion: z.boolean().optional(),
        targetIsBuilding: z.boolean().optional(),
        targetIsSelf: z.boolean().optional(),
        atNightTime: z.boolean().optional(),
        isUltimateAbility: z.boolean().optional(),
        spellGeneratedAttack: z.boolean().optional(),
        // The fog pair, and the reason the parser writes an explicit `false`
        // here rather than omitting it: absent means the wire said nothing.
        visibleToRadiant: z.boolean().optional(),
        visibleToDire: z.boolean().optional(),
        buildingType: z.number().optional(),
        spellEvaded: z.boolean().optional(),
        longRangeKill: z.boolean().optional(),
      }),
    )
    .optional(),
});

const modifiersSchema = z.object({
  modifiers: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        // A closed set on both sides: the parser maps the three banked entry
        // types through a switch, so a value outside this enum means the
        // parser learned a type nobody decided to bank — the same refusal the
        // hero-death `killerKind` makes.
        event: z.enum(["add", "remove", "stack"]),
        modifier: z.string(),
        // `target_name` and `attacker_name` respectively — measured, not
        // assumed from the damage entry (SPEC-0045 §A.2).
        bearerUnit: z.string(),
        sourceUnit: z.string(),
        bearerHeroId: z.number().optional(),
        sourceHeroId: z.number().optional(),
        bearerTeam: z.number(),
        sourceTeam: z.number(),
        health: z.number(),
        stackCount: z.number(),
        bearerIsHero: z.boolean().optional(),
        bearerIsIllusion: z.boolean().optional(),
        bearerIsSelf: z.boolean().optional(),
        sourceIsHero: z.boolean().optional(),
        sourceIsIllusion: z.boolean().optional(),
        hiddenModifier: z.boolean().optional(),
        modifierHidden: z.boolean().optional(),
        modifierAbility: z.string().optional(),
        damageSource: z.string().optional(),
        // `-1` is a real reading here and is NOT bounded away; nothing may
        // treat it as a length.
        modifierDuration: z.number().optional(),
        stunDuration: z.number().optional(),
        slowDuration: z.number().optional(),
        modifierElapsedDuration: z.number().optional(),
        modifierPurged: z.boolean().optional(),
        modifierPurgeAbility: z.string().optional(),
        modifierPurgeNpc: z.string().optional(),
        modifierPurgedDuration: z.number().optional(),
        silenceModifier: z.boolean().optional(),
        rootModifier: z.boolean().optional(),
        invisibilityModifier: z.boolean().optional(),
        armorDebuffModifier: z.boolean().optional(),
        motionControllerModifier: z.boolean().optional(),
        auraModifier: z.boolean().optional(),
        noPhysicalDamageModifier: z.boolean().optional(),
        visibleToRadiant: z.boolean().optional(),
        visibleToDire: z.boolean().optional(),
        neutralCampTeam: z.number().optional(),
        neutralCampType: z.number().optional(),
        unitStatusLabel: z.number().optional(),
      }),
    )
    .optional(),
});

const playerRanksSchema = z.object({
  playerRanks: z
    .array(
      z.object({
        // Both listed and neither bounded. `slot` runs 0–10 (eleven slots, not
        // ten) and `rankTier` is Valve's medal×10 + stars where **0 is a real
        // reading** — «no rank on record», which happens to real players. A
        // `.positive()` on either would drop exactly the rows SPEC-0050 exists
        // to measure, and a zod object strips whatever it does not name.
        slot: z.number(),
        rankTier: z.number(),
      }),
    )
    .optional(),
});

const goldLostStepsSchema = z.object({
  goldLostSteps: z
    .array(
      z.object({
        // All six listed and none bounded, for the reason above squared: `from`
        // of 0 is the FIRST gold a player ever loses, `heroId` of 0 means the
        // slot never resolved, `slot` 0 is Radiant's first seat, and
        // `clockSeconds` is negative before the horn. Every plausible guard
        // here — `.positive()`, `.nonnegative()`, `.int()` on the float clock —
        // would delete exactly the rows SPEC-0067 exists to characterise, on a
        // corpus that cannot be re-parsed once the replay expires.
        slot: z.number(),
        heroId: z.number(),
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        from: z.number(),
        to: z.number(),
      }),
    )
    .optional(),
});

const resourceSamplesSchema = z.object({
  resourceSamples: z
    .array(
      z.object({
        // All six listed and NONE bounded, for the reason the two schemas
        // above give and one this stream adds. `health` and `maxHealth` are
        // plain `z.number()` — not `.int()`, not `.positive()`, not
        // `.nonnegative()` — because a guard here would delete exactly the rows
        // a later probe exists to characterise, on a corpus that cannot be
        // re-parsed once the replay expires (ADR-0013). `health: 0` is a real
        // reading: it is what dying looks like. The four keys carry NO verdict
        // yet, which is precisely why nothing may be assumed about their range:
        // the only honest schema for an unmeasured field is one that keeps
        // whatever the wire said. `mana` is the same again with one addition:
        // it is a `float32` on the wire, so `.int()` would delete every row of
        // a stream that is fractional by construction.
        timeSeconds: z.number(),
        heroId: z.number(),
        health: z.number(),
        maxHealth: z.number(),
        mana: z.number(),
        maxMana: z.number(),
        // Phase 1.1 swing two, and the SAME unbounded treatment for the same
        // reason: these four carry no verdict at the moment this schema is
        // written, so the only honest schema is one that keeps whatever the
        // wire said. `level` is not `.min(1)` even though a hero below level 1
        // does not exist — a bound here would silently delete the very rows a
        // reader would need to discover that the read had stopped landing.
        // `xp: 0` is a real reading (every hero at 0:00).
        //
        // `facetKey` is `z.string()` because the parser banks the decimal
        // DIGITS of a `uint64`. A `z.number()` here would be the SPEC-0066
        // mistake re-imported at the read edge after the parser had avoided
        // it, and `z.coerce.number()` would be it silently.
        //
        // **`.optional()`, and the reason is ADR-0013 rather than tidiness.**
        // They are `required` in `contract.json` — the parser always writes
        // them — and that is a statement about the PARSER. This schema reads
        // the BANK, which holds rows written by every parser version this repo
        // has ever run. A row banked before 2026-08-22 carries six keys, and
        // `pnpm replay:reparse-local` can only reach the replays still on
        // DISK: a `.dem` dies in under 57 days and cannot be re-requested, so
        // old-shape rows become permanently un-upgradable rather than
        // temporarily stale. Requiring the four would turn every such row into
        // a thrown `DerivedReplayShapeError` for every consumer of that match.
        //
        // This is the contract `readDerivedHeroDeaths` already states one
        // stream over — «`undefined` for a row written before the parser read
        // hero targets — data, not error». Absence here means «banked before
        // the parser read these», which is what a coverage denominator is
        // made of, and it is a different answer from a wire zero.
        level: z.number().optional(),
        xp: z.number().optional(),
        abilityPoints: z.number().optional(),
        facetKey: z.string().optional(),
        // Plan 04 (01.3-04, SPEC-0086 §4). The mitigation view's two missing
        // inputs, on the SAME unbounded-and-optional treatment as the four
        // above and for the same two reasons at once: nothing is BOUNDED
        // because the dump samples `m_flPhysicalArmorValue = -1` on a hero
        // class (`docs/generated/replay-schema.json`, CDOTA_Unit_Hero_Broodmother),
        // so a `.nonnegative()` here would delete real rows from a corpus
        // that cannot be re-parsed once the replay expires (ADR-0013); and
        // both are `.optional()` because this schema reads the BANK, which
        // holds rows from every parser version this repo has run, and rows
        // banked before this bump can never gain the keys. No unit, no
        // percentage-versus-fraction reading, no meaning claimed for either.
        physicalArmor: z.number().optional(),
        magicalResistance: z.number().optional(),
      }),
    )
    .optional(),
});

/**
 * SPEC-0085 (01.3-06). The STATIC half of the possession stream — one row per
 * distinct (heroId, kind, slot, className, level, manaCost, cooldownLength,
 * playerOwnerId) tuple, minted once by the parser and referenced by `ref`
 * from every `itemStates` sample that needs it. Stored as its own top-level
 * key on the `raw` jsonb, beside `itemStates`.
 *
 * Every state field is `z.number().nullable()` or `z.boolean().nullable()`,
 * and the `.nullable()` is the entire point rather than defensive slack. The
 * parser marshals «the wire said nothing» as an explicit `null` and a wire
 * zero as `0`, and those are DIFFERENT ANSWERS — `.optional()` here would
 * collapse the first into a missing key, which is what «never on the wire»
 * means downstream, and a `.default(0)` would collapse it into the second and
 * fabricate a reading.
 *
 * The field that makes this load-bearing is `cooldownLength`. SPEC-0080 §A2b
 * measured that it publishes a literal `0` often and that 98.5% of that
 * plan's ceiling misses sat against one; the shipped parse of 8916184747
 * found 64 slot-seconds carrying `cooldownLength: 0` while `cooldown` was
 * above 50 s. **A `0` length is a reading about an item on cooldown, never
 * «this has no cooldown».** Nothing is bounded here for the same reason
 * nothing is bounded above: what these keys are WORTH carries no verdict, and
 * the only honest schema for an unmeasured field is one that keeps whatever
 * the wire said.
 */
const itemStateDescriptorsSchema = z.object({
  itemStateDescriptors: z
    .array(
      z.object({
        ref: z.number(),
        heroId: z.number(),
        kind: z.string(),
        slot: z.number(),
        className: z.string(),
        level: z.number().nullable(),
        manaCost: z.number().nullable(),
        cooldownLength: z.number().nullable(),
        // `null` on EVERY ability slot, always — no ability entity carries
        // an owner property of any kind. Not a gap in the parse: the
        // ability leg of this join genuinely has one derivation where the
        // item leg has two, and this null is where a reader meets that.
        playerOwnerId: z.number().nullable(),
      }),
    )
    .optional(),
});

/**
 * SPEC-0085 (01.3-06). The VOLATILE half of the possession stream — the
 * per-tick values that DO change while a slot's static identity (see
 * `itemStateDescriptorsSchema`) stays put. `ref` is the join key back to the
 * descriptor written earlier in the same parse.
 */
const itemStatesSchema = z.object({
  itemStates: z
    .array(
      z.object({
        timeSeconds: z.number(),
        heroId: z.number(),
        slots: z.array(
          z.object({
            ref: z.number(),
            // VERIFIED as seconds REMAINING (SPEC-0080 §A4, 96.6%
            // agreement). `.nullable()` on the same terms as every field
            // beside it: absence and a wire zero are different answers.
            cooldown: z.number().nullable(),
            frozenCooldown: z.boolean().nullable(),
            indefiniteCooldown: z.boolean().nullable(),
          }),
        ),
      }),
    )
    .optional(),
});

/**
 * SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor streams. One
 * `z.object` per stream, in the `itemUsesSchema` shape: wrapped
 * `.array().optional()` so absent stays absent, and NOTHING bounded — no
 * `.positive()`, no `.int()`, no `.nonnegative()` — for the reason every
 * schema above states: a guard here would delete exactly the rows the
 * stream exists to characterise, on a corpus that cannot be re-parsed once
 * the replay expires (ADR-0013). Every optional Go field is `.optional()`
 * here, because a zod object STRIPS what it does not name and a field left
 * out disappears with no error anywhere.
 */
const healsSchema = z.object({
  heals: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        attackerUnit: z.string().optional(),
        attackerHeroId: z.number().optional(),
        attackerTeam: z.number().optional(),
        isAttackerHero: z.boolean().optional(),
        isAttackerIllusion: z.boolean().optional(),
        targetUnit: z.string(),
        targetHeroId: z.number().optional(),
        targetTeam: z.number(),
        isTargetHero: z.boolean().optional(),
        isTargetIllusion: z.boolean().optional(),
        isTargetBuilding: z.boolean().optional(),
        targetIsSelf: z.boolean().optional(),
        targetSource: z.string(),
        damageSource: z.string().optional(),
        inflictor: z.string().optional(),
        healFromLifesteal: z.boolean().optional(),
        healFromRegen: z.boolean().optional(),
        value: z.number(),
        health: z.number(),
        lastHits: z.number(),
        networth: z.number(),
        isUltimateAbility: z.boolean().optional(),
        buildingType: z.number().optional(),
        visibleToRadiant: z.boolean().optional(),
        visibleToDire: z.boolean().optional(),
      }),
    )
    .optional(),
});

const abilityCastsSchema = z.object({
  abilityCasts: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        attackerUnit: z.string(),
        attackerHeroId: z.number().optional(),
        isAttackerHero: z.boolean().optional(),
        isAttackerIllusion: z.boolean().optional(),
        targetUnit: z.string().optional(),
        targetHeroId: z.number().optional(),
        isTargetHero: z.boolean().optional(),
        isTargetIllusion: z.boolean().optional(),
        targetIsSelf: z.boolean().optional(),
        inflictor: z.string(),
        abilityLevel: z.number(),
        isAbilityToggleOn: z.boolean().optional(),
        isAbilityToggleOff: z.boolean().optional(),
        usesCharges: z.boolean().optional(),
        health: z.number().optional(),
        lastHits: z.number(),
        value: z.number().optional(),
        visibleToRadiant: z.boolean().optional(),
        visibleToDire: z.boolean().optional(),
      }),
    )
    .optional(),
});

const abilityTriggersSchema = z.object({
  abilityTriggers: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        attackerUnit: z.string(),
        attackerHeroId: z.number().optional(),
        isAttackerHero: z.boolean().optional(),
        isAttackerIllusion: z.boolean().optional(),
        targetUnit: z.string().optional(),
        targetHeroId: z.number().optional(),
        isTargetHero: z.boolean().optional(),
        isTargetIllusion: z.boolean().optional(),
        targetIsSelf: z.boolean().optional(),
        inflictor: z.string(),
        abilityLevel: z.number(),
        health: z.number().optional(),
        lastHits: z.number(),
        value: z.number(),
        visibleToRadiant: z.boolean().optional(),
        visibleToDire: z.boolean().optional(),
      }),
    )
    .optional(),
});

const criticalDamageSchema = z.object({
  criticalDamage: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        attackerUnit: z.string(),
        attackerHeroId: z.number().optional(),
        attackerTeam: z.number(),
        isAttackerHero: z.boolean().optional(),
        isAttackerIllusion: z.boolean().optional(),
        targetUnit: z.string(),
        targetHeroId: z.number().optional(),
        targetTeam: z.number(),
        isTargetHero: z.boolean().optional(),
        isTargetIllusion: z.boolean().optional(),
        isTargetBuilding: z.boolean().optional(),
        damageSource: z.string(),
        targetSource: z.string(),
        health: z.number(),
        value: z.number(),
      }),
    )
    .optional(),
});

const playerStatsSchema = z.object({
  playerStats: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        attackerUnit: z.string(),
        attackerHeroId: z.number().optional(),
        damageSource: z.string(),
        targetUnit: z.string(),
        targetHeroId: z.number().optional(),
        targetSource: z.string(),
        lastHits: z.number(),
        networth: z.number(),
        obsWardsPlaced: z.number(),
        slowDuration: z.number(),
        stunDuration: z.number(),
        value: z.number(),
      }),
    )
    .optional(),
});

const teamBuildingKillsSchema = z.object({
  teamBuildingKills: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        attackerTeam: z.number(),
        targetUnit: z.string(),
        targetHeroId: z.number().optional(),
        targetTeam: z.number(),
        totalUnitDeathCount: z.number().optional(),
        value: z.number(),
      }),
    )
    .optional(),
});

const killStreaksSchema = z.object({
  killStreaks: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        attackerUnit: z.string(),
        attackerHeroId: z.number().optional(),
        targetUnit: z.string(),
        targetHeroId: z.number().optional(),
        targetSource: z.string().optional(),
        value: z.number(),
      }),
    )
    .optional(),
});

const multiKillsSchema = z.object({
  multiKills: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        attackerUnit: z.string(),
        attackerHeroId: z.number().optional(),
        targetUnit: z.string(),
        targetHeroId: z.number().optional(),
        targetSource: z.string().optional(),
        value: z.number(),
      }),
    )
    .optional(),
});

const buybacksSchema = z.object({
  buybacks: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        value: z.number(),
      }),
    )
    .optional(),
});

const firstBloodsSchema = z.object({
  firstBloods: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        attackerTeam: z.number(),
      }),
    )
    .optional(),
});

const gameStatesSchema = z.object({
  gameStates: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        value: z.number(),
      }),
    )
    .optional(),
});

/**
 * Phase 1.5, 01.5-03 (D-01/D-04). The Dota client's own post-match
 * scoreboard, ten rows per replay, mirroring `DerivedMatchMetadataPlayer`
 * field for field. Every optional Go field carries `.optional()` here — a
 * zod object STRIPS what it does not name, so a field left out disappears
 * from a parsed row with no error anywhere; the DB-backed round-trip cases
 * in `postgresReplayStore.test.ts` catch this trap with real data rather
 * than by re-reading this schema. Registered here AND in
 * `apps/api/src/corpus/streamManifest.ts`'s `DERIVED_STREAMS` in the same
 * commit — `streamManifest.test.ts`'s cross-file pin reads this array's
 * text and asserts the two name the same set.
 */
const matchMetadataPlayersSchema = z.object({
  matchMetadataPlayers: z
    .array(
      z.object({
        matchId: z.number(),
        teamNumber: z.number(),
        playerSlot: z.number(),

        farmScore: z.number().optional(),
        fightScore: z.number().optional(),
        pushScore: z.number().optional(),
        supportScore: z.number().optional(),

        campsStacked: z.number().optional(),
        wardsDewarded: z.number().optional(),
        couriersKilled: z.number().optional(),
        rapiersPurchased: z.number().optional(),
        aegisSnatched: z.number().optional(),
        rampages: z.number().optional(),
        tripleKills: z.number().optional(),
        observerWardsPlaced: z.number().optional(),
        sentryWardsPlaced: z.number().optional(),
        supportGoldSpent: z.number().optional(),
        winStreak: z.number().optional(),
        bestWinStreak: z.number().optional(),
        laneSelectionFlags: z.number().optional(),
        rankMmrBoostType: z.number().optional(),
        heroXp: z.number().optional(),
        featuredHeroStickerIndex: z.number().optional(),
        featuredHeroStickerQuality: z.number().optional(),
        teamSlot: z.number().optional(),
        gamePlayerId: z.number().optional(),

        netWorthRank: z.number().optional(),
        avgGpmX16: z.number().optional(),
        avgXpmX16: z.number().optional(),
        avgKillsX16: z.number().optional(),
        avgAssistsX16: z.number().optional(),
        avgDeathsX16: z.number().optional(),
        bestGpmX16: z.number().optional(),
        bestXpmX16: z.number().optional(),
        bestKillsX16: z.number().optional(),
        bestAssistsX16: z.number().optional(),
        avgStatsCalibrated: z.boolean().optional(),

        stunDuration: z.number().optional(),

        abilityUpgrades: z.array(z.number()).optional(),
        graphHeroDamage: z.array(z.number()).optional(),
        graphNetWorth: z.array(z.number()).optional(),
        guildIds: z.array(z.number()).optional(),
        levelUpTimes: z.array(z.number()).optional(),

        autoStyleCriteria: z
          .array(
            z.object({
              nameToken: z.number().optional(),
              value: z.number().optional(),
            }),
          )
          .optional(),
        contractProgress: z
          .array(
            z.object({
              guildId: z.number().optional(),
              eventId: z.number().optional(),
              challengeInstanceId: z.number().optional(),
              challengeParameter: z.number().optional(),
              contractStars: z.number().optional(),
              contractSlot: z.number().optional(),
              completed: z.boolean().optional(),
            }),
          )
          .optional(),
        eventData: z
          .array(
            z.object({
              eventId: z.number().optional(),
              eventPoints: z.number().optional(),
              challengeInstanceId: z.number().optional(),
              challengeQuestId: z.number().optional(),
              challengeQuestChallengeId: z.number().optional(),
              challengeCompleted: z.boolean().optional(),
              challengeRankCompleted: z.number().optional(),
              challengeRankPreviouslyCompleted: z.number().optional(),
              eventOwned: z.boolean().optional(),
              periodicPointAdjustments: z.number().optional(),
              activeSeasonId: z.number().optional(),
              actionsGrantedCount: z.number(),
              periodicResourcesCount: z.number(),
            }),
          )
          .optional(),
        inventorySnapshot: z
          .array(
            z.object({
              itemId: z.array(z.number()).optional(),
              gameTime: z.number().optional(),
              kills: z.number().optional(),
              deaths: z.number().optional(),
              assists: z.number().optional(),
              level: z.number().optional(),
              lastHits: z.number().optional(),
              denies: z.number().optional(),
              flags: z.number().optional(),
            }),
          )
          .optional(),
        items: z
          .array(
            z.object({
              itemId: z.number().optional(),
              purchaseTime: z.number().optional(),
            }),
          )
          .optional(),
        kills: z
          .array(
            z.object({
              victimSlot: z.number().optional(),
              count: z.number().optional(),
            }),
          )
          .optional(),
        overworldRewards: z
          .object({
            overworldId: z.number().optional(),
            tokenCount: z.number(),
          })
          .optional(),
        victoryPrediction: z
          .array(
            z.object({
              itemId: z.number().optional(),
              itemDefIndex: z.number().optional(),
              startingValue: z.number().optional(),
              isVictory: z.boolean().optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Phase 1.5, 01.5-04 (D-02). `keys` MUST be validated with `z.record`, never
 * `z.object({...})`. The game-events key SET is declared by the REPLAY at
 * runtime — a fixed object schema would silently STRIP every key it does
 * not name and bank an empty bag with no error anywhere, which is the
 * single most likely silent failure in this stream (the same trap
 * `z.record`'s own doc comment on `readDerivedItemStates` warns about for a
 * differently-shaped reason). A bare scalar per key, matching the Go
 * decoder's `MarshalJSON` (wire type dropped at serialisation).
 */
const gameEventsSchema = z.object({
  gameEvents: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        name: z.string(),
        keys: z.record(
          z.string(),
          z.union([z.string(), z.number(), z.boolean()]),
        ),
      }),
    )
    .optional(),
});

export class DerivedReplayShapeError extends Error {
  constructor(matchId: number, detail: string) {
    super(
      `derived replay for match ${matchId} has an unexpected shape: ${detail}`,
    );
    this.name = "DerivedReplayShapeError";
  }
}

function describe(issues: { path: PropertyKey[]; message: string }[]): string {
  return issues
    .slice(0, 3)
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
}

/**
 * The same shape check, run BEFORE the row is stored (added 2026-08-08).
 *
 * Validation used to happen only on read, which put the failure in the wrong
 * place: `ReplayParser.parse` returns `unknown` and `putDerived` took
 * `unknown`, so a parser regression banked silently across the corpus and
 * surfaced one report at a time, months later, on rows whose replays had
 * expired and could not be re-acquired.
 *
 * Throwing here costs nothing that matters: `parseAndStore` records a failed
 * attempt and KEEPS the `.dem`, so the next run retries the same replay while
 * it still exists. A refused write is a visible gap; a banked bad row is not.
 */
export function assertDerivedShape(raw: unknown, matchId: number): void {
  const positions = derivedSchema.safeParse(raw);
  if (!positions.success) {
    throw new DerivedReplayShapeError(
      matchId,
      describe(positions.error.issues),
    );
  }
  // Every stream is optional in its ABSENCE only — a present stream of the
  // wrong shape is the regression this exists to catch. Checked in order, so
  // the first bad stream is the one named; the list replaced five
  // character-for-character identical blocks when SPEC-0045 would have made
  // them seven.
  for (const schema of [
    creepDeathsSchema,
    heroDeathsSchema,
    itemPurchasesSchema,
    itemUsesSchema,
    damageSchema,
    modifiersSchema,
    playerRanksSchema,
    goldLostStepsSchema,
    resourceSamplesSchema,
    itemStatesSchema,
    // SPEC-0086, D-13 part 1 (01.3-08). Registered here AND in
    // apps/api/src/corpus/streamManifest.ts's DERIVED_STREAMS in the same
    // commit — streamManifest.test.ts's cross-file pin reads this array's
    // text and asserts the two name the same set.
    healsSchema,
    abilityCastsSchema,
    abilityTriggersSchema,
    criticalDamageSchema,
    playerStatsSchema,
    teamBuildingKillsSchema,
    killStreaksSchema,
    multiKillsSchema,
    buybacksSchema,
    firstBloodsSchema,
    gameStatesSchema,
    // SPEC-0086 Task 3 (01.3-09). Registered here AND in
    // apps/api/src/corpus/streamManifest.ts's DERIVED_STREAMS in the same
    // commit — streamManifest.test.ts's cross-file pin reads this array's
    // text and asserts the two name the same set.
    ownedUnitSamplesSchema,
    // Phase 1.5, 01.5-03 (D-01/D-04). Registered here AND in
    // apps/api/src/corpus/streamManifest.ts's DERIVED_STREAMS in the same
    // commit — streamManifest.test.ts's cross-file pin reads this array's
    // text and asserts the two name the same set.
    matchMetadataPlayersSchema,
    // Phase 1.5, 01.5-04 (D-02). Registered here AND in
    // apps/api/src/corpus/streamManifest.ts's DERIVED_STREAMS in the same
    // commit — streamManifest.test.ts's cross-file pin reads this array's
    // text and asserts the two name the same set.
    gameEventsSchema,
  ]) {
    const stream = schema.safeParse(raw);
    if (!stream.success) {
      throw new DerivedReplayShapeError(matchId, describe(stream.error.issues));
    }
  }
}

/**
 * The hero-death stream of a stored row (SPEC-0041).
 *
 * `undefined` for a row written before the parser read hero targets — data,
 * not error, exactly as an absent creep stream is. 90.7% of the corpus has no
 * parse at all, so every consumer handles absence anyway.
 */
export function readDerivedHeroDeaths(
  raw: unknown,
  matchId: number,
): DerivedHeroDeath[] | undefined {
  const parsed = heroDeathsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  // Rows banked by an older parser get their `other` killers re-read against
  // names it has since learned — the corpus holds `dota_fountain` as BOTH
  // `tower` (83 deaths) and `other` (28) under one `parser_version` string,
  // which is the state this repairs. Strictly narrowing, and silent either way:
  // see `repairKillerKind` for why a re-parse is the wrong price to pay here.
  return parsed.data.heroDeaths?.map(repairKillerKind);
}

/**
 * The hero-owned unit census of a stored row (SPEC-0037).
 *
 * Written on every parse since that spec and, until now, never read back — the
 * census was banked for the questions a 57-day-old replay can no longer answer.
 * The first of those questions is here: which hero owned the thing that killed
 * you, when Valve's last-hit counter cannot say because the thing never
 * last-hit anything.
 *
 * `undefined` = a row parsed before the census existed. An EMPTY array is a
 * real answer — no hero controlled a non-hero unit — and the two must not
 * collapse into one.
 */
export function readDerivedOwnedUnits(
  raw: unknown,
  matchId: number,
): DerivedOwnedUnit[] | undefined {
  const parsed = ownedUnitsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.ownedUnits;
}

/**
 * Maps a stored `match_replay_derived` row into the same `MatchPlayback` the
 * playback mapper produces, so a detector cannot tell the sources apart.
 */
export function readDerivedPlayback(
  raw: unknown,
  match: Pick<Match, "matchId" | "durationSeconds" | "players">,
): MatchPlayback {
  const parsed = derivedSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(
      match.matchId,
      describe(parsed.error.issues),
    );
  }
  return mapReplayDerived({
    matchId: match.matchId,
    durationSeconds: match.durationSeconds,
    derived: parsed.data,
    roster: match.players.map((player) => ({
      steamAccountId: player.steamAccountId,
      heroId: player.heroId,
      isRadiant: player.isRadiant,
    })),
  });
}

/**
 * The creep-death stream of a stored row (SPEC-0037 §F).
 *
 * Returns `undefined` for a row written before the parser read the combat log —
 * data, not error, the way an absent playback stream is. The re-acquisition
 * replaces those rows, and until it has, "this source does not carry it" is the
 * true thing to say.
 *
 * Separate from `readDerivedPlayback` because the two answer different
 * questions: that one produces the vendor-shaped `MatchPlayback` a detector
 * reads, while these events are raw parser output that no detector consumes yet
 * — the decode table is built from them, not a finding.
 */
export function readDerivedCreepDeaths(
  raw: unknown,
  matchId: number,
): DerivedCreepDeath[] | undefined {
  const parsed = creepDeathsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.creepDeaths;
}

/**
 * Item purchases as the parser banked them (SPEC-0042 §A).
 *
 * `undefined` on every row parsed before that spec, and it stays that way:
 * `hasDerived` was deliberately NOT extended to require this key, so no banked
 * row is re-queued for a re-download it does not need. "This row predates the
 * stream" is the true thing to say, and an empty array would instead claim the
 * parser looked and found nobody bought anything.
 */
export function readDerivedItemPurchases(
  raw: unknown,
  matchId: number,
): DerivedItemPurchase[] | undefined {
  const parsed = itemPurchasesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.itemPurchases;
}

/**
 * Item uses as the parser banked them (SPEC-0044 §A).
 *
 * Same absence contract as its sibling, and it matters more here: this is the
 * stream that separates «bought none» from «had none», and a `[]` standing in
 * for a row that predates it would answer the second question with a
 * fabricated no. That is precisely the mistake SPEC-0043 shipped once.
 */
export function readDerivedItemUses(
  raw: unknown,
  matchId: number,
): DerivedItemUse[] | undefined {
  const parsed = itemUsesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.itemUses;
}

/**
 * Damage events as the parser banked them (SPEC-0045 §A.1) — every entry of the
 * match, unfiltered.
 *
 * Same absence contract as every stream beside it. Note what a PRESENT entry
 * may still not carry: a hero id is absent whenever the unit is not a hero of
 * this match, which is the common case on the attacker side (creeps, summons,
 * towers) and is a claim rather than a gap.
 */
export function readDerivedDamage(
  raw: unknown,
  matchId: number,
): DerivedDamageEvent[] | undefined {
  const parsed = damageSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.damage;
}

/**
 * Modifier events as the parser banked them (SPEC-0045 §A.2).
 *
 * `bearerUnit` is the entry's `target_name` and `sourceUnit` its
 * `attacker_name` — the census settled that, and it is repeated here because a
 * reader who assumes the damage entry's roles would silently swap caster and
 * victim on every disable.
 */
export function readDerivedModifiers(
  raw: unknown,
  matchId: number,
): DerivedModifierEvent[] | undefined {
  const parsed = modifiersSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.modifiers;
}

/**
 * Per-slot rank tiers as the parser banked them (SPEC-0050 §A).
 *
 * Same absence contract as every stream beside it, with one addition that is
 * this stream's whole point: a PRESENT row may still say `rankTier: 0`, which
 * means «no rank on record» for a real player and maps to no bracket. A slot
 * absent from the array was never on the wire, which is a different statement —
 * and neither may be turned into the other.
 *
 * No consumer reads this yet, by design: ADR-0019 gate 2 opens on a measured
 * agreement, not on a field existing.
 */
export function readDerivedPlayerRanks(
  raw: unknown,
  matchId: number,
): DerivedPlayerRank[] | undefined {
  const parsed = playerRanksSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.playerRanks;
}

/**
 * Gold-lost steps as the parser banked them (SPEC-0067 §A).
 *
 * Same absence contract as every stream beside it, with the addition this
 * stream turns on: a PRESENT row may say `from: 0` (the first gold a player
 * ever loses) or `heroId: 0` (the slot never resolved to a hero), and neither
 * is a missing value. The absence that matters most is not here at all — a
 * death with NO step means the player lost nothing, which is a reading about
 * the game and never a join failure.
 *
 * No consumer reads this yet, by design: §B measures the alignment before
 * anything is licensed to say a word about it.
 */
export function readDerivedGoldLostSteps(
  raw: unknown,
  matchId: number,
): DerivedGoldLostStep[] | undefined {
  const parsed = goldLostStepsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.goldLostSteps;
}

/**
 * Per-second hero resources as the parser banked them (Phase 1.1 Tier A).
 *
 * Same absence contract as every stream beside it, with the addition this one
 * turns on: a PRESENT row may say `health: 0`, which is what dying looks like
 * and never a missing value — while a slot the wire never showed resources for
 * has no row at all, because the parser omits rather than zero-fills. The two
 * absences say different things and neither may be turned into the other.
 *
 * No consumer reads this yet, by design: the four keys are read but not
 * measured, and nothing may reach a reader before a corpus-scale verdict lands
 * in `docs/DATA-VERDICTS.md`. `resourceSampleHasNoConsumer.test.ts` is what
 * enforces that ordering.
 */
export function readDerivedResourceSamples(
  raw: unknown,
  matchId: number,
): DerivedResourceSample[] | undefined {
  const parsed = resourceSamplesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.resourceSamples;
}

/**
 * The TIME-AWARE ownership stream of a stored row (SPEC-0086 Task 2,
 * 01.3-09) — one row per unit an alive hero owned at a given second, beside
 * the aggregate `readDerivedOwnedUnits` above (which this does not replace).
 *
 * Same absence contract as `readDerivedResourceSamples`: `undefined` for a
 * row parsed before this stream existed. An EMPTY array is a real answer —
 * a hero who owned nothing at every second this parse observed him alive —
 * and the two must not collapse into one.
 *
 * No consumer reads this yet, by design: `ownedUnitSampleHasNoConsumer.test.ts`
 * enforces the ordering. The named consumers — dominated-creep impact, the
 * damage/mitigation matrix — are deferred by CONTEXT.md until "і тільки
 * після цього планувати наступний крок".
 */
export function readDerivedOwnedUnitSamples(
  raw: unknown,
  matchId: number,
): DerivedOwnedUnitSample[] | undefined {
  const parsed = ownedUnitSamplesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.ownedUnitSamples;
}

/**
 * SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor readers, in the
 * `readDerivedItemUses` shape: safeParse, throw `DerivedReplayShapeError`
 * with `describe(...)` on failure, return the parsed key. Same absence
 * contract as every stream beside them — `undefined` for a row banked
 * before this parser version, NOT backfilled, and an empty array is a real
 * answer distinct from absence.
 *
 * No consumer reads any of these yet, by design:
 * `resourceSampleHasNoConsumer.test.ts` enforces the ordering rather than
 * leaving it remembered — the named consumers (the healing matrix,
 * microcontrol, the damage/mitigation matrix) are deferred by CONTEXT.md
 * until the inventory is complete.
 */
export function readDerivedHeals(
  raw: unknown,
  matchId: number,
): DerivedHealEvent[] | undefined {
  const parsed = healsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.heals;
}

export function readDerivedAbilityCasts(
  raw: unknown,
  matchId: number,
): DerivedAbilityCast[] | undefined {
  const parsed = abilityCastsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.abilityCasts;
}

export function readDerivedAbilityTriggers(
  raw: unknown,
  matchId: number,
): DerivedAbilityTrigger[] | undefined {
  const parsed = abilityTriggersSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.abilityTriggers;
}

export function readDerivedCriticalDamage(
  raw: unknown,
  matchId: number,
): DerivedCriticalDamage[] | undefined {
  const parsed = criticalDamageSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.criticalDamage;
}

export function readDerivedPlayerStats(
  raw: unknown,
  matchId: number,
): DerivedPlayerStatsEvent[] | undefined {
  const parsed = playerStatsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.playerStats;
}

export function readDerivedTeamBuildingKills(
  raw: unknown,
  matchId: number,
): DerivedTeamBuildingKill[] | undefined {
  const parsed = teamBuildingKillsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.teamBuildingKills;
}

export function readDerivedKillStreaks(
  raw: unknown,
  matchId: number,
): DerivedKillStreak[] | undefined {
  const parsed = killStreaksSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.killStreaks;
}

export function readDerivedMultiKills(
  raw: unknown,
  matchId: number,
): DerivedMultiKill[] | undefined {
  const parsed = multiKillsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.multiKills;
}

export function readDerivedBuybacks(
  raw: unknown,
  matchId: number,
): DerivedBuyback[] | undefined {
  const parsed = buybacksSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.buybacks;
}

export function readDerivedFirstBloods(
  raw: unknown,
  matchId: number,
): DerivedFirstBlood[] | undefined {
  const parsed = firstBloodsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.firstBloods;
}

export function readDerivedGameStates(
  raw: unknown,
  matchId: number,
): DerivedGameStateEvent[] | undefined {
  const parsed = gameStatesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.gameStates;
}

/**
 * Phase 1.5, 01.5-03 (D-01/D-04). The Dota client's own post-match
 * scoreboard, in the `readDerivedOwnedUnitSamples` shape: safeParse, throw
 * `DerivedReplayShapeError` with `describe(...)` on failure, return the
 * parsed key. Same absence contract as every stream beside it — `undefined`
 * for a row banked before this parser version, NOT backfilled, and an empty
 * array is a real answer distinct from absence. Unlike the eleven read-floor
 * readers above it, this one IS wired into `readParsedReplay` below — see
 * that function's own comment for why.
 */
export function readDerivedMatchMetadataPlayers(
  raw: unknown,
  matchId: number,
): DerivedMatchMetadataPlayer[] | undefined {
  const parsed = matchMetadataPlayersSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.matchMetadataPlayers;
}

/**
 * Phase 1.5, 01.5-04 (D-02). The dynamic game-events key bag, in
 * `readDerivedMatchMetadataPlayers`'s own shape: safeParse, throw
 * `DerivedReplayShapeError` with `describe(...)` on failure, return the
 * parsed key. Same absence contract as every stream beside it — `undefined`
 * for a row banked before this parser version, NOT backfilled, and an empty
 * array is a real answer distinct from absence. Unlike `matchMetadataPlayers`,
 * this one has NO named consumer yet — `readParsedReplay` below still wires
 * it in (so a future consumer needs no plumbing change), but
 * `resourceSampleHasNoConsumer.test.ts` pins that nothing reads it.
 */
export function readDerivedGameEvents(
  raw: unknown,
  matchId: number,
): DerivedGameEvent[] | undefined {
  const parsed = gameEventsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.gameEvents;
}

/**
 * Per-second hero possession and cooldown state as the parser banked it
 * (Phase 1.1 Tier B), RE-JOINED at this read edge into the same
 * `DerivedItemStateSample[]` shape the pre-SPEC-0085 single-key wire produced.
 *
 * Since SPEC-0085 (01.3-06) the STORED payload carries this stream as two
 * keys — `itemStateDescriptors` (the static half, minted once per distinct
 * tuple) and `itemStates` (the volatile half, a `ref` per tick) — but the
 * DOMAIN shape this function returns has not moved: `availabilityFactor`
 * (`apps/api/src/corpus/episodeFacts.ts`) reads exactly the same six names —
 * `row.slots`, `slot.kind`, `slot.playerOwnerId`, `slot.cooldown`,
 * `slot.className`, `slot.slot` — it always has. This is a WIRE and STORAGE
 * change, never a domain-type change.
 *
 * Same absence contract as every stream beside it, with two additions this one
 * turns on:
 *
 * - **`null` is not `0` on any slot field.** The parser marshals «the wire said
 *   nothing» as an explicit `null` and a wire zero as `0`, and the schema keeps
 *   them apart with `.nullable()` rather than `.optional()`. The field that
 *   makes it matter is `cooldownLength`, whose literal `0` is a reading about
 *   an item ON cooldown — 64 such slot-seconds in the parse of 8916184747, one
 *   of them a Teleport Scroll 52.6 s from ready. Never «no cooldown».
 * - **The two legs of the join are not equally proven.** Items carry two
 *   independent owner derivations (99.8% agreement); abilities carry one, and
 *   the 100.0% serial check that stands beside it falsifies the RESOLUTION, not
 *   the OWNERSHIP. `playerOwnerId` is `null` on every ability slot, which is
 *   where that asymmetry becomes visible in the data.
 *
 * No consumer reads this, by design: the JOIN has a verdict in
 * `docs/DATA-VERDICTS.md`, but what the fields are WORTH as a coaching signal
 * does not, and nothing may reach a reader before that second verdict exists.
 * `resourceSampleHasNoConsumer.test.ts` is what enforces the ordering.
 */
export function readDerivedItemStates(
  raw: unknown,
  matchId: number,
): DerivedItemStateSample[] | undefined {
  // The legacy sniff, BEFORE the strict parse. A row banked with the
  // pre-SPEC-0085 possession shape carries a slot object holding `className`
  // rather than `ref`, and the strict schemas below would otherwise just
  // silently strip every field they do not name and return empty-looking
  // slots rather than surfacing the real problem. A DUAL-shape reader was
  // considered and rejected: accepting both shapes hides a half-migrated
  // corpus, which is the exact confusion `stream_manifest` (Plan 07) exists
  // to end — so the old shape is refused by name instead.
  if (payloadCarriesLegacyPossessionShape(raw)) {
    throw new DerivedReplayShapeError(
      matchId,
      "row was banked with the pre-SPEC-0085 possession shape (a slot carries " +
        "className rather than ref) — re-bank it with `pnpm replay:reparse-local`",
    );
  }

  const parsedDescriptors = itemStateDescriptorsSchema.safeParse(raw);
  if (!parsedDescriptors.success) {
    throw new DerivedReplayShapeError(
      matchId,
      describe(parsedDescriptors.error.issues),
    );
  }
  const parsedSamples = itemStatesSchema.safeParse(raw);
  if (!parsedSamples.success) {
    throw new DerivedReplayShapeError(
      matchId,
      describe(parsedSamples.error.issues),
    );
  }
  const samples = parsedSamples.data.itemStates;
  // `itemStateDescriptors` is not an eleventh stream in `readParsedReplay`'s
  // ten-stream absence rule below — it is the OTHER HALF of this one. A
  // payload with neither key, or with descriptors but no samples, returns
  // `undefined` on the same terms as every sibling stream.
  if (samples === undefined) return undefined;

  const descriptorsByRef = new Map(
    (parsedDescriptors.data.itemStateDescriptors ?? []).map((descriptor) => [
      descriptor.ref,
      descriptor,
    ]),
  );
  return samples.map((sample) => ({
    timeSeconds: sample.timeSeconds,
    heroId: sample.heroId,
    slots: sample.slots.map((delta) => {
      const descriptor = descriptorsByRef.get(delta.ref);
      if (descriptor === undefined) {
        throw new DerivedReplayShapeError(
          matchId,
          `itemState slot at ${sample.timeSeconds}s for hero ${sample.heroId} ` +
            `references ref ${delta.ref}, which no itemStateDescriptor names — ` +
            "a dangling ref is corruption, not absence",
        );
      }
      return {
        kind: descriptor.kind,
        slot: descriptor.slot,
        className: descriptor.className,
        cooldown: delta.cooldown,
        cooldownLength: descriptor.cooldownLength,
        level: descriptor.level,
        manaCost: descriptor.manaCost,
        frozenCooldown: delta.frozenCooldown,
        indefiniteCooldown: delta.indefiniteCooldown,
        playerOwnerId: descriptor.playerOwnerId,
      };
    }),
  }));
}

/**
 * Structural detection of a row banked BEFORE SPEC-0085 (01.3-06) — a slot
 * object carrying `className` directly rather than a `ref` into a separate
 * descriptor table. Checked on the shape rather than on `parser_version`
 * (which lives in a different column this function is never given), so the
 * refusal works from the payload alone.
 */
function payloadCarriesLegacyPossessionShape(raw: unknown): boolean {
  if (typeof raw !== "object" || raw === null) return false;
  const itemStates = (raw as Record<string, unknown>).itemStates;
  if (!Array.isArray(itemStates) || itemStates.length === 0) return false;
  const firstSample = itemStates[0];
  if (typeof firstSample !== "object" || firstSample === null) return false;
  const slots = (firstSample as Record<string, unknown>).slots;
  if (!Array.isArray(slots) || slots.length === 0) return false;
  const firstSlot = slots[0];
  return (
    typeof firstSlot === "object" && firstSlot !== null && !("ref" in firstSlot)
  );
}

/**
 * The ONE absence rule for turning a stored row into the analyzer's
 * `ParsedReplay` — shared by the live path (`reportService.loadParsedReplay`)
 * and the measurement harness (`reportCandidates`), because the two diverged
 * once: the harness dropped every stream whenever `creepDeaths` was absent,
 * so a finding could ship, work on the route, and still read as "no change"
 * in the tool that measures the floor — the SPEC-0039 defect wearing a
 * different hat, caught by SPEC-0043 §D.
 *
 * The rule: any one stream present ⇒ a `ParsedReplay`. `creepDeaths` degrades
 * to `[]` (the duel needs 12 contested creeps, so an empty stream is as
 * silent as none), while `heroDeaths`, `itemPurchases`, `itemUses`, `damage`,
 * `modifiers`, `playerRanks`, `goldLostSteps`, `resourceSamples`,
 * `itemStates`, `ownedUnitSamples`, `matchMetadataPlayers`, `gameEvents` and
 * `heals` stay ABSENT when never written — "this parse never looked" must
 * not read as "nothing happened". All fourteen absent ⇒ `undefined`. Throws
 * `DerivedReplayShapeError` on a malformed row: the degradation policy
 * belongs to the caller. `itemStateDescriptors` (SPEC-0085, 01.3-06) is not
 * a fifteenth stream in this rule — it is the other half of `itemStates`,
 * and `readDerivedItemStates` already folds it in before this function ever
 * sees the result.
 *
 * `matchMetadataPlayers` (Phase 1.5, 01.5-03, D-01/D-04) is the first of the
 * eleven-read-floor-style streams to reach THIS composition — every other
 * stream added since SPEC-0086 (`abilityCasts`, ...) deliberately stayed off
 * `ParsedReplay` because it had no named consumer yet
 * (`resourceSampleHasNoConsumer.test.ts`'s own family of pins). The
 * per-player scoreboard is different: it is the dialogue-evidence input this
 * plan's own objective names, so it joins the composition here rather than
 * waiting beside its siblings.
 *
 * `gameEvents` (Phase 1.5, 01.5-04, D-02) joins the composition too, but for
 * a DIFFERENT reason than `matchMetadataPlayers` — it has NO named consumer
 * yet (no name in this layer has a referee, `docs/REPLAY-FIELD-BARS.md`
 * § "The game-events bar"). It is wired here anyway, ahead of a consumer,
 * so the plumbing exists once the referee work lands; until then
 * `resourceSampleHasNoConsumer.test.ts` pins that nothing reads it, on
 * `resourceSamples`/`itemStates`/`ownedUnitSamples`'s own precedent.
 *
 * `heals` (Phase 7, 07-06) joins for the same reason `matchMetadataPlayers`
 * did: it now HAS a named consumer, `healingService.ts`'s `buildMatchHealing`
 * — see {@link ParsedReplay}'s own field comment for why wiring it in here
 * does not need `resourceSampleHasNoConsumer.test.ts`'s heal-stream row
 * touched.
 */
export function readParsedReplay(
  raw: unknown,
  match: Pick<Match, "matchId" | "durationSeconds" | "players">,
): ParsedReplay | undefined {
  const creepDeaths = readDerivedCreepDeaths(raw, match.matchId);
  const heroDeaths = readDerivedHeroDeaths(raw, match.matchId);
  const itemPurchases = readDerivedItemPurchases(raw, match.matchId);
  const itemUses = readDerivedItemUses(raw, match.matchId);
  const damage = readDerivedDamage(raw, match.matchId);
  const modifiers = readDerivedModifiers(raw, match.matchId);
  const playerRanks = readDerivedPlayerRanks(raw, match.matchId);
  const goldLostSteps = readDerivedGoldLostSteps(raw, match.matchId);
  const resourceSamples = readDerivedResourceSamples(raw, match.matchId);
  const itemStates = readDerivedItemStates(raw, match.matchId);
  // SPEC-0086 Task 3 (01.3-09). Stays ABSENT when never written, on
  // itemStates's own terms — this does not add a consumer:
  // `ownedUnitSampleHasNoConsumer.test.ts` scans routes, services and
  // analysis, none of which read `ParsedReplay.ownedUnitSamples`, on the
  // exact precedent `resourceSamples`/`playerRanks` already set inside this
  // same composition.
  const ownedUnitSamples = readDerivedOwnedUnitSamples(raw, match.matchId);
  // Phase 1.5, 01.5-03 (D-01/D-04). See this function's own doc comment for
  // why this stream, unlike its eleven-read-floor siblings, IS wired here.
  const matchMetadataPlayers = readDerivedMatchMetadataPlayers(
    raw,
    match.matchId,
  );
  // Phase 1.5, 01.5-04 (D-02). See this function's own doc comment for why
  // this stream is wired here too, on different terms than
  // matchMetadataPlayers beside it.
  const gameEvents = readDerivedGameEvents(raw, match.matchId);
  // Phase 7, 07-06. See this function's own doc comment for why this stream
  // now joins the composition.
  const heals = readDerivedHeals(raw, match.matchId);
  if (
    creepDeaths === undefined &&
    heroDeaths === undefined &&
    itemPurchases === undefined &&
    itemUses === undefined &&
    damage === undefined &&
    modifiers === undefined &&
    playerRanks === undefined &&
    goldLostSteps === undefined &&
    resourceSamples === undefined &&
    itemStates === undefined &&
    ownedUnitSamples === undefined &&
    matchMetadataPlayers === undefined &&
    gameEvents === undefined &&
    heals === undefined
  ) {
    return undefined;
  }
  return {
    creepDeaths: creepDeaths ?? [],
    playback: readDerivedPlayback(raw, match),
    ...(heroDeaths === undefined ? {} : { heroDeaths }),
    ...(itemPurchases === undefined ? {} : { itemPurchases }),
    ...(itemUses === undefined ? {} : { itemUses }),
    ...(damage === undefined ? {} : { damage }),
    ...(modifiers === undefined ? {} : { modifiers }),
    ...(playerRanks === undefined ? {} : { playerRanks }),
    ...(goldLostSteps === undefined ? {} : { goldLostSteps }),
    ...(resourceSamples === undefined ? {} : { resourceSamples }),
    ...(itemStates === undefined ? {} : { itemStates }),
    ...(ownedUnitSamples === undefined ? {} : { ownedUnitSamples }),
    ...(matchMetadataPlayers === undefined ? {} : { matchMetadataPlayers }),
    ...(gameEvents === undefined ? {} : { gameEvents }),
    ...(heals === undefined ? {} : { heals }),
  };
}
