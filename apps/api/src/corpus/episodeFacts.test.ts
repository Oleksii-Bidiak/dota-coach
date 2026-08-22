import { describe, expect, it } from "vitest";

import type {
  DerivedDamageEvent,
  DerivedHeroDeath,
  DerivedItemStateSample,
  DerivedModifierEvent,
  DerivedResourceSample,
  DerivedSlotState,
  MatchPlayback,
} from "@dotacoach/core";

import {
  computeMatchEpisodes,
  CONTROL_UNION_WINDOW_SECONDS,
  type EpisodeExtractionInput,
} from "./episodeFacts";

/**
 * SPEC-0068 fixtures — fire / no-fire / missing-data per factor, the detector
 * discipline applied to a facts layer. Every absence asserted here is a
 * CONTRACT: a factor must be absent (not zeroed) when its stream never spoke.
 */

const RADIANT_HERO = 1;
const DIRE_HERO = 2;
const DIRE_HERO_B = 3;

/** One sample per whole second, the parser's own cadence — what makes a
 * 1 s-old sample «fresh» and a dead hero's sample stale. */
function samples(
  heroId: number,
  from: number,
  to: number,
  x: number,
  y: number,
): MatchPlayback["players"][number] {
  const positions = [];
  for (let t = from; t <= to; t += 1) {
    positions.push({ timeSeconds: t, x, y });
  }
  return {
    steamAccountId: heroId * 100,
    heroId,
    isRadiant: heroId === RADIANT_HERO,
    positions,
  };
}

function heroDeath(
  victimHeroId: number,
  timeSeconds: number,
  killerHeroId?: number,
): DerivedHeroDeath {
  return {
    timeSeconds,
    clockSeconds: timeSeconds,
    victimHeroId,
    killerKind: killerHeroId === undefined ? "tower" : "hero",
    killerTeam: 3,
    killerUnit:
      killerHeroId === undefined ? "npc_dota_tower" : "npc_dota_hero_x",
    ...(killerHeroId === undefined ? {} : { killerHeroId }),
  };
}

function damageEntry(
  overrides: Partial<DerivedDamageEvent> & { timeSeconds: number },
): DerivedDamageEvent {
  return {
    clockSeconds: overrides.timeSeconds,
    attackerUnit: "npc_dota_hero_x",
    targetUnit: "npc_dota_hero_y",
    attackerTeam: 3,
    targetTeam: 2,
    value: 100,
    health: 500,
    damageType: 1,
    damageCategory: 1,
    networth: 0,
    lastHits: 0,
    damageSource: "npc_dota_hero_x",
    targetSource: "npc_dota_hero_y",
    ...overrides,
  };
}

function stunAdd(
  bearerHeroId: number,
  timeSeconds: number,
  stunDuration: number,
): DerivedModifierEvent {
  return {
    timeSeconds,
    clockSeconds: timeSeconds,
    event: "add",
    modifier: "modifier_stun",
    bearerUnit: "npc_dota_hero_y",
    sourceUnit: "npc_dota_hero_x",
    bearerHeroId,
    sourceHeroId: DIRE_HERO,
    bearerTeam: 2,
    sourceTeam: 3,
    health: 500,
    stackCount: 0,
    stunDuration,
  };
}

function stunRemove(
  bearerHeroId: number,
  timeSeconds: number,
  elapsed: number,
): DerivedModifierEvent {
  return {
    timeSeconds,
    clockSeconds: timeSeconds,
    event: "remove",
    modifier: "modifier_stun",
    bearerUnit: "npc_dota_hero_y",
    sourceUnit: "npc_dota_hero_x",
    bearerHeroId,
    sourceHeroId: DIRE_HERO,
    bearerTeam: 2,
    sourceTeam: 3,
    health: 500,
    stackCount: 0,
    stunDuration: 1,
    modifierElapsedDuration: elapsed,
  };
}

