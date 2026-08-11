import { describe, expect, it } from "vitest";

import { DotaClientError } from "../errors";
import { createValveDatafeedClient } from "./client";

/**
 * Payload fixtures are trimmed copies of what `pnpm probe:valve-feed` printed
 * from the live endpoints on 2026-07-30 — including the two shapes that are
 * easy to get wrong: the `result.data.<varying key>` wrapper and the numeric
 * fields that arrive as strings from the item feed.
 */
function transportOf(byPath: Record<string, unknown>, status = 200) {
  const calls: string[] = [];
  const fetchImpl = ((url: string) => {
    calls.push(url);
    const match = Object.entries(byPath).find(([path]) => url.includes(path));
    return Promise.resolve({
      ok: status < 400,
      status,
      json: () => Promise.resolve(match?.[1] ?? {}),
    } as Response);
  }) as unknown as typeof fetch;
  return { calls, transport: { fetchImpl, sleep: () => Promise.resolve() } };
}

const frostArrows = {
  id: 5019,
  name: "drow_ranger_frost_arrows",
  desc_loc: "Adds a freezing effect to attacks.",
  behavior: 135176,
  immunity: 4,
  dispellable: 2,
  special_values: [
    { name: "frost_arrows_movement_speed", values_float: [-15, -25] },
  ],
};

