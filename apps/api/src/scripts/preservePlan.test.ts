import { describe, expect, it } from "vitest";

import {
  buildPreservePlan,
  formatPair,
  pickDefaultParserVersion,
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

// 2026-09-02: the actual bug found executing 01.5-05. preservePlan.ts used to
// pass the LIVE `PARSER_VERSION` import straight into buildPreservePlan.
// 01.5-03/04 bumped that constant twice as part of THEIR OWN unrelated work
// (message-layer widening), which silently re-pointed this pre-flight at a
// door with zero banked rows — reporting "0 of 0" even though 114 real,
// still-in-window matches sat banked one version behind. These tests pin the
// fix (pickDefaultParserVersion) directly against that failure shape so it
// cannot recur silently.
//
// A SECOND, related defect was found and fixed the same day, before this
// plan's execution finished: an earlier version of this fix picked the door
// with the most OVERALL population (any window state) — which, against the
// live corpus, recommended a door with 426 rows, every one of them already
// outside ADR-0013's window (measured 2026-09-02, the single largest
// population in the whole table). in-window population, not overall
// population, is the relevant count — a door nobody can re-download from
// is not a reasonable default no matter how many historical rows it carries.
const OPTS = { nowSeconds: NOW, windowDays: WINDOW_DAYS };

describe("pickDefaultParserVersion — the door destroys itself if it is a live constant", () => {
  it("prefers the live PARSER_VERSION when it has any in-window rows (the ordinary, unflagged case)", () => {
    const rows: PreservePlanRow[] = [
      ...Array.from({ length: 20 }, (_, i) =>
        row({ matchId: i + 1, parserVersion: "an-older-version" }),
      ),
      row({ matchId: 9999, parserVersion: "the-live-version" }),
    ];

    expect(
      pickDefaultParserVersion(rows, {
        ...OPTS,
        preferredVersion: "the-live-version",
      }),
    ).toBe("the-live-version");
  });

  it("falls back to the most-populated IN-WINDOW version once the live constant has zero rows at all — never an empty door just because a later plan bumped PARSER_VERSION", () => {
    const rows: PreservePlanRow[] = Array.from({ length: 114 }, (_, i) =>
      row({
        matchId: i + 1,
        parserVersion: "2026-08-29.stream-column-mapping",
      }),
    );
    // The live PARSER_VERSION ("2026-09-01.message-layer") carries NO row at
    // all here — the exact shape of the real 2026-09-02 bug: population 0,
    // inWindow 0, even though 114 real, still-in-window matches sit banked
    // one version behind.

    expect(
      pickDefaultParserVersion(rows, {
        ...OPTS,
        preferredVersion: "2026-09-01.message-layer",
      }),
    ).toBe("2026-08-29.stream-column-mapping");
  });

  it("also falls back once the live constant's only rows are OUT of window — a live row existing somewhere is not the same as it being reachable today", () => {
    const rows: PreservePlanRow[] = [
      ...Array.from({ length: 20 }, (_, i) =>
        row({ matchId: i + 1, parserVersion: "the-actionable-version" }),
      ),
      row({
        matchId: 9999,
        startDateTime: NOW - 200 * DAY, // expired — ADR-0013
        parserVersion: "the-live-version",
      }),
    ];

    expect(
      pickDefaultParserVersion(rows, {
        ...OPTS,
        preferredVersion: "the-live-version",
      }),
    ).toBe("the-actionable-version");
  });

  it("falls back by IN-WINDOW population, never overall population — the second 2026-09-02 defect", () => {
    const rows: PreservePlanRow[] = [
      // The larger OVERALL population — but every one of its rows is
      // outside the window. A door nobody can act on must never win.
      ...Array.from({ length: 400 }, (_, i) =>
        row({
          matchId: i + 1,
          startDateTime: NOW - 200 * DAY, // long expired (ADR-0013's 57-day window)
          parserVersion: "an-ancient-version",
        }),
      ),
      // The smaller OVERALL population, but genuinely in-window and
      // therefore the only one worth pricing a pass against.
      ...Array.from({ length: 10 }, (_, i) =>
        row({
          matchId: 1000 + i,
          parserVersion: "the-actionable-version",
        }),
      ),
    ];

    expect(
      pickDefaultParserVersion(rows, {
        ...OPTS,
        preferredVersion: "a-live-version-with-zero-rows",
      }),
    ).toBe("the-actionable-version");
  });

  it("returns undefined on an empty or all-out-of-window population — never throws", () => {
    expect(pickDefaultParserVersion([], OPTS)).toBeUndefined();
    expect(
      pickDefaultParserVersion([row({ parserVersion: null })], OPTS),
    ).toBeUndefined();
    expect(
      pickDefaultParserVersion([row({ startDateTime: NOW - 200 * DAY })], OPTS),
    ).toBeUndefined();
  });

  it("breaks a genuine tie toward the lexicographically greatest (newest, date-prefixed) version", () => {
    const rows: PreservePlanRow[] = [
      row({ matchId: 1, parserVersion: "2026-08-01.older" }),
      row({ matchId: 2, parserVersion: "2026-09-01.newer" }),
    ];
    expect(pickDefaultParserVersion(rows, OPTS)).toBe("2026-09-01.newer");
  });

  it("defaults nowSeconds/windowDays to the real clock and REPLAY_WINDOW_DAYS when omitted — never throws without options", () => {
    expect(() => pickDefaultParserVersion([])).not.toThrow();
  });
});

describe("buildPreservePlan — never empties merely because a live constant advanced", () => {
  it("prices a non-zero queue against the auto-picked door, reproducing (and pinning the fix for) the 2026-09-02 defect", () => {
    const rows: PreservePlanRow[] = Array.from({ length: 114 }, (_, i) =>
      row({
        matchId: i + 1,
        parserVersion: "2026-08-29.stream-column-mapping",
      }),
    );

    const target = pickDefaultParserVersion(rows, {
      ...OPTS,
      preferredVersion: "2026-09-01.message-layer",
    })!;
    const report = basePlan({ rows, parserVersion: target });

    expect(report.parserVersion).toBe("2026-08-29.stream-column-mapping");
    expect(report.population).toBe(114);
    expect(report.inWindow).toBe(114);

    // The BUG this test exists to catch: pricing against a DIFFERENT,
    // more-recently-bumped constant empties the queue even though 114 real
    // matches are banked and reachable. buildPreservePlan itself still
    // takes whatever parserVersion it is given — the fix lives in the
    // CALLER (main()) never defaulting to the live import, which is what
    // pickDefaultParserVersion and its own tests above pin.
    const staleTargetReport = basePlan({
      rows,
      parserVersion: "2026-09-01.message-layer",
    });
    expect(staleTargetReport.population).toBe(0);
  });

  it("carries the target parserVersion on the report for transparency", () => {
    const report = basePlan({ parserVersion: "some-explicit-door" });
    expect(report.parserVersion).toBe("some-explicit-door");
  });
});