/** Three players, victim dies at t=100 in the radiant jungle-ish interior. */
function baseInput(
  overrides: Partial<EpisodeExtractionInput> = {},
): EpisodeExtractionInput {
  return {
    matchId: 1,
    durationSeconds: 1800,
    roster: [
      { heroId: RADIANT_HERO, isRadiant: true, goldPerMinute: 600 },
      { heroId: DIRE_HERO, isRadiant: false },
      { heroId: DIRE_HERO_B, isRadiant: false },
    ],
    playback: {
      matchId: 1,
      durationSeconds: 1800,
      players: [
        samples(RADIANT_HERO, 0, 99, 100, 100),
        samples(DIRE_HERO, 0, 200, 101, 101),
        samples(DIRE_HERO_B, 0, 200, 200, 60),
      ],
    },
    heroDeaths: [heroDeath(RADIANT_HERO, 100, DIRE_HERO)],
    ...overrides,
  };
}

describe("computeMatchEpisodes — anchors", () => {
  it("yields exactly one episode per banked hero death (1:1, structural)", () => {
    const result = computeMatchEpisodes(
      baseInput({
        heroDeaths: [
          heroDeath(RADIANT_HERO, 100, DIRE_HERO),
          heroDeath(RADIANT_HERO, 400),
          heroDeath(DIRE_HERO, 500, RADIANT_HERO),
        ],
      }),
    );
    expect(result?.episodes).toHaveLength(3);
    expect(result?.deathSource).toBe("derived");
    // Ordinals per victim, ascending by time.
    const victims = result?.episodes.map((e) => [e.victimHeroId, e.deathIndex]);
    expect(victims).toEqual([
      [RADIANT_HERO, 0],
      [RADIANT_HERO, 1],
      [DIRE_HERO, 0],
    ]);
  });

  it("falls back to cached-match death events and says so", () => {
    const result = computeMatchEpisodes(
      baseInput({
        heroDeaths: undefined,
        roster: [
          {
            heroId: RADIANT_HERO,
            isRadiant: true,
            deathEvents: [{ timeSeconds: 100, killerHeroId: DIRE_HERO }],
          },
          { heroId: DIRE_HERO, isRadiant: false },
          { heroId: DIRE_HERO_B, isRadiant: false },
        ],
      }),
    );
    expect(result?.deathSource).toBe("cached-match");
    expect(result?.episodes).toHaveLength(1);
    expect(result?.episodes[0]?.killer).toEqual({
      kind: "hero",
      heroId: DIRE_HERO,
    });
  });

  it("returns undefined when no death anchor exists in any input", () => {
    const result = computeMatchEpisodes(baseInput({ heroDeaths: undefined }));
    expect(result).toBeUndefined();
  });

  it("flags a pre-horn death instead of dropping it", () => {
    const death: DerivedHeroDeath = {
      ...heroDeath(RADIANT_HERO, 30),
      clockSeconds: -20,
    };
    const result = computeMatchEpisodes(baseInput({ heroDeaths: [death] }));
    expect(result?.episodes[0]?.preHorn).toBe(true);
  });
});

