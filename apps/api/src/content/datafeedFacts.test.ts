import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { MechanicSnapshot } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

/**
 * Does the committed snapshot actually carry the facts SPEC-0047 banked?
 *
 * Lives in `apps/api` for the same reason `contentProvenance.test.ts` does: it
 * reads a file, and core may not (`.claude/rules/core-portability.md`).
 *
 * The point is not that the fields exist in a type — the type says that. It is
 * that a REGENERATED snapshot filled them, because the display-name table and
 * SPEC-0049's cooldown are both generated off this file and would silently
 * degrade to «no entry» if a future sweep came back without them.
 */

const snapshot = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json"),
    "utf8",
  ),
) as MechanicSnapshot;

const items = Object.values(snapshot.items);
const abilities = Object.values(snapshot.abilities);
const named = (rows: { displayName?: string }[]): number =>
  rows.filter((row) => (row.displayName ?? "").length > 0).length;

/** Valve's own recipe rows carry an empty `name_loc`; the shop shows none. */
const isRecipe = (row: { name: string }): boolean =>
  row.name.startsWith("item_recipe_");

describe("the committed snapshot carries the SPEC-0047 datafeed facts", () => {
  it("names every ability", () => {
    expect(abilities.length).toBeGreaterThan(500);
    expect(named(abilities)).toBe(abilities.length);
  });

  it("names >95% of the items a player can actually see", () => {
    // Measured on 7.41e: 408/415 = 98.3% of non-recipe rows, and 507/544 =
    // 93.2% of ALL rows — the acceptance criterion's bar is met on the first
    // population and NOT on the second, so both are asserted rather than the
    // flattering one. The 37 nameless rows are Valve's own blanks: 30
    // `item_recipe_*`, plus seven cut or internal items (`item_greater_mango`,
    // `item_horizon`, `item_mechanical_arm`, `item_bottomless_chalice`,
    // `item_super_blink`, `item_miniboss_minion_summoner`,
    // `item_caster_rapier`). No source exists for those names, so they get no
    // table entry and render as the key — never an invented label.
    const shoppable = items.filter((item) => !isRecipe(item));
    expect(named(shoppable) / shoppable.length).toBeGreaterThan(0.95);
    expect(named(items) / items.length).toBeGreaterThan(0.93);
  });

  it("carries the display name the damage view renders", () => {
    const blink = items.find((item) => item.name === "item_blink");
    expect(blink?.displayName).toBe("Blink Dagger");
  });

  it("carries BKB's cooldown as a number — the SPEC-0049 input", () => {
    // The death-state probe had to SWEEP this as 60/75/90 because no verified
    // source was in reach. It is 95 on 7.41e, i.e. none of the three, which is
    // the whole argument for banking facts instead of sweeping guesses.
    const bkb = items.find((item) => item.name === "item_black_king_bar");
    expect(bkb, "item_black_king_bar must be in the snapshot").toBeDefined();
    expect(bkb?.cooldowns?.[0]).toBeTypeOf("number");
    expect(bkb?.cooldowns?.[0]).toBeGreaterThan(0);
  });

  it("keeps the shop price apart from the activation cost", () => {
    // `gold_costs` is an ability-cast cost array and is empty on most items;
    // «вартість предмета» is `item_cost`. Confusing the two would put a 0 on
    // a screen next to a 4050-gold item.
    const bkb = items.find((item) => item.name === "item_black_king_bar");
    expect(bkb?.itemCost).toBeGreaterThan(0);
    expect(bkb?.goldCosts ?? []).toEqual([]);
  });
});
