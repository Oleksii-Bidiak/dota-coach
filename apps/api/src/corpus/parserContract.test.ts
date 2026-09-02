import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  bracketFromRankTier,
  isLaneCreepName,
  isStructureName,
  repairKillerKind,
  type DerivedHeroDeath,
  type Match,
} from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import {
  readDerivedCreepDeaths,
  readDerivedPlayback,
} from "./readDerivedPlayback";
import {
  CREEP_DEATHS_UNAVAILABLE_PREFIX,
  OWNED_UNITS_PREFIX,
} from "./replayParse";

/**
 * The TypeScript half of the cross-language contract. The Go half is
 * `services/replay-parser/cmd/replay-parser/contract_test.go`, and both read
 * the SAME `services/replay-parser/contract.json` — which is the only reason
 * either is worth running. A field renamed on one side alone now fails on the
 * other, where before it compiled everywhere and was silently dropped by zod
 * into a corpus that cannot be re-acquired.
 *
 * These assertions are deliberately BEHAVIOURAL rather than introspective: a
 * test that read `schema.shape` would pin zod's internals, and what matters is
 * that a payload carrying exactly the contract's fields survives the real read
 * path with every field intact.
 */

interface StreamContract {
  goType: string;
  required: string[];
  optional: string[];
  questions: Record<string, string>;
}