describe("positioning and presence — the SPEC-0057 alive test", () => {
  it("positions the victim and counts living same-region enemies", () => {
    const result = computeMatchEpisodes(baseInput());
    const episode = result?.episodes[0];
    expect(episode?.positioning).toBeDefined();
    // DIRE_HERO stands 1 unit away — same region; DIRE_HERO_B is far east.
    expect(episode?.presence?.enemiesSameRegion).toBe(1);
    expect(episode?.presence?.enemiesSampled).toBe(2);
    expect(episode?.presence?.enemyCorpsesRejected).toBe(0);
  });

  it("measures nearestAllyDistance over a COMPLETE ally set", () => {
    const RADIANT_ALLY = 4;
    const result = computeMatchEpisodes(
      baseInput({
        roster: [
          { heroId: RADIANT_HERO, isRadiant: true, goldPerMinute: 600 },
          { heroId: RADIANT_ALLY, isRadiant: true },
          { heroId: DIRE_HERO, isRadiant: false },
        ],
        playback: {
          matchId: 1,
          durationSeconds: 1800,
          players: [
            samples(RADIANT_HERO, 0, 99, 100, 100),
            { ...samples(RADIANT_ALLY, 0, 200, 110, 100), isRadiant: true },
            samples(DIRE_HERO, 0, 200, 101, 101),
          ],
        },
      }),
    );
    expect(result?.episodes[0]?.positioning?.nearestAllyDistance).toBe(10);
  });

  it("keeps nearestAllyDistance ABSENT when an ally has no stream — a partial minimum could only overstate loneliness", () => {
    const RADIANT_ALLY = 4;
    const RADIANT_ALLY_B = 5;
    const result = computeMatchEpisodes(
      baseInput({
        roster: [
          { heroId: RADIANT_HERO, isRadiant: true, goldPerMinute: 600 },
          { heroId: RADIANT_ALLY, isRadiant: true },
          { heroId: RADIANT_ALLY_B, isRadiant: true },
          { heroId: DIRE_HERO, isRadiant: false },
        ],
        playback: {
          matchId: 1,
          durationSeconds: 1800,
          players: [
            samples(RADIANT_HERO, 0, 99, 100, 100),
            // A distant ally WITH a stream…
            { ...samples(RADIANT_ALLY, 0, 200, 180, 100), isRadiant: true },
            // …and a possibly-nearer ally with NO stream at all.
            { steamAccountId: 500, heroId: RADIANT_ALLY_B, isRadiant: true },
            samples(DIRE_HERO, 0, 200, 101, 101),
          ],
        },
      }),
    );
    const episode = result?.episodes[0];
    expect(episode?.positioning).toBeDefined();
    expect(episode?.positioning?.nearestAllyDistance).toBeUndefined();
  });

  it("rejects a corpse: a fresh sample of an enemy who already died is not presence", () => {
    const result = computeMatchEpisodes(
      baseInput({
        heroDeaths: [
          // The enemy dies half a second before the victim — their last
          // whole-second sample is still «fresh» at the victim's death.
          heroDeath(DIRE_HERO, 99.5, RADIANT_HERO),
          heroDeath(RADIANT_HERO, 100, DIRE_HERO_B),
        ],
        playback: {
          matchId: 1,
          durationSeconds: 1800,
          players: [
            samples(RADIANT_HERO, 0, 100, 100, 100),
            samples(DIRE_HERO, 0, 99, 101, 101),
            samples(DIRE_HERO_B, 0, 200, 200, 60),
          ],
        },
      }),
    );
    const victimEpisode = result?.episodes.find(
      (e) => e.victimHeroId === RADIANT_HERO,
    );
    expect(victimEpisode?.presence?.enemiesSameRegion).toBe(0);
    expect(victimEpisode?.presence?.enemyCorpsesRejected).toBe(1);
  });

  it("keeps presence ABSENT when any other player has no position stream", () => {
    const result = computeMatchEpisodes(
      baseInput({
        playback: {
          matchId: 1,
          durationSeconds: 1800,
          players: [
            samples(RADIANT_HERO, 0, 100, 100, 100),
            samples(DIRE_HERO, 0, 200, 101, 101),
            // DIRE_HERO_B carries no positions at all.
            {
              steamAccountId: 300,
              heroId: DIRE_HERO_B,
              isRadiant: false,
            },
          ],
        },
      }),
    );
    const episode = result?.episodes[0];
    expect(episode?.positioning).toBeDefined();
    expect(episode?.presence).toBeUndefined();
    expect(episode?.partial).toBe(true);
  });
});

describe("control — stream absent vs covered-and-clean", () => {
  it("is absent without a modifier stream", () => {
    const episode = computeMatchEpisodes(baseInput())?.episodes[0];
    expect(episode?.control).toBeUndefined();
  });

  it("reads zeros for a covered hero who was never disabled", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        modifiers: [stunAdd(DIRE_HERO, 50, 2), stunRemove(DIRE_HERO, 52, 2)],
      }),
    )?.episodes[0];
    expect(episode?.control).toEqual({
      unionDisabledSeconds: 0,
      disableCount: 0,
      kinds: [],
    });
  });

  it("excludes a zero-length open-ended disable starting exactly at the death from kinds and count", () => {
    // No remove anywhere: open-ended, clipped to [at, at] — zero length. The
    // clipping rule excludes it from the union, so kinds/count must exclude
    // it too (one windowing implementation, not two — review finding).
    const episode = computeMatchEpisodes(
      baseInput({ modifiers: [stunAdd(RADIANT_HERO, 100, 2)] }),
    )?.episodes[0];
    expect(episode?.control).toEqual({
      unionDisabledSeconds: 0,
      disableCount: 0,
      kinds: [],
    });
  });

  it("runs an open-ended disable to the death and counts it once", () => {
    const episode = computeMatchEpisodes(
      baseInput({ modifiers: [stunAdd(RADIANT_HERO, 99, 2)] }),
    )?.episodes[0];
    expect(episode?.control?.unionDisabledSeconds).toBe(1);
    expect(episode?.control?.disableCount).toBe(1);
    expect(episode?.control?.kinds).toEqual(["stun"]);
  });

  it("measures the union inside the SPEC-0049 window", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        modifiers: [
          stunAdd(RADIANT_HERO, 96, 2),
          stunRemove(RADIANT_HERO, 98, 2),
        ],
      }),
    )?.episodes[0];
    expect(episode?.control?.unionDisabledSeconds).toBe(2);
    expect(episode?.control?.disableCount).toBe(1);
    expect(episode?.control?.kinds).toEqual(["stun"]);
    // The window is SPEC-0049's, not a fresh choice.
    expect(CONTROL_UNION_WINDOW_SECONDS).toBe(10);
  });
});

