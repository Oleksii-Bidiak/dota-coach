import { describe, expect, it } from "vitest";

import type { DerivedModifierEvent } from "../domain/replayDerived";
import {
  countProtectionWindowsByHero,
  summariseMitigation,
  type MitigationSummary,
} from "./mitigationSummary";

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

describe("countProtectionWindowsByHero", () => {
  const summaryFor = (
    entries: MitigationSummary["entries"],
  ): MitigationSummary => ({ entries });

  it("returns one row per rostered hero, including one with no window at all — windows: 0, not absent", () => {
    const rows = countProtectionWindowsByHero(summaryFor([]), ROSTER);

    expect(rows).toEqual(ROSTER.map((heroId) => ({ heroId, windows: 0 })));
  });

  it("counts by the window's heroId — three windows on one hero, zero on the rest", () => {
    const rows = countProtectionWindowsByHero(
      summaryFor([
        {
          heroId: 1,
          ability: "item_black_king_bar",
          fromSeconds: 0,
          toSeconds: 5,
        },
        {
          heroId: 1,
          ability: "item_black_king_bar",
          fromSeconds: 10,
          toSeconds: 15,
        },
        {
          heroId: 1,
          ability: "item_black_king_bar",
          fromSeconds: 20,
          toSeconds: 25,
        },
      ]),
      ROSTER,
    );

    expect(rows).toEqual([
      { heroId: 1, windows: 3 },
      { heroId: 2, windows: 0 },
      { heroId: 3, windows: 0 },
    ]);
  });

  it("carries an exact two-field key set — heroId and windows, never an amount", () => {
    const rows = countProtectionWindowsByHero(summaryFor([]), [1]);

    expect(Object.keys(rows[0] ?? {}).sort()).toEqual(["heroId", "windows"]);
  });
});

/**
 * D-10's split (Phase 07.1-05): the `/mitigation` VIEW dies, `summariseMitigation`
 * survives as the effects matrix's raw material. Checked as a SHAPE, not as a
 * file on disk — a file-existence check passes on a module that kept
 * everything, which is exactly the wrong half to get wrong here.
 *
 * Task 2 (this half): the surviving export is still callable. Task 3 extends
 * this same describe block with the other half — that `countProtectionWindowsByHero`
 * is no longer exported — once it is actually the task that removes it; asserting
 * that here would fail on an ordering this plan chose deliberately.
 */
describe("the module's public surface — D-10's split (Phase 07.1-05)", () => {
  it("summariseMitigation survives as a callable export — the matrix's raw material", () => {
    expect(typeof summariseMitigation).toBe("function");
  });
});
