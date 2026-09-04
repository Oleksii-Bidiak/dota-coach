import type { Match } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import {
  DerivedReplayShapeError,
  readDerivedCreepDeaths,
  readDerivedHeroDeaths,
  readDerivedItemPurchases,
  readDerivedOwnedUnits,
  readDerivedPlayback,
  readParsedReplay,
} from "./readDerivedPlayback";

const match = {
  matchId: 8_845_485_881,
  durationSeconds: 2773,
  players: [
    { steamAccountId: 1_088_267_496, heroId: 8, isRadiant: false },
    { steamAccountId: 159_168_757, heroId: 11, isRadiant: true },
  ],
} as unknown as Pick<Match, "matchId" | "durationSeconds" | "players">;

describe("readDerivedPlayback", () => {
  it("joins the replay's heroes to the match's people", () => {
    // The join the replay cannot do on its own: a .dem knows heroes, only the
    // cached match knows who played them, and detectors address players by
    // steamAccountId.
    const playback = readDerivedPlayback(
      {
        positions: [
          { timeSeconds: 10, heroId: 8, x: 1, y: 2 },
          { timeSeconds: 10, heroId: 11, x: 3, y: 4 },
        ],
      },
      match,
    );

    expect(playback.players.map((p) => p.steamAccountId)).toEqual([
      1_088_267_496, 159_168_757,
    ]);
    expect(playback.matchId).toBe(8_845_485_881);
  });

  it("keeps the post-game tail rather than trimming to duration", () => {
    // Measured on the real row: positions run ~145 s past the reported
    // duration. Trimming would make the two sources look identical by
    // destroying data we have; §E measures whether it matters.
    const playback = readDerivedPlayback(
      { positions: [{ timeSeconds: 2918, heroId: 8, x: 1, y: 2 }] },
      match,
    );

    expect(playback.players[0]?.positions).toEqual([
      { timeSeconds: 2918, x: 1, y: 2 },
    ]);
  });

  it("refuses a payload that is not the shape we stored", () => {
    // "We wrote it" is not "it is the shape we think": the row crossed a
    // database and a migration to get here.
    expect(() =>
      readDerivedPlayback({ positions: [{ heroId: 8 }] }, match),
    ).toThrow(DerivedReplayShapeError);
  });

  it("names the match in the error, since the caller is a bulk loop", () => {
    let thrown: unknown;
    try {
      readDerivedPlayback({ nope: true }, match);
    } catch (error) {
      thrown = error;
    }
    expect((thrown as Error).message).toContain("8845485881");
  });
});