describe("damage, surprise and items — the killing window", () => {
  const burstDamage = [
    damageEntry({
      timeSeconds: 97,
      targetHeroId: RADIANT_HERO,
      attackerHeroId: DIRE_HERO,
      damageSource: "npc_dota_hero_x",
      value: 300,
    }),
    damageEntry({
      timeSeconds: 99,
      targetHeroId: RADIANT_HERO,
      attackerHeroId: DIRE_HERO,
      damageSource: "npc_dota_hero_x",
      value: 200,
    }),
  ];

  it("groups the burst's damage by source with owner crediting", () => {
    const episode = computeMatchEpisodes(baseInput({ damage: burstDamage }))
      ?.episodes[0];
    expect(episode?.damage?.takenTotal).toBe(500);
    expect(episode?.damage?.takenBySource).toEqual([
      { source: "npc_dota_hero_x", total: 500, heroId: DIRE_HERO },
    ]);
    expect(episode?.damage?.burstStartSeconds).toBe(97);
  });

  it("keeps damage ABSENT when no incoming entry reaches the capped window", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        damage: [
          damageEntry({
            timeSeconds: 20,
            targetHeroId: RADIANT_HERO,
            value: 50,
          }),
        ],
      }),
    )?.episodes[0];
    expect(episode?.damage).toBeUndefined();
  });

  it("reads surprise off the pre-burst window's own entries — no flag means unseen", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        damage: [
          // A pre-burst entry involving the victim, carrying NO visibility
          // flag: the wire's own way of saying «not visible».
          damageEntry({
            timeSeconds: 94,
            attackerHeroId: RADIANT_HERO,
            targetHeroId: DIRE_HERO,
            damageSource: "npc_dota_hero_v",
            value: 10,
          }),
          ...burstDamage,
        ],
      }),
    )?.episodes[0];
    expect(episode?.surprise).toEqual({
      visibleToEnemy: false,
      entriesRead: 1,
    });
  });

  it("reports visible when an involved entry carries the enemy-side flag", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        damage: [
          damageEntry({
            timeSeconds: 94,
            attackerHeroId: RADIANT_HERO,
            targetHeroId: DIRE_HERO,
            damageSource: "npc_dota_hero_v",
            visibleToDire: true,
            value: 10,
          }),
          ...burstDamage,
        ],
      }),
    )?.episodes[0];
    expect(episode?.surprise?.visibleToEnemy).toBe(true);
  });

  it("keeps surprise ABSENT when the pre-burst window holds no involved entry", () => {
    const episode = computeMatchEpisodes(baseInput({ damage: burstDamage }))
      ?.episodes[0];
    expect(episode?.surprise).toBeUndefined();
  });

  it("requires BOTH item streams — purchases without uses stay absent", () => {
    const withPurchasesOnly = computeMatchEpisodes(
      baseInput({
        itemPurchases: [
          {
            timeSeconds: 10,
            clockSeconds: 10,
            item: "item_force_staff",
            buyerHeroId: RADIANT_HERO,
          },
        ],
      }),
    )?.episodes[0];
    expect(withPurchasesOnly?.items).toBeUndefined();
  });

  it("states purchases before death and activations in the window", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        damage: burstDamage,
        itemPurchases: [
          {
            timeSeconds: 10,
            clockSeconds: 10,
            item: "item_force_staff",
            buyerHeroId: RADIANT_HERO,
          },
          {
            timeSeconds: 150,
            clockSeconds: 150,
            item: "item_after_death",
            buyerHeroId: RADIANT_HERO,
          },
        ],
        itemUses: [
          {
            timeSeconds: 98,
            clockSeconds: 98,
            item: "item_force_staff",
            userHeroId: RADIANT_HERO,
          },
          {
            timeSeconds: 50,
            clockSeconds: 50,
            item: "item_force_staff",
            userHeroId: RADIANT_HERO,
          },
        ],
        activatableItems: new Set(["item_force_staff"]),
      }),
    )?.episodes[0];
    expect(episode?.items?.purchasedBefore).toEqual(["item_force_staff"]);
    expect(episode?.items?.activatedInWindow).toEqual(["item_force_staff"]);
    expect(episode?.items?.activatablePurchased).toEqual(["item_force_staff"]);
  });
});

