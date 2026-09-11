import { describe, expect, it } from "vitest";

import type { AbilityMatrixRow } from "./abilityMatrix";
import {
  abilityMatrixRelationSplit,
  abilityMatrixStandings,
} from "./abilityMatrixStandings";

/**
 * Fixtures are shaped like the real rows: `cells` keyed by relation then by
 * `String(bearerHeroId)`, `totals` carrying the same cell shape summed across
 * that block. A fixture that skipped `totals` would pass a test the screen
 * fails, because every reader in this file reads `totals` for the caster side.
 */
function row(
  abilityKey: string,
  sourceHeroId: number,
  blocks: Partial<
    Record<"self" | "ally" | "enemy", Record<number, [number, number]>>
  >,
  disableKind?: string,
): AbilityMatrixRow {
  const cells = { self: {}, ally: {}, enemy: {} } as AbilityMatrixRow["cells"];
  const totals = {
    self: { count: 0, totalSeconds: undefined },
    ally: { count: 0, totalSeconds: undefined },
    enemy: { count: 0, totalSeconds: undefined },
  } as AbilityMatrixRow["totals"];

  for (const [relation, bearers] of Object.entries(blocks)) {
    const key = relation as "self" | "ally" | "enemy";
    let count = 0;
    let totalSeconds: number | undefined;
    for (const [bearerId, [casts, secs]] of Object.entries(bearers ?? {})) {
      cells[key][bearerId] = { count: casts, totalSeconds: secs };
      count += casts;
      totalSeconds = (totalSeconds ?? 0) + secs;
    }
    totals[key] = { count, totalSeconds };
  }

  return { abilityKey, sourceHeroId, disableKind, cells, totals };
}

const ROSTER = [69, 25, 11, 6];

describe("abilityMatrixStandings", () => {
  it("ranks by what a hero did to OTHER people, never to himself (C-7)", () => {
    const rows = [
      // Doom stuns two enemies for 40s total.
      row("infernal_blade", 69, { enemy: { 11: [2, 25], 6: [1, 15] } }, "stun"),
      // …and Eul's himself for 300s. This is the shape criterion 7 names:
      // 80 of 173 motion events on the real match are self-applied.
      row("eul", 69, { self: { 69: [12, 300] } }, "motion"),
    ];

    const [doom] = abilityMatrixStandings(rows, ROSTER, "typed-control");

    expect(doom?.appliedToOthers).toBe(40);
    expect(doom?.appliedCasts).toBe(3);
    // His own 300s never reach either side of the ledger.
    expect(doom?.received).toBe(0);
  });

  it("counts what was applied TO a hero by someone else", () => {
    const rows = [
      row("earth_spike", 26, { enemy: { 69: [8, 27.1] } }, "stun"),
      row("hex", 26, { enemy: { 69: [10, 20.4] } }, "stun"),
    ];

    const [doom] = abilityMatrixStandings(rows, ROSTER, "typed-control");

    expect(doom?.received).toBeCloseTo(47.5, 5);
    expect(doom?.receivedCasts).toBe(18);
  });

  it("the typed reading ignores rows Valve did not flag; the other does not", () => {
    const rows = [
      row("infernal_blade", 69, { enemy: { 11: [2, 25] } }, "stun"),
      row("drum_of_endurance", 69, { ally: { 25: [1, 472.5] } }),
    ];

    const typed = abilityMatrixStandings(rows, ROSTER, "typed-control");
    const all = abilityMatrixStandings(rows, ROSTER, "all-effects");

    expect(typed[0]?.appliedToOthers).toBe(25);
    expect(all[0]?.appliedToOthers).toBeCloseTo(497.5, 5);
  });

  it("the two readings can disagree about the order — the measured shape", () => {
    // Doom: little aura, real control. Shadow Fiend: a long aura, little
    // control. This is 8978267656 in miniature — 6th by all effects, 1st by
    // typed control, and the reverse for the other hero.
    const rows = [
      row("infernal_blade", 69, { enemy: { 11: [70, 174.9] } }, "stun"),
      row("presence_of_the_dark_lord", 11, { enemy: { 69: [19, 866] } }),
    ];

    const typed = abilityMatrixStandings(rows, ROSTER, "typed-control");
    const all = abilityMatrixStandings(rows, ROSTER, "all-effects");

    const typedDoom = typed.find((one) => one.heroId === 69);
    const typedFiend = typed.find((one) => one.heroId === 11);
    const allDoom = all.find((one) => one.heroId === 69);
    const allFiend = all.find((one) => one.heroId === 11);

    expect(typedDoom?.appliedRank).toBe(1);
    expect(typedFiend?.appliedRank).toBeGreaterThan(1);
    expect(allFiend?.appliedRank).toBe(1);
    expect(allDoom?.appliedRank).toBeGreaterThan(1);
  });

  it("ties share a rank, and a hero with nothing is still in the table", () => {
    const rows = [
      row("a", 69, { enemy: { 11: [1, 50] } }, "stun"),
      row("b", 25, { enemy: { 11: [1, 50] } }, "stun"),
    ];

    const standings = abilityMatrixStandings(rows, ROSTER, "typed-control");

    expect(standings).toHaveLength(ROSTER.length);
    expect(standings.find((one) => one.heroId === 69)?.appliedRank).toBe(1);
    expect(standings.find((one) => one.heroId === 25)?.appliedRank).toBe(1);
    // The next DISTINCT value takes rank 2, not rank 3.
    expect(standings.find((one) => one.heroId === 11)?.appliedRank).toBe(2);
    expect(standings.find((one) => one.heroId === 6)?.appliedToOthers).toBe(0);
  });

  it("an unclosed span contributes no seconds but still counts as an application", () => {
    const cells = {
      self: {},
      ally: {},
      enemy: {},
    } as AbilityMatrixRow["cells"];
    cells.enemy["11"] = { count: 3, totalSeconds: undefined };
    const unclosed: AbilityMatrixRow = {
      abilityKey: "dust",
      sourceHeroId: 69,
      cells,
      totals: {
        self: { count: 0 },
        ally: { count: 0 },
        enemy: { count: 3, totalSeconds: undefined },
      },
    };

    const [doom] = abilityMatrixStandings([unclosed], ROSTER, "all-effects");

    expect(doom?.appliedToOthers).toBe(0);
    expect(doom?.appliedCasts).toBe(3);
  });

  it("is total on empty input", () => {
    expect(abilityMatrixStandings([], ROSTER, "typed-control")).toHaveLength(4);
  });
});

