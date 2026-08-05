import { describe, expect, it } from "vitest";

import {
  assessDataBudget,
  DataBudgetExceededError,
  GIGABYTE,
  guardDataBudget,
  type DataConsumer,
} from "./dataBudget";

const consumer = (
  name: string,
  gigabytes: number,
  remedy = "prune it",
): DataConsumer => ({ name, bytes: gigabytes * GIGABYTE, remedy });

describe("assessDataBudget", () => {
  it("adds every consumer up and names the largest", () => {
    const report = assessDataBudget(20 * GIGABYTE, [
      consumer("data/", 1),
      consumer("backups/", 9),
      consumer("postgres (database)", 2),
    ]);

    expect(report.usedBytes).toBe(12 * GIGABYTE);
    expect(report.worst?.name).toBe("backups/");
    expect(report.consumers.map((row) => row.name)).toEqual([
      "backups/",
      "postgres (database)",
      "data/",
    ]);
  });

  it("is not exceeded exactly at the cap", () => {
    // The boundary is worth pinning: a run that refuses at exactly the budget
    // would make the documented number a lie by one byte.
    const report = assessDataBudget(20 * GIGABYTE, [consumer("data/", 20)]);
    expect(report.exceeded).toBe(false);
  });

  it("is exceeded one byte over", () => {
    const report = assessDataBudget(20 * GIGABYTE, [
      { name: "data/", bytes: 20 * GIGABYTE + 1, remedy: "prune it" },
    ]);
    expect(report.exceeded).toBe(true);
  });

  it("reports zero use with no consumers rather than throwing", () => {
    const report = assessDataBudget(20 * GIGABYTE, []);
    expect(report).toMatchObject({ usedBytes: 0, exceeded: false });
    expect(report.worst).toBeUndefined();
  });
});

describe("guardDataBudget", () => {
  it("lets a run through when there is room", () => {
    expect(() =>
      guardDataBudget(assessDataBudget(20 * GIGABYTE, [consumer("data/", 1)])),
    ).not.toThrow();
  });

  it("refuses, names the consumer, and says nothing was downloaded", () => {
    const report = assessDataBudget(20 * GIGABYTE, [
      consumer("backups/", 25, "delete the old dumps."),
    ]);

    let thrown: unknown;
    try {
      guardDataBudget(report);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(DataBudgetExceededError);
    const message = (thrown as Error).message;
    // Each of these is a separate promise the spec makes to the operator, so
    // each is asserted rather than the sentence as a whole.
    expect(message).toContain("Nothing was downloaded");
    expect(message).toContain("backups/");
    expect(message).toContain("delete the old dumps");
    expect(message).toContain("DOTACOACH_DATA_BUDGET_GB");
    // No per-run override, stated where someone hunting for one will read it.
    expect(message).toContain("no per-run override");
  });
});