describe("price — the player's own numbers, no bracket anywhere", () => {
  it("pairs the gold-lost step and measures downtime from the sample gap", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        playback: {
          matchId: 1,
          durationSeconds: 1800,
          players: [
            // Dead from 100 to 130 — no samples — then respawns.
            {
              ...samples(RADIANT_HERO, 0, 99, 100, 100),
              positions: [
                ...(samples(RADIANT_HERO, 0, 99, 100, 100).positions ?? []),
                ...(samples(RADIANT_HERO, 130, 200, 30, 30).positions ?? []),
              ],
            },
            samples(DIRE_HERO, 0, 200, 101, 101),
            samples(DIRE_HERO_B, 0, 200, 200, 60),
          ],
        },
        goldLostSteps: [
          {
            slot: 0,
            heroId: RADIANT_HERO,
            timeSeconds: 100,
            clockSeconds: 100,
            from: 0,
            to: 240,
          },
        ],
      }),
    )?.episodes[0];
    expect(episode?.price?.goldLost).toBe(240);
    expect(episode?.price?.downtimeSeconds).toBe(30);
    // 30 s at the roster's 600 GPM — an estimate, labelled one.
    expect(episode?.price?.unfarmedGoldEstimate).toBe(300);
  });

  it("caps downtime at the match end for a final death", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        heroDeaths: [heroDeath(RADIANT_HERO, 1790, DIRE_HERO)],
        playback: {
          matchId: 1,
          durationSeconds: 1800,
          players: [
            samples(RADIANT_HERO, 0, 1789, 100, 100),
            samples(DIRE_HERO, 0, 1800, 101, 101),
            samples(DIRE_HERO_B, 0, 1800, 200, 60),
          ],
        },
      }),
    )?.episodes[0];
    expect(episode?.price?.downtimeSeconds).toBe(10);
    expect(episode?.price?.goldLost).toBeUndefined();
  });
});

