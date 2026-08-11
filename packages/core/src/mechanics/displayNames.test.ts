import { describe, expect, it } from "vitest";

import { displayNameForItemId, displayNameForKey } from "./displayNames";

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
