import { describe, expect, it } from "vitest";

import { alignByOrder, MAX_SHIFT_SECONDS } from "./creepAlignment";

const at = (
  timeSeconds: number,
  label = "",
): { timeSeconds: number; label: string } => ({
  timeSeconds,
  label,
});

describe("alignByOrder", () => {
  it("pairs two streams of the same events, shifted by less than a second", () => {
    const pairs = alignByOrder(
      [at(29.8), at(41.2), at(44.9)],
      [at(30), at(41), at(45)],
    );

    expect(
      pairs.map((p) => [p.ours.timeSeconds, p.theirs.timeSeconds]),
    ).toEqual([
      [29.8, 30],
      [41.2, 41],
      [44.9, 45],
    ]);
  });

  it("resolves two deaths inside one second by ORDER, which a window cannot", () => {
    // The case that decided the method. Both sources inherit the server's
    // ordering, so first-pairs-with-first even though a ±1 s window would see
    // two equally good candidates for each.
    const pairs = alignByOrder(
      [at(120.1, "melee"), at(120.6, "ranged")],
      [at(120, "A"), at(120, "B")],
    );

    expect(pairs.map((p) => [p.ours.label, p.theirs.label])).toEqual([
      ["melee", "A"],
      ["ranged", "B"],
    ]);
  });

  it("skips an event one source has and the other does not, without shifting the rest", () => {
    // A deny in our stream and nothing in theirs: everything after it must
    // still line up. Getting this wrong is what made two npcIds
    // self-contradictory before denies were excluded.
    const pairs = alignByOrder(
      [at(10, "kill"), at(11, "deny"), at(20, "kill2"), at(30, "kill3")],
      [at(10, "A"), at(20, "B"), at(30, "C")],
    );

    expect(pairs.map((p) => [p.ours.label, p.theirs.label])).toEqual([
      ["kill", "A"],
      ["kill2", "B"],
      ["kill3", "C"],
    ]);
  });

  it("refuses a pair further apart than the shift ceiling rather than inventing one", () => {
    const pairs = alignByOrder([at(10)], [at(10 + MAX_SHIFT_SECONDS + 1)]);

    expect(pairs).toEqual([]);
  });

  it("returns nothing when either side is empty", () => {
    expect(alignByOrder([], [at(10)])).toEqual([]);
    expect(alignByOrder([at(10)], [])).toEqual([]);
  });
});
