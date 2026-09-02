import { describe, expect, it } from "vitest";

import {
  buildPreservePlan,
  formatPair,
  type PreservePlanRow,
} from "./preservePlan";

const NOW = 1_700_000_000; // arbitrary fixed epoch seconds
const DAY = 24 * 60 * 60;
const WINDOW_DAYS = 57;
const PARSER = "2026-08-29.stream-column-mapping";
const ENTITY_BOUND = 60 * 1024 * 1024;

function row(over: Partial<PreservePlanRow> = {}): PreservePlanRow {
  return {
    matchId: 1,
    startDateTime: NOW - 5 * DAY,
    parserVersion: PARSER,
    ...over,
  };
}

function basePlan(over: Partial<Parameters<typeof buildPreservePlan>[0]> = {}) {
  return buildPreservePlan({
    rows: [],
    nowSeconds: NOW,
    windowDays: WINDOW_DAYS,
    parserVersion: PARSER,
    usedBytes: 0,
    budgetBytes: Number.MAX_SAFE_INTEGER,
    entityArtifactBytes: 0,
    entityArtifactBound: ENTITY_BOUND,
    ...over,
  });
}

describe("buildPreservePlan — ordering", () => {
  it("orders matchIds oldest first, regardless of input order", () => {
    const rows: PreservePlanRow[] = [
      row({ matchId: 3, startDateTime: NOW - 1 * DAY }),
      row({ matchId: 1, startDateTime: NOW - 10 * DAY }),
      row({ matchId: 2, startDateTime: NOW - 5 * DAY }),
    ];

    const report = basePlan({ rows });

    expect(report.matchIds).toEqual([1, 2, 3]);
    expect(report.inWindow).toBe(3);
    expect(report.population).toBe(3);
  });

  it("excludes out-of-window rows from matchIds/inWindow but keeps them in population", () => {
    const rows: PreservePlanRow[] = [
      row({ matchId: 1, startDateTime: NOW - 5 * DAY }), // in window
      row({ matchId: 2, startDateTime: NOW - 100 * DAY }), // outside — cannot be re-requested (ADR-0013)
    ];

    const report = basePlan({ rows });

    expect(report.matchIds).toEqual([1]);
    expect(report.inWindow).toBe(1);
    expect(report.population).toBe(2);
  });
});

describe("buildPreservePlan — empty population", () => {
  it("never divides or throws — renders 0 of 0", () => {
    const report = basePlan({ rows: [] });

    expect(report.population).toBe(0);
    expect(report.inWindow).toBe(0);
    expect(report.matchIds).toEqual([]);
    expect(report.staleRows).toBe(0);
    expect(report.projectedBytes).toBe(0);
    expect(report.projectedHours).toBe(0);
    expect(report.diskGateFailed).toBe(false);
    expect(report.entityGateFailed).toBe(false);
    expect(formatPair(report.inWindow, report.population)).toBe("0 of 0");
  });
});

describe("buildPreservePlan — current-version scoping vs staleness", () => {
  it("scopes population/inWindow/matchIds to the CURRENT parser version, and counts everything else in-window separately as staleRows", () => {
    const rows: PreservePlanRow[] = [
      row({ matchId: 1, parserVersion: PARSER }), // in window, current version — queued
      row({ matchId: 2, parserVersion: "an-older-version" }), // in window, stale — NOT queued
      row({ matchId: 3, parserVersion: null }), // in window, stale (never parsed on any named version) — NOT queued
      row({
        matchId: 4,
        startDateTime: NOW - 100 * DAY, // outside window — must not count anywhere
        parserVersion: "an-older-version",
      }),
    ];

    const report = basePlan({ rows });

    expect(report.population).toBe(1);
    expect(report.inWindow).toBe(1);
    expect(report.matchIds).toEqual([1]);
    // staleRows is a SEPARATE population from inWindow — it must never be
    // read as a subset fraction of it (see the field's own doc comment).
    expect(report.staleRows).toBe(2);
  });
});

describe("buildPreservePlan — disk gate", () => {
  it("FAILS once projected usage exceeds the cap, and not before", () => {
    const bytesPerMatch = 56 * 1024 * 1024;
    const rows: PreservePlanRow[] = [row({ matchId: 1 }), row({ matchId: 2 })];
    const projected = rows.length * bytesPerMatch;

    const atCap = basePlan({
      rows,
      usedBytes: 0,
      budgetBytes: projected, // exactly at the cap — not "exceeded"
    });
    expect(atCap.diskGateFailed).toBe(false);

    const overCap = basePlan({
      rows,
      usedBytes: 1, // one byte of pre-existing usage tips it over
      budgetBytes: projected,
    });
    expect(overCap.diskGateFailed).toBe(true);
  });
});

describe("buildPreservePlan — entity-artifact gate", () => {
  it("FAILS once the artifact is over 80% of its bound, and not before", () => {
    const atThreshold = basePlan({
      entityArtifactBytes: ENTITY_BOUND * 0.8,
      entityArtifactBound: ENTITY_BOUND,
    });
    expect(atThreshold.entityGateFailed).toBe(false);

    const overThreshold = basePlan({
      entityArtifactBytes: ENTITY_BOUND * 0.8 + 1,
      entityArtifactBound: ENTITY_BOUND,
    });
    expect(overThreshold.entityGateFailed).toBe(true);
  });
});

describe("formatPair", () => {
  it("prints a pair without dividing, including 0 of 0", () => {
    expect(formatPair(0, 0)).toBe("0 of 0");
    expect(formatPair(3, 10)).toBe("3 of 10");
  });
});
