import { describe, expect, it } from "vitest";

import {
  displayNameForItemId,
  displayNameForKey,
  humaniseAbilityKey,
} from "./displayNames";

/**
 * The generated table is data, so these pins are about its CONTRACT, not its
 * contents: a name that exists resolves, a key that does not returns
 * `undefined`, and `undefined` is the only "we don't know" — never `""` and
 * never a prettified guess. Everything downstream falls back on that
 * distinction (SPEC-0047 §4).
 */
describe("display names", () => {
  it("answers for an item key", () => {
    expect(displayNameForKey("item_blink")).toBe("Blink Dagger");
    expect(displayNameForKey("item_black_king_bar")).toBe("Black King Bar");
  });

  it("answers for an ability key — the case the damage view actually hits", () => {
    // `juggernaut_blade_dance` is the exact string the founder called a beta
    // blocker when it reached a screen.
    expect(displayNameForKey("juggernaut_blade_dance")).toBe("Blade Dance");
  });

  it("returns undefined for a key it does not have", () => {
    expect(displayNameForKey("nonexistent_key")).toBeUndefined();
    // A blank is not a name. If a Valve row with an empty `name_loc` ever
    // reached the table, this is where it would show up as `""`.
    expect(displayNameForKey("")).toBeUndefined();
  });

  it("has no entry for rows Valve leaves blank", () => {
    // 30 recipe rows and seven cut items carry an empty `name_loc`. Absent,
    // not empty — the caller renders the key. Note the blanks are Valve's own
    // and are not a class: `item_recipe_black_king_bar` HAS a name («Black
    // King Bar Recipe») while `item_recipe_phase_boots` does not, so nothing
    // here may be inferred from the key's prefix.
    expect(displayNameForKey("item_recipe_phase_boots")).toBeUndefined();
    expect(displayNameForKey("item_super_blink")).toBeUndefined();
    expect(displayNameForKey("item_recipe_black_king_bar")).toBe(
      "Black King Bar Recipe",
    );
  });

  it("answers for an item id", () => {
    expect(displayNameForItemId(1)).toBe("Blink Dagger");
    expect(displayNameForItemId(116)).toBe("Black King Bar");
  });

  it("returns undefined for an unknown item id", () => {
    expect(displayNameForItemId(-1)).toBeUndefined();
    expect(displayNameForItemId(999999)).toBeUndefined();
  });

  it("does not answer item-id lookups with abilities", () => {
    // The id map is items-only on purpose. Ability id 5003 is Mana Break; if
    // it resolved here, `displayNameForItemId` would be naming a non-item.
    expect(displayNameForKey("antimage_mana_break")).toBe("Mana Break");
    expect(displayNameForItemId(5003)).toBeUndefined();
  });
});
describe("humaniseAbilityKey (founder ruling 2026-09-11, canvas variant C)", () => {
  it("turns a datafeed key into the words already inside it", () => {
    // The two keys that reached the live «Ефекти» screen as bare snake_case.
    expect(humaniseAbilityKey("ogre_magi_frost_armor")).toBe(
      "Ogre Magi Frost Armor",
    );
    expect(humaniseAbilityKey("berserker_troll_break")).toBe(
      "Berserker Troll Break",
    );
  });

  it("is NOT a name, and never stands in for one", () => {
    // `displayNameForKey` keeps answering «we have no verified name» for the
    // same keys. A caller shows both — the readable words and the raw key —
    // precisely so nobody mistakes a mechanical transformation for a lookup.
    expect(displayNameForKey("ogre_magi_frost_armor")).toBeUndefined();
    expect(displayNameForKey("berserker_troll_break")).toBeUndefined();
  });

  it("consults no table — a key nobody has ever seen still reads", () => {
    expect(humaniseAbilityKey("not_a_real_key_at_all")).toBe(
      "Not A Real Key At All",
    );
  });

  it("survives the shapes a key can actually take", () => {
    expect(humaniseAbilityKey("doom")).toBe("Doom");
    expect(humaniseAbilityKey("")).toBe("");
    // Doubled and trailing separators are dropped rather than printed as
    // gaps — a key is data, and a gap would read as a missing word.
    expect(humaniseAbilityKey("a__b_")).toBe("A B");
    // Digits are words too: `item_famango` has siblings like `_2`.
    expect(humaniseAbilityKey("item_dagon_5")).toBe("Item Dagon 5");
  });
});
