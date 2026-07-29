import { describe, expect, it } from "vitest";

import type { ChosenFocus } from "@dotacoach/core";

import { createMemoryFocusStore } from "./focusStore";

const ACCOUNT = 111;

const goal = (metricId: string, chosenAt: string): ChosenFocus => ({
  text: `goal:${metricId}`,
  metricId,
  comparator: "<=",
  target: 6,
  chosenAt,
  basis: { games: 15, achievedShare: 0.4 },
});

/** A clock the test drives, so "oldest" is a fact and not a race. */
function storeAt(times: string[]) {
  let tick = 0;
  return createMemoryFocusStore(() => new Date(times[tick++] ?? times.at(-1)!));
}

describe("focus store — replacement order", () => {
  it("retires the OLDEST active goal, not the last one inserted", async () => {
    // Only visible above a limit of one, which is exactly the configuration
    // the spec says a tier will turn on later (SPEC-0017 §D). At today's limit
    // of 1 a reversed sort would look identical and ship unnoticed.
    const store = storeAt([
      "2026-07-01T00:00:00.000Z",
      "2026-07-02T00:00:00.000Z",
      "2026-07-03T00:00:00.000Z",
    ]);
    await store.choose(ACCOUNT, goal("deaths", "a"), 3);
    await store.choose(ACCOUNT, goal("gpm", "b"), 3);

    const { active, replaced } = await store.choose(
      ACCOUNT,
      goal("csAtTen", "c"),
      2,
    );
    expect(replaced.map((row) => row.focus.metricId)).toEqual(["deaths"]);
    expect(active.map((row) => row.focus.metricId)).toEqual([
      "gpm",
      "csAtTen",
    ]);
  });

  it("keeps a retired row rather than deleting it", async () => {
    const store = createMemoryFocusStore();
    await store.choose(ACCOUNT, goal("deaths", "a"), 1);
    const { replaced } = await store.choose(ACCOUNT, goal("gpm", "b"), 1);

    expect(replaced).toHaveLength(1);
    // Retired, not gone: games were judged against it, and the export has to
    // be able to explain why.
    expect(replaced[0]?.clearedAt).toBeInstanceOf(Date);
    expect(await store.listActive(ACCOUNT)).toHaveLength(1);
  });

  it("never leaves more than the limit active", async () => {
    const store = createMemoryFocusStore();
    for (const metric of ["deaths", "gpm", "csAtTen"]) {
      await store.choose(ACCOUNT, goal(metric, metric), 1);
    }
    expect(await store.listActive(ACCOUNT)).toHaveLength(1);
  });

  it("keeps accounts apart", async () => {
    const store = createMemoryFocusStore();
    await store.choose(ACCOUNT, goal("deaths", "a"), 1);
    await store.choose(222, goal("gpm", "b"), 1);
    expect(await store.listActive(ACCOUNT)).toHaveLength(1);
    expect(await store.listActive(222)).toHaveLength(1);
  });
});
