import { describe, expect, it } from "vitest";

import { abilityIconUrl } from "./abilityIcons";

// Real keys, read out of `data/mechanics-snapshot.json` at test-authoring
// time (2026-09-04, patch 7.41e) — `drow_ranger_trueshot` and `item_blink`
// are both real datafeed keys today. No display-name STRING is asserted
// anywhere in this file: `07.1-CONTEXT.md`'s own D-03 prose carries a stale
// example (`drow_ranger_trueshot` now displays "Precision Aura", not
// "Trueshot Aura" — `07.1-RESEARCH.md` Trap 8), and this module never looks
// at a display name at all.

describe("ability icons", () => {
  it("builds a CDN url for an ability key, the key used verbatim", () => {
    expect(abilityIconUrl("drow_ranger_trueshot")).toBe(
      "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/abilities/drow_ranger_trueshot.png",
    );
  });

  it("builds a CDN url for an item key, stripping the item_ prefix for the URL only", () => {
    expect(abilityIconUrl("item_blink")).toBe(
      "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/items/blink.png",
    );
  });

  it("keeps a levelled item key's trailing digits intact — item_dagon_2 is its own display-name entry", () => {
    expect(abilityIconUrl("item_dagon_2")).toBe(
      "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/items/dagon_2.png",
    );
  });

  it("treats a key that merely CONTAINS the item prefix elsewhere as an ability, not an item", () => {
    expect(abilityIconUrl("some_item_thing")).toBe(
      "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/abilities/some_item_thing.png",
    );
  });

  it("always returns a string — no membership check, no undefined branch", () => {
    expect(typeof abilityIconUrl("this_ability_does_not_exist_xyz123")).toBe(
      "string",
    );
  });
});