describe("phase — the knowledge base's spike (SPEC-0069)", () => {
  const AM_SPIKE = [
    {
      heroId: RADIANT_HERO,
      items: ["item_bfury"] as const,
      sourceNote: "test",
      patch: "7.41",
    },
  ];
  const purchases = (at: number) => [
    {
      timeSeconds: at,
      clockSeconds: at,
      item: "item_bfury",
      buyerHeroId: RADIANT_HERO,
    },
  ];
  const uses: never[] = [];

  it("labels deaths before and after the hero's own spike purchase", () => {
    const result = computeMatchEpisodes(
      baseInput({
        heroDeaths: [
          heroDeath(RADIANT_HERO, 100, DIRE_HERO),
          heroDeath(RADIANT_HERO, 400, DIRE_HERO),
        ],
        playback: {
          matchId: 1,
          durationSeconds: 1800,
          players: [
            samples(RADIANT_HERO, 0, 500, 100, 100),
            samples(DIRE_HERO, 0, 500, 101, 101),
            samples(DIRE_HERO_B, 0, 500, 200, 60),
          ],
        },
        itemPurchases: purchases(300),
        itemUses: uses,
        spikes: AM_SPIKE,
      }),
    );
    expect(result?.episodes[0]?.phase).toEqual({
      label: "before-spike",
      spikeItem: "item_bfury",
      spikeAtSeconds: 300,
    });
    expect(result?.episodes[1]?.phase).toEqual({
      label: "after-spike",
      spikeItem: "item_bfury",
      spikeAtSeconds: 300,
    });
  });

  it("the spike is the EARLIEST purchase, pre-horn included", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        itemPurchases: [
          {
            timeSeconds: 50,
            clockSeconds: 50,
            item: "item_bfury",
            buyerHeroId: RADIANT_HERO,
          },
          {
            timeSeconds: -30,
            clockSeconds: -30,
            item: "item_bfury",
            buyerHeroId: RADIANT_HERO,
          },
        ],
        itemUses: uses,
        spikes: AM_SPIKE,
      }),
    )?.episodes[0];
    expect(episode?.phase?.spikeAtSeconds).toBe(-30);
  });

  it("the FIRST purchase of ANY listed item wins, list order irrelevant", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        itemPurchases: [
          {
            timeSeconds: 200,
            clockSeconds: 200,
            item: "item_bfury",
            buyerHeroId: RADIANT_HERO,
          },
          {
            timeSeconds: 80,
            clockSeconds: 80,
            item: "item_manta",
            buyerHeroId: RADIANT_HERO,
          },
        ],
        itemUses: uses,
        spikes: [
          {
            heroId: RADIANT_HERO,
            items: ["item_bfury", "item_manta"] as const,
            sourceNote: "test",
            patch: "7.41",
          },
        ],
      }),
    )?.episodes[0];
    expect(episode?.phase?.spikeItem).toBe("item_manta");
    expect(episode?.phase?.spikeAtSeconds).toBe(80);
  });

  it("a hero who never bought the spike is honestly before-spike, with no invented timestamp", () => {
    const episode = computeMatchEpisodes(
      baseInput({ itemPurchases: [], itemUses: uses, spikes: AM_SPIKE }),
    )?.episodes[0];
    expect(episode?.phase).toEqual({ label: "before-spike" });
  });

  it("phase is ABSENT without a spike table or without the purchase stream", () => {
    const noSpikes = computeMatchEpisodes(
      baseInput({ itemPurchases: purchases(300), itemUses: uses }),
    )?.episodes[0];
    expect(noSpikes?.phase).toBeUndefined();
    const noPurchases = computeMatchEpisodes(baseInput({ spikes: AM_SPIKE }))
      ?.episodes[0];
    expect(noPurchases?.phase).toBeUndefined();
  });
});