describe("valve datafeed client", () => {
  it("maps hero abilities out of the result.data wrapper", async () => {
    const { transport } = transportOf({
      herodata: {
        result: { data: { heroes: [{ abilities: [frostArrows] }] } },
      },
    });

    const facts =
      await createValveDatafeedClient(transport).fetchHeroAbilities(6);

    expect(facts).toEqual([
      {
        id: 5019,
        name: "drow_ranger_frost_arrows",
        desc: "Adds a freezing effect to attacks.",
        behavior: 135176,
        immunity: 4,
        dispellable: 2,
        specialValues: { frost_arrows_movement_speed: [-15, -25] },
      },
    ]);
  });

  it("coerces the item feed's stringified numbers to the hero feed's type", async () => {
    // The same field is a number for heroes and a string for items. Left alone,
    // a snapshot comparison would read "2" !== 2 and cry wolf on every card.
    const { transport } = transportOf({
      itemdata: {
        result: {
          data: {
            itemabilities: [
              {
                id: 168,
                name: "item_desolator",
                desc_loc: "Your attacks reduce armor.",
                behavior: "2",
                immunity: "3",
                dispellable: "2",
                special_values: [],
              },
            ],
          },
        },
      },
    });

    const item = await createValveDatafeedClient(transport).fetchItem(168);

    expect(item?.behavior).toBe(2);
    expect(item?.immunity).toBe(3);
  });

  it("reads the display name and the numeric facts off an item payload", async () => {
    // Values copied from the census of `itemdata?item_id=1`
    // (`docs/VENDOR-INVENTORY.md` Part 1), including the two shapes that are
    // easy to assume wrong: the cost arrays come back EMPTY, and the shop
    // price is `item_cost` — `gold_costs` is an activation cost.
    const { transport } = transportOf({
      itemdata: {
        result: {
          data: {
            itemabilities: [
              {
                id: 1,
                name: "item_blink",
                name_loc: "Blink Dagger",
                desc_loc: "<h1>Active: Blink</h1> Teleport to a target point.",
                behavior: "274878432272",
                immunity: 0,
                dispellable: 0,
                cast_ranges: [1200],
                cooldowns: [15],
                mana_costs: [0],
                gold_costs: [],
                health_costs: [],
                item_cost: 2250,
                item_initial_charges: 0,
                special_values: [{ name: "blink_range", values_float: [1200] }],
              },
            ],
          },
        },
      },
    });

    const item = await createValveDatafeedClient(transport).fetchItem(1);

    expect(item?.displayName).toBe("Blink Dagger");
    expect(item?.cooldowns).toEqual([15]);
    expect(item?.manaCosts).toEqual([0]);
    expect(item?.goldCosts).toEqual([]);
    expect(item?.healthCosts).toEqual([]);
    expect(item?.itemCost).toBe(2250);
    expect(item?.itemInitialCharges).toBe(0);
  });

  it("reads the same fields off a hero ability, which shares the item shape", async () => {
    // The census found `abilities[]`, `talents[]` and `items[]` carry the
    // IDENTICAL element shape — `item_cost` included, and `0` on an ability.
    // One schema serves both feeds because of that, so it is pinned here.
    const { transport } = transportOf({
      herodata: {
        result: {
          data: {
            heroes: [
              {
                id: 1,
                abilities: [
                  {
                    id: 5003,
                    name: "antimage_mana_break",
                    name_loc: "Mana Break",
                    desc_loc: "Burns an opponent's mana on each attack.",
                    behavior: "5",
                    immunity: 0,
                    dispellable: 0,
                    cooldowns: [0],
                    mana_costs: [0],
                    gold_costs: [],
                    health_costs: [],
                    item_cost: 0,
                    item_initial_charges: 0,
                    special_values: [
                      { name: "mana_per_hit", values_float: [28, 40, 52, 64] },
                    ],
                  },
                ],
              },
            ],
          },
        },
      },
    });

    const facts =
      await createValveDatafeedClient(transport).fetchHeroAbilities(1);

    expect(facts[0]?.displayName).toBe("Mana Break");
    expect(facts[0]?.cooldowns).toEqual([0]);
    expect(facts[0]?.itemCost).toBe(0);
  });

  it("keeps every new field optional — a row without them still maps", async () => {
    // The schema promises nothing about these keys, and a missing display name
    // must produce NO name rather than an empty one: the whole rendering rule
    // downstream is «fall back to the key, never invent a label».
    const { transport } = transportOf({
      itemdata: {
        result: {
          data: {
            itemabilities: [
              {
                id: 999,
                name: "item_nothing",
                desc_loc: "",
                behavior: "0",
                immunity: 0,
                dispellable: 0,
                special_values: [],
              },
            ],
          },
        },
      },
    });

    const item = await createValveDatafeedClient(transport).fetchItem(999);

    expect(item?.name).toBe("item_nothing");
    expect(item?.displayName).toBeUndefined();
    expect(item?.cooldowns).toBeUndefined();
    expect(item?.itemCost).toBeUndefined();
  });

  it("flattens general notes and keeps ability and item ids apart", async () => {
    const { transport } = transportOf({
      patchnotes: {
        patch_number: "7.41",
        patch_timestamp: 1774335600,
        general_notes: [
          {
            title: "Global Changes",
            generic: [
              { indent_level: 1, note: "Facets removed from the game" },
              { indent_level: 1, note: "Innate abilities no longer scale" },
            ],
          },
        ],
        heroes: [{ hero_id: 1, abilities: [{ ability_id: 1447 }] }],
        items: [{ ability_id: -1 }, { ability_id: 168 }],
      },
    });

    const notes =
      await createValveDatafeedClient(transport).fetchPatchNotes("7.41");

    expect(notes.generalNotes).toEqual([
      "Facets removed from the game",
      "Innate abilities no longer scale",
    ]);
    expect(notes.touchedAbilityIds).toEqual([1447]);
    // -1 is the feed's sentinel for a shop-wide note belonging to no item.
    expect(notes.touchedItemIds).toEqual([168]);
  });

  it("tolerates a patch whose notes carry no general section", async () => {
    const { transport } = transportOf({
      patchnotes: { patch_number: "7.41a", patch_timestamp: 1774594800 },
    });

    const notes =
      await createValveDatafeedClient(transport).fetchPatchNotes("7.41a");

    expect(notes.generalNotes).toEqual([]);
    expect(notes.touchedAbilityIds).toEqual([]);
  });

  it("throws a typed error rather than leaking a vendor shape", async () => {
    const { transport } = transportOf({
      herodata: { result: { data: { heroes: [{ abilities: [{ id: 1 }] }] } } },
    });

    await expect(
      createValveDatafeedClient(transport).fetchHeroAbilities(6),
    ).rejects.toBeInstanceOf(DotaClientError);
  });

  it("gives up with a typed error after retrying a 500", async () => {
    const { calls, transport } = transportOf({ herolist: {} }, 500);

    await expect(
      createValveDatafeedClient(transport).fetchHeroIds(),
    ).rejects.toMatchObject({ code: "VENDOR_ERROR" });
    expect(calls).toHaveLength(3);
  });
});
