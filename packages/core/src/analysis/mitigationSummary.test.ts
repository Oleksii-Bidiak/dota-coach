import { describe, expect, it } from "vitest";

import type { DerivedModifierEvent } from "../domain/replayDerived";
import * as mitigationSummary from "./mitigationSummary";
import { summariseMitigation } from "./mitigationSummary";

/** The `modifier(over)` fixture-builder convention `disableIntervals.test.ts` and `controlDurations.test.ts` already use. */
function event(
  partial: Partial<DerivedModifierEvent> &
    Pick<DerivedModifierEvent, "event" | "timeSeconds">,
): DerivedModifierEvent {
  return {
    clockSeconds: partial.timeSeconds,
    modifier: "modifier_black_king_bar",
    bearerUnit: "npc_dota_hero_axe",
    sourceUnit: "npc_dota_hero_axe",
    bearerHeroId: 1,
    sourceHeroId: 1,
    bearerTeam: 2,
    sourceTeam: 2,
    health: 500,
    stackCount: 0,
    ...partial,
  };
}

const add = (
  timeSeconds: number,
  extra: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent =>
  event({
    event: "add",
    timeSeconds,
    modifierAbility: "item_black_king_bar",
    ...extra,
  });

const remove = (
  timeSeconds: number,
  modifierElapsedDuration: number | undefined,
  extra: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent =>
  event({ event: "remove", timeSeconds, modifierElapsedDuration, ...extra });

const ROSTER = [1, 2, 3];

describe("summariseMitigation", () => {
  it("returns one protection window per add/remove pair whose modifierAbility is present — no amount field at all", () => {
    const summary = summariseMitigation([add(10), remove(15, 5)], ROSTER);

    expect(summary.entries).toEqual([
      {
        heroId: 1,
        ability: "item_black_king_bar",
        fromSeconds: 10,
        toSeconds: 15,
      },
    ]);
    expect(Object.keys(summary.entries[0] ?? {}).sort()).toEqual([
      "ability",
      "fromSeconds",
      "heroId",
      "toSeconds",
    ]);
  });

  it("yields no window for a modifier with no modifierAbility — conservative trigger, missing data stays silent", () => {
    const summary = summariseMitigation(
      [add(10, { modifierAbility: undefined }), remove(15, 5)],
      ROSTER,
    );

    expect(summary.entries).toEqual([]);
  });
});

/**
 * D-10's split (Phase 07.1-05): the `/mitigation` VIEW dies, `summariseMitigation`
 * survives as the effects matrix's raw material, `countProtectionWindowsByHero`
 * — the AGGREGATION that fed the deleted «Табло» column, and its only call
 * site in the repo — dies with it. Checked as a SHAPE, not as a file on
 * disk — a file-existence check passes on a module that kept everything,
 * which is exactly the wrong half to get wrong here.
 *
 * Both halves of the split are asserted together, in the SAME commit that
 * makes the second half true (07.1-05 Task 3) — Task 2 could only prove the
 * first half (the export was still callable) because the aggregation had
 * not been removed yet; asserting its absence there would have failed on an
 * ordering this plan chose deliberately.
 */
describe("the module's public surface — D-10's split (Phase 07.1-05)", () => {
  it("summariseMitigation survives as a callable export — the matrix's raw material", () => {
    expect(typeof summariseMitigation).toBe("function");
  });

  it("countProtectionWindowsByHero is no longer exported — the aggregation died with the view and its column", () => {
    expect(
      (mitigationSummary as Record<string, unknown>)
        .countProtectionWindowsByHero,
    ).toBeUndefined();
  });
});