describe("partial", () => {
  it("marks a playback-only episode partial with the forward factors absent", () => {
    const episode = computeMatchEpisodes(baseInput())?.episodes[0];
    expect(episode?.partial).toBe(true);
    expect(episode?.control).toBeUndefined();
    expect(episode?.damage).toBeUndefined();
    expect(episode?.items).toBeUndefined();
    expect(episode?.positioning).toBeDefined();
    expect(episode?.presence).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Phase 1.1 — the availability layer's two factors
// ---------------------------------------------------------------------------

/**
 * One row per ALIVE hero-second — the cadence BOTH entity-state streams ride,
 * the same one the positions ride.
 */
function resourceRows(
  heroId: number,
  from: number,
  to: number,
  reading: {
    health: number;
    maxHealth: number;
    mana: number;
    maxMana: number;
  } & Partial<
    Pick<DerivedResourceSample, "level" | "xp" | "abilityPoints" | "facetKey">
  >,
): DerivedResourceSample[] {
  const rows: DerivedResourceSample[] = [];
  for (let t = from; t <= to; t += 1) {
    rows.push({
      timeSeconds: t,
      heroId,
      // Phase 1.1 swing two widened the stream, and these defaults are chosen
      // rather than zeroed: `level: 0` does not exist in Dota, so a fixture
      // carrying it would be a reading no replay can produce, and a test that
      // asserts against impossible input proves nothing about real input.
      // Overridable, so a test ABOUT the level columns states them explicitly
      // instead of inheriting a default it did not choose.
      level: 12,
      xp: 8000,
      abilityPoints: 0,
      facetKey: "60129542144",
      ...reading,
    });
  }
  return rows;
}

/**
 * One slot entry, overridable a field at a time. Absence is `null` here and
 * never a missing key — the parser's own contract (SPEC-0080 Tier B).
 */
function slotState(
  overrides: Partial<DerivedSlotState> & { slot: number },
): DerivedSlotState {
  return {
    kind: "item",
    className: "CDOTA_Item_BlinkDagger",
    cooldown: 0,
    cooldownLength: null,
    level: 1,
    manaCost: 0,
    frozenCooldown: false,
    indefiniteCooldown: false,
    playerOwnerId: 0,
    ...overrides,
  };
}

function itemStateRows(
  heroId: number,
  from: number,
  to: number,
  slots: readonly DerivedSlotState[],
): DerivedItemStateSample[] {
  const rows: DerivedItemStateSample[] = [];
  for (let t = from; t <= to; t += 1) {
    rows.push({ timeSeconds: t, heroId, slots: [...slots] });
  }
  return rows;
}

describe("resources factor", () => {
  it("is ABSENT on every episode when the stream was never banked", () => {
    const episode = computeMatchEpisodes(baseInput())?.episodes[0];
    expect(episode?.resources).toBeUndefined();
    expect(episode?.partial).toBe(true);
  });

  it("states the victim's own fractions from the last sample at or before the death", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resourceRows(RADIANT_HERO, 0, 99, {
          health: 340,
          maxHealth: 2000,
          mana: 90,
          maxMana: 900,
        }),
      }),
    )?.episodes[0];
    expect(episode?.resources).toEqual({
      healthFraction: 0.17,
      manaFraction: 0.1,
    });
  });

  it("reads a full-health victim as exactly 1 — a real answer, not an absence", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resourceRows(RADIANT_HERO, 0, 99, {
          health: 2000,
          maxHealth: 2000,
          mana: 0,
          maxMana: 900,
        }),
      }),
    )?.episodes[0];
    expect(episode?.resources).not.toBeUndefined();
    expect(episode?.resources?.healthFraction).toBe(1);
    // An emptied pocket reads `0`, and `0 !== undefined` is the contract.
    expect(episode?.resources?.manaFraction).toBe(0);
    expect(episode?.resources?.manaFraction).not.toBeUndefined();
  });

  it("is absent for THAT episode only when the victim's sample is stale there", () => {
    const result = computeMatchEpisodes(
      baseInput({
        heroDeaths: [
          heroDeath(RADIANT_HERO, 100, DIRE_HERO),
          heroDeath(RADIANT_HERO, 400, DIRE_HERO),
        ],
        playback: {
          matchId: 1,
          durationSeconds: 1800,
          players: [
            samples(RADIANT_HERO, 0, 500, 100, 100),
            samples(DIRE_HERO, 0, 500, 101, 101),
            samples(DIRE_HERO_B, 0, 500, 200, 60),
          ],
        },
        // Nothing inside the freshness window of the FIRST death (t=100): the
        // last row before it is 3 s old. The second death is covered.
        resourceSamples: [
          ...resourceRows(RADIANT_HERO, 0, 97, {
            health: 500,
            maxHealth: 2000,
            mana: 450,
            maxMana: 900,
          }),
          ...resourceRows(RADIANT_HERO, 390, 400, {
            health: 1000,
            maxHealth: 2000,
            mana: 450,
            maxMana: 900,
          }),
        ],
      }),
    );
    expect(result?.episodes[0]?.resources).toBeUndefined();
    expect(result?.episodes[1]?.resources).toEqual({
      healthFraction: 0.5,
      manaFraction: 0.5,
    });
  });

  it("clamps a reading above the hero's own maximum rather than publishing >1", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resourceRows(RADIANT_HERO, 0, 99, {
          health: 2400,
          maxHealth: 2000,
          mana: 900,
          maxMana: 900,
        }),
      }),
    )?.episodes[0];
    expect(episode?.resources?.healthFraction).toBe(1);
  });

  it("is absent when the hero's own maximum is not a usable denominator", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resourceRows(RADIANT_HERO, 0, 99, {
          health: 0,
          maxHealth: 0,
          mana: 0,
          maxMana: 0,
        }),
      }),
    )?.episodes[0];
    expect(episode?.resources).toBeUndefined();
  });
});