describe("readDerivedCreepDeaths", () => {
  const death = {
    timeSeconds: 29.8,
    clockSeconds: 29,
    target: "npc_dota_creep_badguys_melee",
    attackerHeroId: 35,
    attackerIsIllusion: false,
    isDeny: false,
    value: 45,
    lastHits: 1,
    eventLocation: 2,
    neutralCampType: 0,
  };

  it("reads the stream a §F-era parse stored", () => {
    expect(
      readDerivedCreepDeaths(
        { positions: [], creepDeaths: [death] },
        8845485881,
      ),
    ).toEqual([death]);
  });

  it("returns undefined for a row parsed before the combat log was read", () => {
    // Data, not error — the same way an absent playback stream is. Those rows
    // are replaced by re-acquisition, and until then "this source does not
    // carry it" is the true thing to say.
    expect(
      readDerivedCreepDeaths({ positions: [] }, 8845485881),
    ).toBeUndefined();
  });

  it("returns undefined when the parse recorded why the stream is missing", () => {
    // The Spirit Bear case. The consumer's question is "do I have creep
    // deaths?", and the answer is no in both shapes; the REASON is for the
    // operator, not for the decode table.
    expect(
      readDerivedCreepDeaths(
        {
          positions: [],
          creepDeathsUnavailable: "npc_dota_lone_druid_bear1×285",
        },
        8845485881,
      ),
    ).toBeUndefined();
  });

  it("keeps the owned-unit attacker, which a zod object would otherwise strip", () => {
    // The bear's 285 kills belong to the Lone Druid AND were not made by him.
    // A reader that dropped this field would put a hero at every one of them.
    const byBear = { ...death, attackerUnit: "npc_dota_lone_druid_bear1" };

    expect(
      readDerivedCreepDeaths({ creepDeaths: [byBear] }, 8849297323),
    ).toEqual([byBear]);
  });

  it("refuses a stream that is not the shape we stored, naming the match", () => {
    let thrown: unknown;
    try {
      readDerivedCreepDeaths(
        { creepDeaths: [{ ...death, target: 42 }] },
        8845485881,
      );
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(DerivedReplayShapeError);
    expect((thrown as Error).message).toContain("8845485881");
  });
});

describe("readDerivedHeroDeaths", () => {
  const death = {
    timeSeconds: 900,
    clockSeconds: 900,
    victimHeroId: 26,
    killerKind: "other" as const,
    killerTeam: 3,
    killerUnit: "npc_dota_goodguys_siege",
  };

  it("repairs an older parser's `other` on the way out", () => {
    // The point of the repair is that it happens HERE, on every consumer's
    // read, rather than in a re-parse nobody can afford: these rows' replays
    // are past the 57-day window or on hosts that answer 403 forever. Testing
    // `repairKillerKind` alone would leave the wiring unproven, which is the
    // failure mode SPEC-0039 shipped and had to fix afterwards.
    expect(readDerivedHeroDeaths({ heroDeaths: [death] }, 8845485881)).toEqual([
      { ...death, killerKind: "lane-creep" },
    ]);
  });

  it("leaves a killer the parser DID place exactly as banked", () => {
    const summon = {
      ...death,
      killerKind: "summon" as const,
      killerUnit: "npc_dota_lone_druid_bear1",
      killerHeroId: 80,
    };

    expect(readDerivedHeroDeaths({ heroDeaths: [summon] }, 8845485881)).toEqual(
      [summon],
    );
  });

  it("separates a row with no stream from a row with an empty one", () => {
    // Absent means "this parser never wrote the stream" and empty means "it
    // wrote one and nobody died to a non-hero". Collapsing them would make a
    // pre-SPEC-0041 row indistinguishable from a quiet game.
    expect(
      readDerivedHeroDeaths({ positions: [] }, 8845485881),
    ).toBeUndefined();
    expect(readDerivedHeroDeaths({ heroDeaths: [] }, 8845485881)).toEqual([]);
  });
});

describe("readDerivedOwnedUnits", () => {
  it("carries the census back, label included", () => {
    // The census has been written on every parse since SPEC-0037 and read by
    // nobody. `label` is optional, which makes it precisely the field a zod
    // object would strip without a word.
    const unit = {
      class: "CDOTA_BaseNPC_Creep",
      label: "necrowarrior",
      ownerHeroId: 2,
      instances: 24,
    };

    expect(readDerivedOwnedUnits({ ownedUnits: [unit] }, 8862503705)).toEqual([
      unit,
    ]);
    expect(
      readDerivedOwnedUnits({ positions: [] }, 8862503705),
    ).toBeUndefined();
  });
});

describe("readDerivedItemPurchases", () => {
  const purchase = {
    timeSeconds: -85.2,
    clockSeconds: -85,
    item: "item_slippers",
    buyerHeroId: 8,
  };

  it("carries a PRE-HORN buy back with its sign intact", () => {
    // The whole reason the stream exists reaches the edge through a negative
    // number, so this is the field most worth pinning: a bound or a
    // `nonnegative()` anywhere on the way would drop the strategy-window
    // purchases, which ARE the starting-item decision — and the row would
    // still look well-formed.
    expect(
      readDerivedItemPurchases({ itemPurchases: [purchase] }, 8934399513),
    ).toEqual([purchase]);
  });

  it("separates a row parsed before SPEC-0042 from one where nobody bought", () => {
    // Absent means "this parser never wrote the stream"; empty would claim it
    // looked and found no purchases, which cannot happen in a real match. The
    // distinction is what keeps `hasDerived` honest while it stays unextended.
    expect(
      readDerivedItemPurchases({ positions: [] }, 8934399513),
    ).toBeUndefined();
    expect(readDerivedItemPurchases({ itemPurchases: [] }, 8934399513)).toEqual(
      [],
    );
  });

  it("refuses a stream whose item arrives as a number", () => {
    // The replay's `value` is an index into THAT replay's name table and is
    // not STRATZ's id — replay 43 is `item_branches`, STRATZ 43 is the sentry
    // ward. A numeric `item` reaching the row would silently invite the join
    // that mixes the two id spaces.
    expect(() =>
      readDerivedItemPurchases(
        { itemPurchases: [{ ...purchase, item: 43 }] },
        8934399513,
      ),
    ).toThrow(/unexpected shape/);
  });
});

describe("readParsedReplay — the ONE absence rule for both consumers", () => {
  // These pins are what makes "the live path and the harness cannot
  // disagree" a tested claim rather than a hope (SPEC-0043 §D): both call
  // this function, and this suite is the contract of what a row becomes.
  const purchase = {
    timeSeconds: 500.25,
    clockSeconds: 410,
    item: "item_tpscroll",
    buyerHeroId: 8,
  };
  const heroDeath = {
    timeSeconds: 700,
    clockSeconds: 610,
    victimHeroId: 8,
    killerKind: "tower",
    killerTeam: 2,
    killerUnit: "npc_dota_goodguys_tower1_mid",
  };

  it("returns undefined only when ALL THREE streams are absent", () => {
    expect(readParsedReplay({ positions: [] }, match)).toBeUndefined();
  });

  it("keeps a purchases-only row — the case the old harness rule dropped", () => {
    const parsed = readParsedReplay(
      { positions: [], itemPurchases: [purchase] },
      match,
    );
    expect(parsed).toBeDefined();
    // The duel needs 12 contested creeps, so [] is as silent as no stream —
    // while the purchases survive to reach their detector.
    expect(parsed!.creepDeaths).toEqual([]);
    expect(parsed!.itemPurchases).toEqual([purchase]);
    expect(parsed!.heroDeaths).toBeUndefined();
  });

  it("never fabricates an absent stream into an empty one", () => {
    const parsed = readParsedReplay(
      { positions: [], heroDeaths: [heroDeath] },
      match,
    );
    expect(parsed).toBeDefined();
    // "this parse never looked" must stay distinct from "nobody bought".
    expect("itemPurchases" in parsed!).toBe(false);
  });

  it("throws on a malformed row — degradation policy belongs to the caller", () => {
    expect(() =>
      readParsedReplay(
        { positions: [], itemPurchases: [{ ...purchase, item: 43 }] },
        match,
      ),
    ).toThrow(DerivedReplayShapeError);
  });

  it("keeps a gold-lost-only row, and never invents the streams beside it (SPEC-0067)", () => {
    // The «any one stream present» rule extended once more. This row is what a
    // parse produces when the creep attribution was withheld and the match had
    // no other stream worth writing — and if it returned undefined the steps
    // would be banked and then invisible, on a stream whose population is 16
    // replays that cannot be re-acquired.
    const step = {
      slot: 7,
      heroId: 42,
      timeSeconds: 601.5,
      clockSeconds: 601,
      from: 0,
      to: 213,
    };

    const goldOnly = readParsedReplay(
      { positions: [], goldLostSteps: [step] },
      match,
    );
    expect(goldOnly).toBeDefined();
    expect(goldOnly!.goldLostSteps).toEqual([step]);
    // The half that matters: a gold step says nothing about who died, and a
    // pairing run against a fabricated `[]` would report every step unpaired.
    expect("heroDeaths" in goldOnly!).toBe(false);
  });

  it("keeps a damage-only row, and a modifiers-only one (SPEC-0045)", () => {
    // The «any one stream present» rule extended to the two new streams. A row
    // carrying only these is what the FIRST parse after SPEC-0045 produces on a
    // match whose creep attribution was withheld — and if this returned
    // undefined the streams would be banked and then invisible to both
    // consumers, which is the SPEC-0043 §D defect with new names.
    const damage = {
      timeSeconds: 901,
      clockSeconds: 901,
      attackerUnit: "npc_dota_hero_juggernaut",
      targetUnit: "npc_dota_creep_badguys_melee",
      attackerHeroId: 8,
      attackerTeam: 2,
      targetTeam: 3,
      value: 76,
      health: 0,
      damageType: 1,
      damageCategory: 0,
      networth: 5000,
      lastHits: 12,
      damageSource: "npc_dota_hero_juggernaut",
      targetSource: "npc_dota_creep_badguys_melee",
    };
    const modifier = {
      timeSeconds: 899,
      clockSeconds: 899,
      event: "add",
      modifier: "modifier_stunned",
      bearerUnit: "npc_dota_hero_juggernaut",
      sourceUnit: "npc_dota_hero_lich",
      bearerTeam: 2,
      sourceTeam: 3,
      health: 420,
      stackCount: 0,
    };

    const damageOnly = readParsedReplay(
      { positions: [], damage: [damage] },
      match,
    );
    expect(damageOnly).toBeDefined();
    expect(damageOnly!.damage).toEqual([damage]);
    expect("modifiers" in damageOnly!).toBe(false);

    const modifiersOnly = readParsedReplay(
      { positions: [], modifiers: [modifier] },
      match,
    );
    expect(modifiersOnly).toBeDefined();
    expect(modifiersOnly!.modifiers).toEqual([modifier]);
    expect("damage" in modifiersOnly!).toBe(false);
  });

  it("keeps a heals-only row (Phase 7, 07-06) — the heal stream's first consumer", () => {
    // `heals` joins the composition this plan wires in; the same "any one
    // stream present" rule applies, on `damage`/`modifiers`'s own precedent.
    const heal = {
      timeSeconds: 450,
      clockSeconds: 450,
      targetUnit: "npc_dota_hero_omniknight",
      targetTeam: 2,
      targetSource: "npc_dota_hero_omniknight",
      value: 200,
      health: 600,
      lastHits: 20,
      networth: 3000,
    };

    const healsOnly = readParsedReplay({ positions: [], heals: [heal] }, match);
    expect(healsOnly).toBeDefined();
    expect(healsOnly!.heals).toEqual([heal]);
    expect("damage" in healsOnly!).toBe(false);
  });
});
