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
          },
        ],
      },
      match.matchId,
    );
    expect(dying?.[0]?.health).toBe(0);
    // And the same for mana, which reads 0 far more often than health does —
    // a hero who just spent their last spell is at 0 mana and very much alive.
    expect(dying?.[0]?.mana).toBe(0);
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

  it("describes a wire big enough to be the real one", () => {
    // The same anti-vacuity guard the Go half and replayAcquisitionBoundary
    // carry: every assertion above passes trivially against an empty contract.
    const fields = Object.values(contract.streams).flatMap((stream) => [
      ...stream.required,
      ...stream.optional,
    ]);
    expect(Object.keys(contract.streams).length).toBe(11);
    expect(fields.length).toBeGreaterThanOrEqual(15);
  });
});