describe("availability factor", () => {
  const resources = resourceRows(RADIANT_HERO, 0, 99, {
    health: 340,
    maxHealth: 2000,
    mana: 90,
    maxMana: 900,
  });

  it("is ABSENT when the possession stream was never banked, resources or not", () => {
    const episode = computeMatchEpisodes(
      baseInput({ resourceSamples: resources }),
    )?.episodes[0];
    expect(episode?.resources).not.toBeUndefined();
    expect(episode?.availability).toBeUndefined();
  });

  it("counts the options whose cooldown was RUNNING; 0 is a real answer", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resources,
        itemStates: itemStateRows(RADIANT_HERO, 0, 99, [
          slotState({
            slot: 0,
            className: "CDOTA_Item_BlinkDagger",
            cooldown: 4.5,
          }),
          slotState({
            slot: 1,
            className: "CDOTA_Item_ForceStaff",
            cooldown: 0,
          }),
        ]),
      }),
    )?.episodes[0];
    expect(episode?.availability?.options).toEqual([
      {
        className: "CDOTA_Item_BlinkDagger",
        slot: 0,
        cooldownSecondsRemaining: 4.5,
      },
      {
        className: "CDOTA_Item_ForceStaff",
        slot: 1,
        cooldownSecondsRemaining: 0,
      },
    ]);
    expect(episode?.availability?.onCooldownCount).toBe(1);

    const noneDown = computeMatchEpisodes(
      baseInput({
        resourceSamples: resources,
        itemStates: itemStateRows(RADIANT_HERO, 0, 99, [
          slotState({ slot: 0, cooldown: 0 }),
        ]),
      }),
    )?.episodes[0];
    expect(noneDown?.availability?.onCooldownCount).toBe(0);
    expect(noneDown?.availability?.onCooldownCount).not.toBeUndefined();
  });

  it("DROPS a candidate whose readiness leg the wire never published, and counts it", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resources,
        itemStates: itemStateRows(RADIANT_HERO, 0, 99, [
          slotState({ slot: 0, cooldown: 3 }),
          slotState({ slot: 1, cooldown: null }),
        ]),
      }),
    )?.episodes[0];
    expect(episode?.availability?.options).toHaveLength(1);
    expect(episode?.availability?.options[0]?.slot).toBe(0);
    expect(episode?.availability?.unreadableCandidates).toBe(1);
  });

  it("DROPS an item slot whose second ownership derivation is absent", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resources,
        itemStates: itemStateRows(RADIANT_HERO, 0, 99, [
          slotState({ slot: 0, playerOwnerId: null, cooldown: 0 }),
        ]),
      }),
    )?.episodes[0];
    expect(episode?.availability?.options).toEqual([]);
    expect(episode?.availability?.unreadableCandidates).toBe(1);
  });

  it("never makes an ABILITY slot an option, and counts the exclusion apart", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resources,
        itemStates: itemStateRows(RADIANT_HERO, 0, 99, [
          slotState({ slot: 0, cooldown: 2 }),
          slotState({
            slot: 15,
            kind: "ability",
            className: "CDOTA_Ability_Pudge_Dismember",
            cooldown: 0,
            playerOwnerId: null,
          }),
        ]),
      }),
    )?.episodes[0];
    expect(episode?.availability?.options).toHaveLength(1);
    expect(episode?.availability?.options[0]?.className).toBe(
      "CDOTA_Item_BlinkDagger",
    );
    expect(episode?.availability?.abilityCandidatesExcluded).toBe(1);
    expect(episode?.availability?.unreadableCandidates).toBe(0);
  });

  it("is absent for THAT episode when the victim has no fresh possession row", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resources,
        itemStates: itemStateRows(RADIANT_HERO, 0, 97, [
          slotState({ slot: 0, cooldown: 0 }),
        ]),
      }),
    )?.episodes[0];
    expect(episode?.availability).toBeUndefined();
    expect(episode?.resources).not.toBeUndefined();
  });

  it("a hero who genuinely held nothing gets an EMPTY option list, not an absence", () => {
    const episode = computeMatchEpisodes(
      baseInput({
        resourceSamples: resources,
        itemStates: itemStateRows(RADIANT_HERO, 0, 99, []),
      }),
    )?.episodes[0];
    expect(episode?.availability).toEqual({
      options: [],
      onCooldownCount: 0,
      unreadableCandidates: 0,
      abilityCandidatesExcluded: 0,
    });
  });
});