describe("abilityMatrixRelationSplit", () => {
  it("adds up — self + ally + enemy is applied, by construction", () => {
    const rows = [
      row("devour", 69, { self: { 69: [1, 1980] } }),
      row("drum", 69, { self: { 69: [1, 1525.4] }, ally: { 25: [1, 472.5] } }),
      row("infernal_blade", 69, { enemy: { 11: [2, 90.3] } }, "stun"),
    ];

    const split = abilityMatrixRelationSplit(rows, 69);

    expect(split.self).toBeCloseTo(3505.4, 5);
    expect(split.ally).toBeCloseTo(472.5, 5);
    expect(split.enemy).toBeCloseTo(90.3, 5);
    expect(split.applied).toBeCloseTo(split.self + split.ally + split.enemy, 5);
  });

  it("holds the identity when a relation contributes nothing", () => {
    const split = abilityMatrixRelationSplit(
      [row("scorched_earth", 69, { self: { 69: [1, 548] } })],
      69,
    );

    expect(split.ally).toBe(0);
    expect(split.enemy).toBe(0);
    expect(split.applied).toBe(split.self);
  });

  it("keeps received out of the applied sum", () => {
    const rows = [
      row("devour", 69, { self: { 69: [1, 1980] } }),
      row("earth_spike", 26, { enemy: { 69: [8, 27.1] } }, "stun"),
    ];

    const split = abilityMatrixRelationSplit(rows, 69);

    expect(split.applied).toBe(1980);
    expect(split.received).toBeCloseTo(27.1, 5);
  });

  it("scopes to a reading when asked", () => {
    const rows = [
      row("drum", 69, { ally: { 25: [1, 472.5] } }),
      row("infernal_blade", 69, { enemy: { 11: [2, 90.3] } }, "stun"),
    ];

    expect(
      abilityMatrixRelationSplit(rows, 69, "typed-control").applied,
    ).toBeCloseTo(90.3, 5);
    expect(
      abilityMatrixRelationSplit(rows, 69, "all-effects").applied,
    ).toBeCloseTo(562.8, 5);
  });
});