interface ParserContract {
  markers: { creepDeathsUnavailable: string; ownedUnits: string };
  nameClassification: {
    laneCreep: string[];
    structure: string[];
    neither: string[];
  };
  streams: Record<string, StreamContract>;
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");

const contract = JSON.parse(
  readFileSync(join(repoRoot, "services/replay-parser/contract.json"), "utf8"),
) as ParserContract;

const match = {
  matchId: 8_845_485_881,
  durationSeconds: 2773,
  players: [{ steamAccountId: 1_088_267_496, heroId: 8, isRadiant: false }],
} as unknown as Pick<Match, "matchId" | "durationSeconds" | "players">;

/** A value for every field the contract names, typed as the read path expects. */
const sampleValues: Record<string, unknown> = {
  timeSeconds: 601,
  heroId: 8,
  x: 127.5,
  y: 186,
  clockSeconds: 601,
  target: "npc_dota_creep_goodguys_ranged",
  attackerHeroId: 8,
  attackerIsIllusion: false,
  isDeny: false,
  value: 44,
  lastHits: 37,
  eventLocation: 0,
  neutralCampType: 0,
  attackerUnit: "npc_dota_lone_druid_bear1",
  // The measured SPEC-0041 case: a hero killed by a team-2 mud golem, which is
  // Enchantress's dominated creep, so the killer resolves to HER.
  victimHeroId: 26,
  killerKind: "dominated-neutral",
  killerTeam: 2,
  killerUnit: "npc_dota_neutral_mud_golem",
  killerHeroId: 58,
  // SPEC-0086 Task 1 (01.3-09). heroDeath's 31 widened fields not already
  // covered by a shared name above.
  victimUnit: "npc_dota_hero_skeleton_king",
  // Deliberately different from killerTeam (2), so a swapped-field bug
  // would fail this generic round trip instead of passing by coincidence.
  victimTeam: 3,
  victimIsHero: true,
  victimIsIllusion: false,
  victimIsBuilding: false,
  // Paired with the fixture's own `killerKind: "dominated-neutral"` below —
  // the log never flags a dominated neutral's killer a hero.
  killerIsHero: false,
  killerIsIllusion: false,
  // The rarer, more informative reading: most deaths do NOT reincarnate, so
  // `true` is the value a stray `?? false` would fail to distinguish.
  willReincarnate: true,
  // The log's own unadjusted timestamp, deliberately not equal to
  // `timeSeconds` (601) — the two are related but not identical once the
  // horn offset is applied, and a fixture where they matched would agree
  // with a read path that had quietly aliased one field to the other.
  timestampRaw: 601.933349609375,
  // SPEC-0086 Task 2/3 (01.3-09). ownedUnitSample's fields not already
  // covered by a shared name above.
  ownerHeroId: 8,
  class: "CDOTA_Unit_SpiritBear",
  label: "spirit_bear",
  // (40 << 32) | 1 — an entity index/serial pair well past int32 range, so
  // a read path that had quietly narrowed the wire's number would fail this
  // fixture rather than pass on a small, unrepresentative one.
  unitId: 171_798_691_841,
  // SPEC-0044: the item is a Valve key and the USER comes from a different wire
  // field than a purchase's buyer, which is the whole reason this stream is
  // separate rather than a flag on the other one.
  item: "item_tpscroll",
  userHeroId: 8,
  // SPEC-0045: the wire verbatim. A hero id is absent rather than 0 when the
  // unit is not a hero, so the values here are the RESOLVED case — the absent
  // one is covered by the round-trip test below, which builds required-only.
  targetUnit: "npc_dota_hero_lich",
  targetHeroId: 31,
  attackerTeam: 2,
  targetTeam: 3,
  health: 566,
  damageType: 2,
  damageCategory: 0,
  networth: 643,
  damageSource: "npc_dota_hero_juggernaut",
  targetSource: "npc_dota_hero_lich",
  inflictor: "juggernaut_blade_dance",
  attackerIsHero: true,
  attackerHasScepter: false,
  targetIsHero: true,
  targetIsIllusion: false,
  targetIsBuilding: false,
  targetIsSelf: false,
  atNightTime: false,
  isUltimateAbility: false,
  spellGeneratedAttack: true,
  // The fog pair, and the one place a `false` MUST survive the read path: it
  // means "the wire says this side could not see it", which is a different
  // answer from absent.
  visibleToRadiant: true,
  visibleToDire: false,
  buildingType: 1,
  spellEvaded: false,
  longRangeKill: false,
  event: "add",
  modifier: "modifier_lich_frost_nova_slow",
  bearerUnit: "npc_dota_hero_juggernaut",
  sourceUnit: "npc_dota_hero_lich",
  bearerHeroId: 8,
  sourceHeroId: 31,
  bearerTeam: 2,
  sourceTeam: 3,
  stackCount: 0,
  bearerIsHero: true,
  bearerIsIllusion: false,
  bearerIsSelf: false,
  sourceIsHero: true,
  sourceIsIllusion: false,
  hiddenModifier: false,
  modifierHidden: false,
  modifierAbility: "lich_frost_nova",
  modifierDuration: 3,
  stunDuration: 2.6,
  // `-1` is a real reading and must not be bounded away.
  slowDuration: -1,
  modifierElapsedDuration: 5.43,
  modifierPurged: false,
  modifierPurgeAbility: "abaddon_aphotic_shield",
  modifierPurgeNpc: "npc_dota_hero_abaddon",
  modifierPurgedDuration: 0.37,
  silenceModifier: false,
  rootModifier: false,
  invisibilityModifier: false,
  armorDebuffModifier: false,
  motionControllerModifier: false,
  auraModifier: false,
  noPhysicalDamageModifier: false,
  neutralCampTeam: 3,
  unitStatusLabel: 3,
  // SPEC-0050, and these two values are chosen to be the DANGEROUS row rather
  // than a typical one: slot 10 is the eleventh slot nothing may assume away,
  // and rank tier 0 is the reading that `omitempty`, a zod `.positive()`, or a
  // falsy check would each delete on its own. The generic round-trip test below
  // is therefore acceptance criterion 1 of the spec.
  slot: 10,
  rankTier: 0,
  // SPEC-0067, and `from` is chosen on exactly the same principle: 0 is the
  // FIRST gold a player ever loses, so it is the reading an `omitempty`, a zod
  // `.positive()` or a falsy check would each delete on its own. `to` is a real
  // step off that zero, so the pair also proves the two fields do not collapse.
  from: 0,
  to: 213,
  // Phase 1.1 Tier A. `health` is already above (the damage stream names it
  // too, and the two mean the same thing — the target's health), so only the
  // denominator is new here. It is deliberately LARGER than that 566: a row
  // whose `health <= maxHealth` is the invariant the tracer asserts on a real
  // replay, and a fixture that violated it would make this test agree with a
  // parser that had the two fields swapped.
  maxHealth: 2200,
  // Fractional on purpose: `m_flMana` is a `float32` on the wire, so a fixture
  // of whole numbers would agree with a read edge that had quietly rounded it.
  mana: 137.5,
  maxMana: 824.0008,
  // Plan 04 (01.3-04). The MEASURED pair from
  // docs/generated/replay-schema.json's CDOTA_Unit_Hero_Broodmother sample.
  // `-1` is deliberate in the SPEC-0050 dangerous `slot: 10` tradition: a
  // non-negative bound sneaked into the schema later fails on this fixture
  // instead of passing everywhere.
  physicalArmor: -1,
  magicalResistance: 25,
  // Phase 1.1 swing two. `level` is NOT here — `itemStateDescriptor` already
  // contributes it (`level: 1`, below), this map is keyed by FIELD NAME across
  // every stream, and a second `level:` would silently shadow it exactly as the
  // Tier B `slot: 15` once shadowed SPEC-0050's deliberately dangerous
  // `slot: 10`. A level of 1 is a valid hero level as well as a valid ability
  // level, so the shared fixture is a true reading on both streams.
  //
  // `xp: 0` is chosen on the same principle `from: 0` and `rankTier: 0` are:
  // every hero carries it at 0:00, so it is the reading an `omitempty`, a zod
  // `.positive()` or a falsy check would each delete on its own.
  xp: 0,
  // Non-zero on purpose, and the pair with `xp: 0` is deliberate: a fixture
  // where both were 0 would agree with a read path that had collapsed the two
  // columns into one.
  abilityPoints: 3,
  // A MEASURED facet key from the shipped parse of 8916184747, as a STRING —
  // the whole point of the field. A numeric fixture here would pass against a
  // read path that had quietly widened a `uint64` into a JavaScript number,
  // which is the SPEC-0066 mistake this column exists to avoid.
  facetKey: "60129542144",
  // Phase 1.1 Tier B. `slots` is the whole nested payload, and its element is
  // pinned separately through the `itemStateDescriptor`/`itemStateDelta`
  // contract entries below (SPEC-0085, 01.3-06) — a fixture here that
  // invented its own shape would agree with a read path that had drifted
  // from the Go struct, which is the exact failure this file exists to
  // prevent.
  slots: [],
  // SPEC-0085 (01.3-06). The join key shared by `itemStateDescriptor` and
  // `itemStateDelta` — a `SlotDelta.ref` names the `SlotDescriptor` carrying
  // this same value.
  ref: 3,
  kind: "item",
  // NO `slot` key here on purpose. `playerRank` already contributes one
  // (`slot: 10`, above), this map is keyed by FIELD NAME across every stream,
  // and a second `slot:` would silently shadow it — leaving SPEC-0050's
  // acceptance criterion 1 asserting against whatever value happened to be
  // last, while still passing, because both sides of that assertion read the
  // same shadowed entry. Two streams sharing a field name share its fixture,
  // and 10 is a valid item slot as well as the eleventh rank slot.
  className: "CDOTA_Item_TeleportScroll",
  // The MEASURED pair from the shipped parse of 8916184747: a Teleport Scroll
  // 52.6 s from ready whose `m_flCooldownLength` the wire published as a
  // literal 0. It is the fixture on purpose — a tidy `cooldownLength: 100`
  // would agree with a read path that had quietly turned the wire 0 into a
  // missing value, and that is the one mistake SPEC-0080 §A2b measured.
  cooldown: 52.64354705810547,
  cooldownLength: 0,
  level: 1,
  manaCost: 75,
  frozenCooldown: false,
  indefiniteCooldown: false,
  // A REAL owner id from that parse, and deliberately not 0: 0 is a valid
  // player slot, so a fixture of 0 could not tell a present owner from an
  // absent one.
  playerOwnerId: 16,
  // SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor streams' fields
  // not already covered by a shared name above.
  healFromLifesteal: true,
  healFromRegen: false,
  abilityLevel: 3,
  isAbilityToggleOn: true,
  isAbilityToggleOff: false,
  usesCharges: true,
  obsWardsPlaced: 1,
  totalUnitDeathCount: 4,
  // The eleven's own attacker/target flags — literal Go-case of the wire
  // name (`is_attacker_hero` -> `IsAttackerHero`), distinct from `damage`'s
  // and `modifierEvent`'s pre-existing `attackerIsHero`/`targetIsHero`/etc.
  // (a subject-first rename those two streams chose independently).
  isAttackerHero: true,
  isAttackerIllusion: false,
  isTargetHero: true,
  isTargetIllusion: false,
  isTargetBuilding: false,
};

/** A death the parser could not place — the only input the repair reads. */
const otherDeath = (killerUnit: string): DerivedHeroDeath => ({
  timeSeconds: 900,
  clockSeconds: 900,
  victimHeroId: 26,
  killerKind: "other",
  killerTeam: 3,
  killerUnit,
});

function build(
  stream: StreamContract,
  fields: string[],
): Record<string, unknown> {
  return Object.fromEntries(
    fields.map((field) => {
      expect(
        sampleValues,
        `contract names ${stream.goType}.${field} but this test has no value for it`,
      ).toHaveProperty(field);
      return [field, sampleValues[field]];
    }),
  );
}

describe("the parser contract", () => {
  it("names the same stdout markers the parser prints", () => {
    // The whole status protocol: "positions are sound, the creep stream is
    // withheld" travels as a stdout prefix because `go run` eats exit codes.
    // A stray character makes the caller ignore the line and bank a partial
    // parse as a complete one.
    expect(CREEP_DEATHS_UNAVAILABLE_PREFIX).toBe(
      contract.markers.creepDeathsUnavailable,
    );
    expect(OWNED_UNITS_PREFIX).toBe(contract.markers.ownedUnits);
  });

  it("carries every position field through the read path", () => {
    const stream = contract.streams.positionSample!;
    const positions = [build(stream, [...stream.required, ...stream.optional])];

    const playback = readDerivedPlayback({ positions }, match);

    expect(playback.players[0]?.positions).toEqual([
      { timeSeconds: 601, x: 127.5, y: 186 },
    ]);
  });

  it("carries every creep-death field through the read path, optional ones included", () => {
    // `attackerUnit` is the one that matters here and the reason the schema
    // lists it: a zod object STRIPS keys it does not name, so an optional field
    // left out of the schema disappears without an error anywhere.
    const stream = contract.streams.creepDeath!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedCreepDeaths(
      { positions: [], creepDeaths: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every hero-death field through the read path", async () => {
    // `killerHeroId` is the field the whole spec exists for, and it is optional
    // — so it is exactly the one a zod object would strip without a word.
    const { readDerivedHeroDeaths } = await import("./readDerivedPlayback");
    const stream = contract.streams.heroDeath!;
    const fields = [...stream.required, ...stream.optional];

    const deaths = readDerivedHeroDeaths(
      { positions: [], heroDeaths: [build(stream, fields)] },
      match.matchId,
    );

    expect(deaths).toHaveLength(1);
    for (const field of fields) {
      expect(deaths?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("reads a legacy 7-key heroDeath row without throwing, and yields undefined for a new field", async () => {
    // The frozen 1,162 made executable. 473 of them carry hero-death rows,
    // all with episode facts, and none of their replays can ever be
    // re-parsed — the ORIGINAL seven-tag shape must keep reading forever.
    const { readDerivedHeroDeaths } = await import("./readDerivedPlayback");

    const deaths = readDerivedHeroDeaths(
      {
        positions: [],
        heroDeaths: [
          {
            timeSeconds: 601,
            clockSeconds: 601,
            victimHeroId: 26,
            killerKind: "dominated-neutral",
            killerTeam: 2,
            killerUnit: "npc_dota_neutral_mud_golem",
            killerHeroId: 58,
          },
        ],
      },
      match.matchId,
    );

    expect(deaths).toHaveLength(1);
    expect(deaths?.[0]?.victimHeroId).toBe(26);
    expect(deaths?.[0]?.killerHeroId).toBe(58);
    // Every one of the 31 widened fields is undefined on a legacy row — not
    // a thrown DerivedReplayShapeError, and not a fabricated default.
    for (const field of [
      "victimUnit",
      "victimTeam",
      "victimIsHero",
      "victimIsIllusion",
      "victimIsBuilding",
      "killerIsHero",
      "killerIsIllusion",
      "targetIsSelf",
      "damageSource",
      "targetSource",
      "inflictor",
      "value",
      "health",
      "networth",
      "lastHits",
      "damageType",
      "damageCategory",
      "eventLocation",
      "atNightTime",
      "attackerHasScepter",
      "willReincarnate",
      "isUltimateAbility",
      "spellGeneratedAttack",
      "longRangeKill",
      "visibleToRadiant",
      "visibleToDire",
      "neutralCampTeam",
      "neutralCampType",
      "buildingType",
      "totalUnitDeathCount",
      "timestampRaw",
    ] as const) {
      expect(
        (deaths?.[0] as unknown as Record<string, unknown>)[field],
        `legacy row unexpectedly carries ${field}`,
      ).toBeUndefined();
    }
  });

  it("carries every owned-unit-sample field through the read path", async () => {
    // SPEC-0086 Task 2/3 (01.3-09). The time-aware sibling of ownedUnit.
    const { readDerivedOwnedUnitSamples } =
      await import("./readDerivedPlayback");
    const stream = contract.streams.ownedUnitSample!;
    const fields = [...stream.required, ...stream.optional];

    const samples = readDerivedOwnedUnitSamples(
      { positions: [], ownedUnitSamples: [build(stream, fields)] },
      match.matchId,
    );

    expect(samples).toHaveLength(1);
    for (const field of fields) {
      expect(samples?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("keeps an absent owned-unit-sample stream absent, and an empty one empty", async () => {
    // SPEC-0086 Task 2/3 (01.3-09), on readDerivedResourceSamples's own
    // absence contract: `undefined` = a row parsed before this stream
    // existed, `[]` = a real answer — a hero who owned nothing at every
    // observed second.
    const { readDerivedOwnedUnitSamples } =
      await import("./readDerivedPlayback");

    expect(
      readDerivedOwnedUnitSamples({ positions: [] }, match.matchId),
    ).toBeUndefined();
    expect(
      readDerivedOwnedUnitSamples(
        { positions: [], ownedUnitSamples: [] },
        match.matchId,
      ),
    ).toEqual([]);
  });

  it("carries every item-use field through the read path", async () => {
    const { readDerivedItemUses } = await import("./readDerivedPlayback");
    const stream = contract.streams.itemUse!;
    const fields = [...stream.required, ...stream.optional];

    const uses = readDerivedItemUses(
      { positions: [], itemUses: [build(stream, fields)] },
      match.matchId,
    );

    expect(uses).toHaveLength(1);
    for (const field of fields) {
      expect(uses?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("keeps an absent item-use stream absent rather than empty", async () => {
    // The distinction this stream exists for, at the read edge: `[]` says the
    // parser looked and nobody used an item, which for a row banked before
    // SPEC-0044 is a fabricated answer to «did they have one». That fabrication
    // is what withdrew `items.tp-discipline`.
    const { readDerivedItemUses } = await import("./readDerivedPlayback");

    expect(
      readDerivedItemUses({ positions: [] }, match.matchId),
    ).toBeUndefined();
    expect(
      readDerivedItemUses({ positions: [], itemUses: [] }, match.matchId),
    ).toEqual([]);
  });

  it("carries every damage field through the read path", async () => {
    const { readDerivedDamage } = await import("./readDerivedPlayback");
    const stream = contract.streams.damage!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedDamage(
      { positions: [], damage: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
    // The distinction the pointer fields exist for: `false` has to arrive as
    // `false`, not be stripped or defaulted, or the fog signal is gone.
    expect(events?.[0]?.visibleToDire).toBe(false);
  });

  it("keeps a damage entry whose attacker is not a hero", async () => {
    // The majority case on this stream — creeps, towers, summons. The unit NAME
    // survives and the id is ABSENT rather than 0, which is what lets the entry
    // be attributed later instead of being credited to a hero nobody is.
    const { readDerivedDamage } = await import("./readDerivedPlayback");
    const stream = contract.streams.damage!;

    const events = readDerivedDamage(
      { positions: [], damage: [build(stream, stream.required)] },
      match.matchId,
    );

    expect(events?.[0]?.attackerHeroId).toBeUndefined();
    expect(events?.[0]?.attackerUnit).toBe("npc_dota_lone_druid_bear1");
  });

  it("carries every modifier field through the read path", async () => {
    const { readDerivedModifiers } = await import("./readDerivedPlayback");
    const stream = contract.streams.modifierEvent!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedModifiers(
      { positions: [], modifiers: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
    // The census finding, pinned at the read edge too: the bearer is the
    // entry's TARGET and the source is its ATTACKER.
    expect(events?.[0]?.bearerHeroId).toBe(8);
    expect(events?.[0]?.sourceHeroId).toBe(31);
  });

  it("refuses a modifier event outside the closed set", async () => {
    // Same refusal as `killerKind` below: an unknown value means the parser
    // banked an entry type nobody decided to bank, and a corpus that cannot be
    // re-parsed must not swallow it.
    const { readDerivedModifiers } = await import("./readDerivedPlayback");
    const stream = contract.streams.modifierEvent!;
    const row = build(stream, stream.required);

    expect(() =>
      readDerivedModifiers(
        { positions: [], modifiers: [{ ...row, event: "refresh" }] },
        match.matchId,
      ),
    ).toThrow(/unexpected shape/);
  });

  it("keeps absent damage and modifier streams absent rather than empty", async () => {
    // Every row banked before SPEC-0045 carries neither key. `[]` would claim
    // the parser looked and the match had no damage in it, which is false for
    // every Dota match ever played — the same fabrication that withdrew
    // `items.tp-discipline`, in a form that is easier to spot and just as easy
    // to introduce.
    const { readDerivedDamage, readDerivedModifiers } =
      await import("./readDerivedPlayback");

    expect(readDerivedDamage({ positions: [] }, match.matchId)).toBeUndefined();
    expect(
      readDerivedDamage({ positions: [], damage: [] }, match.matchId),
    ).toEqual([]);
    expect(
      readDerivedModifiers({ positions: [] }, match.matchId),
    ).toBeUndefined();
    expect(
      readDerivedModifiers({ positions: [], modifiers: [] }, match.matchId),
    ).toEqual([]);
  });

  it("carries every player-rank field through the read path", async () => {
    // The 11-slot round trip (SPEC-0050 acceptance criterion 1). `slot: 10` and
    // `rankTier: 0` are the fixture precisely because both are falsy: this is
    // the assertion that fails the moment anything on either side treats a zero
    // as a missing value.
    const { readDerivedPlayerRanks } = await import("./readDerivedPlayback");
    const stream = contract.streams.playerRank!;
    const fields = [...stream.required, ...stream.optional];

    const ranks = readDerivedPlayerRanks(
      { positions: [], playerRanks: [build(stream, fields)] },
      match.matchId,
    );

    expect(ranks).toHaveLength(1);
    for (const field of fields) {
      expect(ranks?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every gold-lost field through the read path, `from: 0` included", async () => {
    // SPEC-0067 acceptance criterion 1. `from: 0` is the fixture for the same
    // reason `rankTier: 0` is above — it is the reading the wire genuinely
    // produces on a player's first lost gold, and the one an `omitempty` or a
    // `.positive()` would silently delete into «never on the wire».
    const { readDerivedGoldLostSteps } = await import("./readDerivedPlayback");
    const stream = contract.streams.goldLostStep!;
    const fields = [...stream.required, ...stream.optional];

    const steps = readDerivedGoldLostSteps(
      { positions: [], goldLostSteps: [build(stream, fields)] },
      match.matchId,
    );

    expect(steps).toHaveLength(1);
    for (const field of fields) {
      expect(steps?.[0]).toHaveProperty(field, sampleValues[field]);
    }
    expect(steps?.[0]?.from).toBe(0);
  });

  it("keeps an absent gold-lost stream absent, and an empty one empty", async () => {
    // The same three states the rank stream needs, and here they carry a
    // second meaning: `[]` means the parse looked and this match produced no
    // step, which on a match where nobody ever died with gold in pocket is a
    // true reading and not a gap.
    const { readDerivedGoldLostSteps } = await import("./readDerivedPlayback");

    expect(
      readDerivedGoldLostSteps({ positions: [] }, match.matchId),
    ).toBeUndefined();
    expect(
      readDerivedGoldLostSteps(
        { positions: [], goldLostSteps: [] },
        match.matchId,
      ),
    ).toEqual([]);
  });

  it("carries every resource field through the read path", async () => {
    // Phase 1.1 Tier A. The whole point of the tracer: a payload carrying
    // exactly the contract's required fields survives the REAL read path with
    // every field intact — Go struct tag → contract.json → zod → typed row.
    const { readDerivedResourceSamples } =
      await import("./readDerivedPlayback");
    const stream = contract.streams.resourceSample!;
    const fields = [...stream.required, ...stream.optional];

    const samples = readDerivedResourceSamples(
      { positions: [], resourceSamples: [build(stream, fields)] },
      match.matchId,
    );

    expect(samples).toHaveLength(1);
    for (const field of fields) {
      expect(samples?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every heal field through the read path", async () => {
    // SPEC-0086, D-13 part 1 (01.3-08).
    const { readDerivedHeals } = await import("./readDerivedPlayback");
    const stream = contract.streams.heal!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedHeals(
      { positions: [], heals: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every ability-cast field through the read path", async () => {
    const { readDerivedAbilityCasts } = await import("./readDerivedPlayback");
    const stream = contract.streams.abilityCast!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedAbilityCasts(
      { positions: [], abilityCasts: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every ability-trigger field through the read path", async () => {
    const { readDerivedAbilityTriggers } =
      await import("./readDerivedPlayback");
    const stream = contract.streams.abilityTrigger!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedAbilityTriggers(
      { positions: [], abilityTriggers: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every critical-damage field through the read path", async () => {
    const { readDerivedCriticalDamage } = await import("./readDerivedPlayback");
    const stream = contract.streams.criticalDamage!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedCriticalDamage(
      { positions: [], criticalDamage: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every player-stats field through the read path", async () => {
    const { readDerivedPlayerStats } = await import("./readDerivedPlayback");
    const stream = contract.streams.playerStats!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedPlayerStats(
      { positions: [], playerStats: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every team-building-kill field through the read path", async () => {
    const { readDerivedTeamBuildingKills } =
      await import("./readDerivedPlayback");
    const stream = contract.streams.teamBuildingKill!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedTeamBuildingKills(
      { positions: [], teamBuildingKills: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every kill-streak field through the read path", async () => {
    const { readDerivedKillStreaks } = await import("./readDerivedPlayback");
    const stream = contract.streams.killStreak!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedKillStreaks(
      { positions: [], killStreaks: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every multikill field through the read path", async () => {
    const { readDerivedMultiKills } = await import("./readDerivedPlayback");
    const stream = contract.streams.multiKill!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedMultiKills(
      { positions: [], multiKills: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every buyback field through the read path", async () => {
    const { readDerivedBuybacks } = await import("./readDerivedPlayback");
    const stream = contract.streams.buyback!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedBuybacks(
      { positions: [], buybacks: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every first-blood field through the read path", async () => {
    const { readDerivedFirstBloods } = await import("./readDerivedPlayback");
    const stream = contract.streams.firstBlood!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedFirstBloods(
      { positions: [], firstBloods: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every game-state field through the read path", async () => {
    const { readDerivedGameStates } = await import("./readDerivedPlayback");
    const stream = contract.streams.gameState!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedGameStates(
      { positions: [], gameStates: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("keeps an absent heal stream absent rather than empty", async () => {
    // SPEC-0086, D-13 part 1 (01.3-08). The absent-vs-empty distinction
    // every floor stream carries — `undefined` for a row banked before this
    // parser version, `[]` a real answer for a match where nobody healed.
    const { readDerivedHeals } = await import("./readDerivedPlayback");

    expect(readDerivedHeals({ positions: [] }, match.matchId)).toBeUndefined();
    expect(
      readDerivedHeals({ positions: [], heals: [] }, match.matchId),
    ).toEqual([]);
  });

  it("names each fixture field exactly once", () => {
    // `sampleValues` is keyed by FIELD NAME across every stream, so two streams
    // that share a name share its fixture — and a second literal of the same
    // key silently wins, taking the first stream's chosen value with it.
    //
    // That failure cannot be caught at runtime: by the time the object exists
    // the duplicate has already collapsed, and every assertion of the form
    // `toHaveProperty(field, sampleValues[field])` compares the shadowed value
    // against itself and passes. Phase 1.1 Tier B hit exactly this — its
    // `slot: 15` shadowed SPEC-0050's deliberately dangerous `slot: 10` while
    // the whole file stayed green. So the check has to read the SOURCE.
    const source = readFileSync(fileURLToPath(import.meta.url), "utf8");
    const start = source.indexOf("const sampleValues");
    const end = source.indexOf("\n};", start);
    expect(start, "sampleValues literal not found").toBeGreaterThan(-1);
    const seen = new Map<string, number>();
    for (const [, key] of source
      .slice(start, end)
      .matchAll(/^ {2}([A-Za-z_][A-Za-z0-9_]*):/gm)) {
      seen.set(key!, (seen.get(key!) ?? 0) + 1);
    }
    expect([...seen].filter(([, count]) => count > 1)).toEqual([]);
    // And the anti-vacuity half: a regex that matched nothing would pass the
    // assertion above while checking nothing at all.
    expect(seen.size).toBeGreaterThan(40);
  });

  it("carries every possession field through the read path, slots included", async () => {
    // SPEC-0085 (01.3-06), and it asserts THREE contract entries at once: the
    // row shape (`itemState`), the STATIC half (`itemStateDescriptor`) and the
    // VOLATILE half (`itemStateDelta`). The read edge RE-JOINS the latter two
    // back into the exact ten-name slot shape the pre-SPEC-0085 wire produced
    // directly — the Go contract test reflects over top-level json tags only,
    // so a renamed field inside either half compiles on both sides and is
    // silently stripped by zod on read, into a corpus that cannot be
    // re-acquired.
    const { readDerivedItemStates } = await import("./readDerivedPlayback");
    const row = contract.streams.itemState!;
    const descriptorStream = contract.streams.itemStateDescriptor!;
    const deltaStream = contract.streams.itemStateDelta!;
    const descriptorFields = [
      ...descriptorStream.required,
      ...descriptorStream.optional,
    ];
    const deltaFields = [...deltaStream.required, ...deltaStream.optional];

    const states = readDerivedItemStates(
      {
        positions: [],
        itemStateDescriptors: [build(descriptorStream, descriptorFields)],
        itemStates: [
          {
            ...build(row, [...row.required, ...row.optional]),
            slots: [build(deltaStream, deltaFields)],
          },
        ],
      },
      match.matchId,
    );

    expect(states).toHaveLength(1);
    expect(states?.[0]?.slots).toHaveLength(1);
    // Every field the OLD single-key wire carried on a slot must still
    // survive the re-join — this is the domain shape `availabilityFactor`
    // reads and it did not move.
    for (const field of [
      "kind",
      "slot",
      "className",
      "cooldown",
      "cooldownLength",
      "level",
      "manaCost",
      "frozenCooldown",
      "indefiniteCooldown",
      "playerOwnerId",
    ]) {
      expect(states?.[0]?.slots?.[0]).toHaveProperty(
        field,
        sampleValues[field],
      );
    }
  });

  it("keeps a wire-0 cooldown length as 0 and an absent one as null", async () => {
    // The single easiest mistake in this stream, pinned at the read edge rather
    // than left to a comment. SPEC-0080 §A2b measured that `m_flCooldownLength`
    // publishes a literal `0` often and that 98.5% of that plan's ceiling
    // misses sat against one; the shipped parse of 8916184747 found 64
    // slot-seconds carrying `cooldownLength: 0` while `cooldown` was above
    // 50 s. So a `0` LENGTH is a reading about an item on cooldown, never the
    // statement «this has no cooldown» — and `null` is a THIRD answer that must
    // survive as itself. SPEC-0085 (01.3-06) moved `cooldownLength` onto the
    // DESCRIPTOR; this test now exercises it on the wire shape the parser
    // actually writes, through the read edge's re-join.
    //
    // A `.optional()` in the schema would collapse null into a missing key; a
    // `.default(0)` would collapse it into the reading. Both are tested here
    // because either would pass a test that only checked the happy path.
    const { readDerivedItemStates } = await import("./readDerivedPlayback");
    const descriptor = (over: Record<string, unknown>) => ({
      heroId: 8,
      kind: "item",
      slot: 15,
      className: "CDOTA_Item_TeleportScroll",
      level: null,
      manaCost: null,
      cooldownLength: null,
      playerOwnerId: null,
      ...over,
    });
    const delta = (over: Record<string, unknown>) => ({
      cooldown: null,
      frozenCooldown: null,
      indefiniteCooldown: null,
      ...over,
    });

    const states = readDerivedItemStates(
      {
        positions: [],
        itemStateDescriptors: [
          // On cooldown, and the wire said the LENGTH was 0.
          descriptor({ ref: 0, cooldownLength: 0 }),
          // The wire said nothing about either.
          descriptor({ ref: 1 }),
          // An ability slot: `playerOwnerId` is null by construction,
          // because no ability entity carries an owner property at all.
          descriptor({
            ref: 2,
            kind: "ability",
            className: "CDOTA_Ability_Pudge_Dismember",
            cooldownLength: 30,
            playerOwnerId: null,
          }),
        ],
        itemStates: [
          {
            timeSeconds: 601,
            heroId: 8,
            slots: [
              delta({ ref: 0, cooldown: 52.64354705810547 }),
              delta({ ref: 1 }),
              delta({ ref: 2, cooldown: 0 }),
            ],
          },
        ],
      },
      match.matchId,
    );

    const slots = states?.[0]?.slots ?? [];
    expect(slots).toHaveLength(3);
    expect(slots[0]?.cooldownLength).toBe(0);
    expect(slots[0]?.cooldown).toBeGreaterThan(50);
    expect(slots[1]?.cooldownLength).toBeNull();
    expect(slots[1]?.cooldown).toBeNull();
    // `false` and `0` must survive as themselves too — the same rule, one field
    // over, and the one a `??` in a future reader would break first.
    expect(slots[2]?.cooldown).toBe(0);
    expect(slots[2]?.playerOwnerId).toBeNull();

    // And the stream-level absence contract, unchanged from its siblings.
    expect(
      readDerivedItemStates({ positions: [] }, match.matchId),
    ).toBeUndefined();
    expect(
      readDerivedItemStates({ positions: [], itemStates: [] }, match.matchId),
    ).toEqual([]);
  });

  it("refuses a sample slot whose ref names no descriptor", async () => {
    // SPEC-0085 (01.3-06). A dangling ref is CORRUPTION, not absence: reading
    // it as an empty slot would silently drop the fact that something was
    // there at all. The read edge throws rather than degrading.
    const { readDerivedItemStates } = await import("./readDerivedPlayback");

    expect(() =>
      readDerivedItemStates(
        {
          positions: [],
          itemStateDescriptors: [],
          itemStates: [
            {
              timeSeconds: 601,
              heroId: 8,
              slots: [
                {
                  ref: 99,
                  cooldown: null,
                  frozenCooldown: null,
                  indefiniteCooldown: null,
                },
              ],
            },
          ],
        },
        match.matchId,
      ),
    ).toThrow(/no itemStateDescriptor names/);
  });

  it("refuses a row banked with the pre-SPEC-0085 possession shape", async () => {
    // The legacy sniff. A row from before this plan carries `className`
    // directly on a slot rather than a `ref` — accepting it silently would
    // hide a half-migrated corpus, the exact confusion `stream_manifest`
    // (Plan 07) exists to end. The message names the fix by its `pnpm`
    // command so an operator reading a thrown error knows what to run.
    const { readDerivedItemStates } = await import("./readDerivedPlayback");

    expect(() =>
      readDerivedItemStates(
        {
          positions: [],
          itemStates: [
            {
              timeSeconds: 601,
              heroId: 8,
              slots: [
                {
                  kind: "item",
                  slot: 15,
                  className: "CDOTA_Item_TeleportScroll",
                  cooldown: null,
                  cooldownLength: null,
                  level: null,
                  manaCost: null,
                  frozenCooldown: null,
                  indefiniteCooldown: null,
                  playerOwnerId: null,
                },
              ],
            },
          ],
        },
        match.matchId,
      ),
    ).toThrow(/pnpm replay:reparse-local/);
  });

  it("returns undefined when descriptors are present but samples are not", async () => {
    // SPEC-0085 (01.3-06). `itemStateDescriptors` is not an eleventh stream in
    // the ten-stream absence rule — it is the other half of `itemStates`, and
    // a payload that carries only the descriptor half must read the same as
    // one that carries neither: "this parse never looked" must not read as
    // "nothing happened".
    const { readDerivedItemStates } = await import("./readDerivedPlayback");

    expect(
      readDerivedItemStates(
        {
          positions: [],
          itemStateDescriptors: [
            {
              ref: 0,
              heroId: 8,
              kind: "item",
              slot: 0,
              className: "CDOTA_Item_TangoSingle",
              level: null,
              manaCost: null,
              cooldownLength: null,
              playerOwnerId: null,
            },
          ],
        },
        match.matchId,
      ),
    ).toBeUndefined();
  });

  it("keeps a hero at 0 health as 0, and an absent resource stream absent", async () => {
    // The two readings a guard would each delete on its own. `health: 0` is
    // what DYING looks like — a real observation, not a missing one — so a
    // `.positive()` or a falsy check at the read edge would silently remove
    // exactly the rows an availability question is about. And `[]` (the parse
    // looked, the wire named no slot) must stay distinct from `undefined` (the
    // parse never looked), because collapsing them fabricates «the parser saw
    // full health» on every row banked before this stream existed.
    const { readDerivedResourceSamples } =
      await import("./readDerivedPlayback");

    expect(
      readDerivedResourceSamples({ positions: [] }, match.matchId),
    ).toBeUndefined();
    expect(
      readDerivedResourceSamples(
        { positions: [], resourceSamples: [] },
        match.matchId,
      ),
    ).toEqual([]);
    const dying = readDerivedResourceSamples(
      {
        positions: [],
        resourceSamples: [
          {
            timeSeconds: 1204,
            heroId: 14,
            health: 0,
            maxHealth: 2200,
            mana: 0,
            maxMana: 824.0008,
            // Phase 1.1 swing two. Present because the read schema requires
            // them, and that requirement is itself a measured decision rather
            // than a default: every one of the 16 banked rows that carries a
            // resource stream sits at the version this bump supersedes and
            // every one of their `.dem` is on disk (queried 2026-08-22), so
            // `pnpm replay:reparse-local` leaves NO row behind in the older
            // six-key shape for a strict schema to throw on.
            level: 16,
            xp: 11_000,
            abilityPoints: 0,
            facetKey: "60129542144",
          },
        ],
      },
      match.matchId,
    );
    expect(dying?.[0]?.health).toBe(0);
    // And the same for mana, which reads 0 far more often than health does —
    // a hero who just spent their last spell is at 0 mana and very much alive.
    expect(dying?.[0]?.mana).toBe(0);
    // `abilityPoints: 0` is the third reading on this row a falsy check would
    // delete, and the one that means something specific: the hero has spent
    // every point they earned. «Nothing unspent» is the reading SPEC-0080 §D4
    // compares against, so it may never arrive as an absence.
    expect(dying?.[0]?.abilityPoints).toBe(0);
    // And the facet key survives as DIGITS. A read path that widened the
    // `uint64` would return a number here and pass every other assertion.
    expect(dying?.[0]?.facetKey).toBe("60129542144");
  });

  it("keeps a rank tier of 0 as 0, and maps it to no bracket", async () => {
    // SPEC-0050 acceptance criterion 2. `0` means «no rank on record» and it
    // happens to REAL players, not only to the empty slot — so it has to survive
    // the read edge as the number 0 and be answered by `bracketFromRankTier`
    // with `undefined`, which is what SPEC-0054 will consume as its own state.
    const { readDerivedPlayerRanks } = await import("./readDerivedPlayback");

    const ranks = readDerivedPlayerRanks(
      {
        positions: [],
        playerRanks: [
          { slot: 0, rankTier: 24 },
          { slot: 6, rankTier: 0 },
        ],
      },
      match.matchId,
    );

    expect(ranks?.[1]?.rankTier).toBe(0);
    expect(bracketFromRankTier(ranks?.[1]?.rankTier)).toBeUndefined();
    expect(bracketFromRankTier(ranks?.[0]?.rankTier)).toBe("guardian");
  });

  it("keeps an absent rank stream absent, and a named slot distinct from a missing one", async () => {
    // Three states, and the whole measurement rests on them staying three:
    // never parsed (`undefined`), parsed with no slot named (`[]`), and a slot
    // the wire says is 0 (a row reading 0). The parser drops a slot it never
    // saw, so an eleven-element array is a claim about the wire, not padding.
    const { readDerivedPlayerRanks } = await import("./readDerivedPlayback");

    expect(
      readDerivedPlayerRanks({ positions: [] }, match.matchId),
    ).toBeUndefined();
    expect(
      readDerivedPlayerRanks({ positions: [], playerRanks: [] }, match.matchId),
    ).toEqual([]);
    const partial = readDerivedPlayerRanks(
      { positions: [], playerRanks: [{ slot: 0, rankTier: 51 }] },
      match.matchId,
    );
    expect(partial).toHaveLength(1);
    expect(partial?.some((rank) => rank.slot === 1)).toBe(false);
  });

  it("refuses a killer kind outside the closed set", async () => {
    // An unrecognised kind means the parser learned a class this reader does
    // not know. Banking it silently is how a corpus that cannot be re-acquired
    // ends up holding a value nothing can interpret.
    const { readDerivedHeroDeaths } = await import("./readDerivedPlayback");
    const stream = contract.streams.heroDeath!;
    const row = build(stream, stream.required);

    expect(() =>
      readDerivedHeroDeaths(
        { positions: [], heroDeaths: [{ ...row, killerKind: "roshan" }] },
        match.matchId,
      ),
    ).toThrow(/unexpected shape/);
  });

  it("refuses a creep death missing a required field", () => {
    // Required means required: a stream short of a field is a parser change
    // nobody declared, and banking it would put the gap in the corpus rather
    // than in the run log.
    const stream = contract.streams.creepDeath!;
    for (const omitted of stream.required) {
      const kept = stream.required.filter((field) => field !== omitted);
      expect(
        () =>
          readDerivedCreepDeaths(
            { positions: [], creepDeaths: [build(stream, kept)] },
            match.matchId,
          ),
        `dropping ${omitted} was accepted`,
      ).toThrow();
    }
  });

  it("refuses a malformed payload at WRITE time, not at read time", async () => {
    // The window this closes: `ReplayParser.parse` returns `unknown` and
    // `putDerived` took `unknown`, so a parser regression was banked silently
    // and surfaced one report at a time — months later, on rows whose replays
    // had expired and could not be re-acquired.
    const { createMemoryReplayStore } = await import("./replayStore");
    const store = createMemoryReplayStore([]);

    await expect(
      store.putDerived(8_925_566_573, { positions: [{ timeSeconds: "0:00" }] }),
    ).rejects.toThrow(/unexpected shape/);
    expect(store.derived.size).toBe(0);
  });

  it("accepts the shape the parser actually produces", async () => {
    const { createMemoryReplayStore } = await import("./replayStore");
    const store = createMemoryReplayStore([]);
    const positionStream = contract.streams.positionSample!;
    const creepStream = contract.streams.creepDeath!;

    await store.putDerived(8_925_566_573, {
      positions: [build(positionStream, positionStream.required)],
      creepDeaths: [
        build(creepStream, [...creepStream.required, ...creepStream.optional]),
      ],
    });

    expect(store.derived.size).toBe(1);
  });

  it("classifies killer names the way the parser does", () => {
    // The name-only half of the classification is implemented TWICE — in
    // `classify` (Go) and in `repairKillerKind` (here), because rows banked
    // before the parser learned a name cannot be re-parsed: their replays are
    // past the 57-day window or on hosts that answer 403 forever. Two
    // implementations of one rule is exactly the drift contract.json exists to
    // stop, so the Go test reads these same three lists.
    const names = contract.nameClassification;

    for (const unit of names.laneCreep) {
      expect(isLaneCreepName(unit), `${unit} should be a lane creep`).toBe(
        true,
      );
      expect(repairKillerKind(otherDeath(unit)).killerKind).toBe("lane-creep");
    }
    for (const unit of names.structure) {
      expect(isStructureName(unit), `${unit} should be a structure`).toBe(true);
      expect(repairKillerKind(otherDeath(unit)).killerKind).toBe("tower");
    }
    for (const unit of names.neither) {
      expect(isLaneCreepName(unit), `${unit} matched the lane rule`).toBe(
        false,
      );
      expect(isStructureName(unit), `${unit} matched the structure rule`).toBe(
        false,
      );
      expect(repairKillerKind(otherDeath(unit)).killerKind).toBe("other");
    }
  });

  it("repairs nothing the parser already classified", () => {
    // The repair reads `other` and nothing else. Without that it would be a
    // second classifier racing the first, and a name rule that is too broad
    // could overwrite a `summon` the audited owner join resolved.
    for (const kind of [
      "hero",
      "summon",
      "dominated-neutral",
      "wild-neutral",
      "lane-creep",
      "tower",
    ] as const) {
      const death = {
        ...otherDeath("npc_dota_goodguys_siege"),
        killerKind: kind,
      };
      expect(repairKillerKind(death)).toBe(death);
    }
  });

  it("names the question every field answers", () => {
    // The TS mirror of the Go half's TestEveryFieldNamesItsQuestion — D-16's
    // enforcement. Every offender is collected rather than stopping at the
    // first, matching the file's own assertion style, and the same four
    // checks the Go side runs: totality, non-vacuity (25 bytes, trailing
    // `?`), no orphan keys, and a 40-distinct floor across the whole
    // contract (13 is what one sentence pasted per stream would produce).
    const offenders: string[] = [];
    const distinct = new Set<string>();
    for (const [name, stream] of Object.entries(contract.streams)) {
      const fields = [...stream.required, ...stream.optional];
      const fieldSet = new Set(fields);
      for (const field of fields) {
        const question = stream.questions?.[field];
        const trimmed = question?.trim() ?? "";
        if (trimmed === "") {
          offenders.push(`${name}.${field} has no question`);
          continue;
        }
        if (!trimmed.endsWith("?")) {
          offenders.push(`${name}.${field} is not phrased as a question`);
        }
        if (trimmed.length < 25) {
          offenders.push(`${name}.${field} is too short to be one`);
        }
        distinct.add(trimmed);
      }
      for (const key of Object.keys(stream.questions ?? {})) {
        if (!fieldSet.has(key)) {
          offenders.push(
            `${name}.${key} is an orphan question naming no field`,
          );
        }
      }
    }
    expect(offenders).toEqual([]);
    expect(distinct.size).toBeGreaterThanOrEqual(40);
  });

  it("describes a wire big enough to be the real one", () => {
    // The same anti-vacuity guard the Go half and replayAcquisitionBoundary
    // carry: every assertion above passes trivially against an empty contract.
    const fields = Object.values(contract.streams).flatMap((stream) => [
      ...stream.required,
      ...stream.optional,
    ]);
    // SPEC-0085 (01.3-06): itemStateSlot (13th) was replaced by TWO entries,
    // itemStateDescriptor and itemStateDelta. SPEC-0086, D-13 part 1
    // (01.3-08) then added the eleven read-floor streams (14 -> 25).
    // SPEC-0086 Task 2/3 (01.3-09) added ownedUnitSample (25 -> 26). Phase
    // 1.5, 01.5-03 (D-01/D-04) added matchMetadataPlayer (26 -> 27). Phase
    // 1.5, 01.5-04 (D-02) added gameEvent (27 -> 28) — the hardcoded count
    // has gone stale before and will again; update it here when it does,
    // per the running note in this file's own history.
    expect(Object.keys(contract.streams).length).toBe(28);
    expect(fields.length).toBeGreaterThanOrEqual(15);
  });
});
