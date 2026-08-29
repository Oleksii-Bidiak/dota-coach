import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import type { CaptureEntitlement } from "../entitlements/entitlementStore";
import { HIGH_MMR_COHORT } from "./highMmrIngest";
import {
  EXPLICIT_MATCH_LIST_COHORT,
  planReplayAcquisition,
  replayAcquisitionCohorts,
  REPLAY_WINDOW_DAYS,
} from "./replayPlan";
import { createMemoryReplayStore } from "./replayStore";

const NOW_MS = 1_753_800_000_000; // fixed clock — the window edge is relative
const NOW_S = NOW_MS / 1000;
const DAY_S = 24 * 60 * 60;

const COHORT = "account:42";

function candidate(matchId: number, ageDays: number, cohort = COHORT) {
  return { matchId, cohort, startEpochSeconds: NOW_S - ageDays * DAY_S };
}

function entitlement(
  steamAccountId: number,
  plan: CaptureEntitlement["plan"],
  lastDrainedAt: Date | null,
): CaptureEntitlement {
  return {
    steamAccountId,
    plan,
    activeUntil: new Date(NOW_MS + DAY_S * 1000),
    grantedAt: new Date(NOW_MS),
    updatedAt: new Date(NOW_MS),
    lastDrainedAt,
  };
}

describe("planReplayAcquisition", () => {
  it("queues the oldest match first — the one about to 502", async () => {
    const store = createMemoryReplayStore([
      candidate(103, 3),
      candidate(101, 40),
      candidate(102, 20),
    ]);

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [COHORT] },
    );

    expect(plan.cohorts[0]?.queue).toEqual([101, 102, 103]);
    expect(plan.queued).toBe(3);
  });

  it("drops matches past the retention window", async () => {
    const store = createMemoryReplayStore([
      candidate(101, REPLAY_WINDOW_DAYS + 1),
      candidate(102, REPLAY_WINDOW_DAYS - 1),
    ]);

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [COHORT] },
    );

    expect(plan.cohorts[0]?.candidates).toBe(1);
    expect(plan.cohorts[0]?.queue).toEqual([102]);
  });

  it("skips a match that is already parsed, without counting it as lost", async () => {
    const store = createMemoryReplayStore([
      candidate(101, 10),
      candidate(102, 5),
    ]);
    await store.putDerived(101, { positions: [], creepDeaths: [] });

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [COHORT] },
    );

    expect(plan.cohorts[0]).toMatchObject({
      candidates: 2,
      alreadyParsed: 1,
      permanentlyLost: 0,
      queue: [102],
    });
  });

  it("re-queues a match parsed before the parser learned creep deaths", async () => {
    // The behaviour SPEC-0037 §F depends on. 149 matches were banked by a
    // parser that emitted positions only; if those counted as done, the decode
    // table could never be built from them — and their replays expire inside
    // 57 days, so "later" is not available.
    const store = createMemoryReplayStore([candidate(101, 10)]);
    await store.putDerived(101, { positions: [] });

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [COHORT] },
    );

    expect(plan.cohorts[0]).toMatchObject({ alreadyParsed: 0, queue: [101] });
  });

  it("treats a recorded reason for a missing stream as parsed, not as unfinished", async () => {
    // Lone Druid's Spirit Bear: the parser looked, could not attribute the
    // creep stream, and said so. Re-queueing that match would re-download
    // 56 MB every week for an answer that cannot change until the parser
    // learns hero-owned units — while its positions are already banked.
    const store = createMemoryReplayStore([candidate(101, 10)]);
    await store.putDerived(101, {
      positions: [],
      creepDeathsUnavailable: "npc_dota_lone_druid_bear1×285",
    });

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [COHORT] },
    );

    expect(plan.cohorts[0]).toMatchObject({ alreadyParsed: 1, queue: [] });
  });

  it("counts an expired match as permanent loss and never queues it again", async () => {
    const store = createMemoryReplayStore([
      candidate(101, 50),
      candidate(102, 5),
    ]);
    store.attempts.set(101, "expired");

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [COHORT] },
    );

    expect(plan.cohorts[0]).toMatchObject({
      permanentlyLost: 1,
      alreadyParsed: 0,
      queue: [102],
    });
  });

  it("keeps a non-terminal attempt queued, and says it is a retry", async () => {
    // no-salt means the OpenDota queue had not reached it yet — the file may
    // well still be there, so giving up on it would lose a live replay.
    const store = createMemoryReplayStore([
      candidate(101, 10),
      candidate(102, 5),
    ]);
    store.attempts.set(101, "no-salt");
    store.attempts.set(102, "failed");

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [COHORT] },
    );

    expect(plan.cohorts[0]).toMatchObject({
      retrying: 2,
      permanentlyLost: 0,
      queue: [101, 102],
    });
  });

  it("walks every requested cohort and totals what it would acquire", async () => {
    const other = "account:7";
    const store = createMemoryReplayStore([
      candidate(101, 10),
      candidate(201, 10, other),
      candidate(202, 3, other),
    ]);

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [other, COHORT] },
    );

    expect(plan.cohorts.map((cohort) => cohort.cohort)).toEqual([
      other,
      COHORT,
    ]);
    expect(plan.queued).toBe(3);
  });
});

describe("planReplayAcquisition — the `--match` door (SPEC-0089, 01.3-15)", () => {
  it("filters an explicit id list by window, exactly as a cohort's own candidates are", async () => {
    const store = createMemoryReplayStore([
      candidate(101, REPLAY_WINDOW_DAYS - 1),
      candidate(102, REPLAY_WINDOW_DAYS + 1), // aged out
    ]);

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [], matchIds: [101, 102] },
    );

    expect(plan.cohorts).toHaveLength(1);
    expect(plan.cohorts[0]).toMatchObject({
      cohort: EXPLICIT_MATCH_LIST_COHORT,
      candidates: 1,
      queue: [101],
    });
  });

  it("drops an id with no cached row at all, rather than throwing", async () => {
    const store = createMemoryReplayStore([candidate(101, 5)]);

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [], matchIds: [101, 999] },
    );

    expect(plan.cohorts[0]).toMatchObject({ candidates: 1, queue: [101] });
  });

  it("skips an already-parsed id rather than re-queuing it for download", async () => {
    const store = createMemoryReplayStore([
      candidate(101, 10),
      candidate(102, 5),
    ]);
    await store.putDerived(101, { positions: [], creepDeaths: [] });

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [], matchIds: [101, 102] },
    );

    expect(plan.cohorts[0]).toMatchObject({
      candidates: 2,
      alreadyParsed: 1,
      queue: [102],
    });
  });

  it("counts a terminal attempt as permanent loss, same as a cohort candidate would", async () => {
    const store = createMemoryReplayStore([
      candidate(101, 30),
      candidate(102, 5),
    ]);
    store.attempts.set(101, "expired");

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [], matchIds: [101, 102] },
    );

    expect(plan.cohorts[0]).toMatchObject({
      permanentlyLost: 1,
      queue: [102],
    });
  });

  it("PRESERVES the caller's order — Chen-first — instead of re-sorting oldest-first", async () => {
    // 103 is the YOUNGEST of the three but listed first — the SPEC-0089 §G
    // shape: the family match goes first even though it is not the oldest.
    const store = createMemoryReplayStore([
      candidate(101, 40),
      candidate(102, 20),
      candidate(103, 3),
    ]);

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [], matchIds: [103, 101, 102] },
    );

    expect(plan.cohorts[0]?.queue).toEqual([103, 101, 102]);
  });

  it("bypasses cohort listing entirely — `cohorts` is ignored when `matchIds` is given", async () => {
    const store = createMemoryReplayStore([
      candidate(101, 5, "account:1"),
      candidate(999, 5, COHORT), // would be a candidate of COHORT, but unrequested
    ]);

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [COHORT], matchIds: [101] },
    );

    expect(plan.cohorts).toHaveLength(1);
    expect(plan.cohorts[0]).toMatchObject({ candidates: 1, queue: [101] });
  });

  it("re-queues a stale-but-present id when refreshStale is set (SPEC-0091, 01.4-01)", async () => {
    const store = createMemoryReplayStore([candidate(101, 10)]);
    await store.putDerived(101, { positions: [], creepDeaths: [] });
    // Simulates a row written by an EARLIER parser version — putDerived
    // always stamps the current one, so the fixture backdates it directly.
    store.derivedVersions.set(101, "some-older-parser-version");

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [], matchIds: [101], refreshStale: true },
    );

    expect(plan.cohorts[0]).toMatchObject({ alreadyParsed: 0, queue: [101] });
  });

  it("keeps a stale-but-present id `alreadyParsed` when refreshStale is absent — the default path is byte-identical to today", async () => {
    const store = createMemoryReplayStore([candidate(101, 10)]);
    await store.putDerived(101, { positions: [], creepDeaths: [] });
    store.derivedVersions.set(101, "some-older-parser-version");

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [], matchIds: [101] },
    );

    expect(plan.cohorts[0]).toMatchObject({ alreadyParsed: 1, queue: [] });
  });

  it("leaves a CURRENT row alone even with refreshStale set — the flag re-queues stale rows, not every row", async () => {
    const store = createMemoryReplayStore([candidate(101, 10)]);
    // putDerived stamps today's PARSER_VERSION — this row is already current.
    await store.putDerived(101, { positions: [], creepDeaths: [] });

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [], matchIds: [101], refreshStale: true },
    );

    expect(plan.cohorts[0]).toMatchObject({ alreadyParsed: 1, queue: [] });
  });

  it("counts a stale id with a terminal attempt as a loss, not a queue slot, even with refreshStale set", async () => {
    const store = createMemoryReplayStore([candidate(101, 30)]);
    await store.putDerived(101, { positions: [], creepDeaths: [] });
    store.derivedVersions.set(101, "some-older-parser-version");
    store.attempts.set(101, "expired");

    const plan = await planReplayAcquisition(
      { replays: store, now: () => NOW_MS },
      { cohorts: [], matchIds: [101], refreshStale: true },
    );

    expect(plan.cohorts[0]).toMatchObject({
      alreadyParsed: 0,
      permanentlyLost: 1,
      queue: [],
    });
  });

  it("never calls staleDerived on a cohort request, even with refreshStale set — D-02's byte-unchanged guard", async () => {
    const store = createMemoryReplayStore([candidate(101, 10)]);
    const throwingStore = {
      ...store,
      staleDerived(): Promise<Set<number>> {
        throw new Error("staleDerived must never be called on the cohort path");
      },
    };

    const plan = await planReplayAcquisition(
      { replays: throwingStore, now: () => NOW_MS },
      { cohorts: [COHORT], refreshStale: true },
    );

    expect(plan.cohorts[0]?.candidates).toBe(1);
  });
});

describe("replayAcquisitionCohorts", () => {
  it("puts paying accounts first and the etalon last", () => {
    const cohorts = replayAcquisitionCohorts(
      [
        entitlement(1, "comp", null),
        entitlement(2, "pro", new Date(NOW_MS - 1000)),
      ],
      NOW_MS,
    );

    expect(cohorts).toEqual(["account:2", "account:1", HIGH_MMR_COHORT]);
  });

  it("leaves an expired entitlement out entirely", () => {
    const expired = entitlement(3, "pro", null);
    expired.activeUntil = new Date(NOW_MS - 1);

    expect(replayAcquisitionCohorts([expired], NOW_MS)).toEqual([
      HIGH_MMR_COHORT,
    ]);
  });

  it("still walks the etalon when nobody is entitled", () => {
    expect(replayAcquisitionCohorts([], NOW_MS)).toEqual([HIGH_MMR_COHORT]);
  });
});

/**
 * The acceptance criterion says the dry run makes ZERO vendor calls. Asserting
 * that by counting calls would only prove it for the paths a test happens to
 * walk; asserting it structurally proves it for every path, including ones
 * nobody has written yet.
 *
 * The planning module depends on a storage port and nothing else. A port that
 * cannot reach a vendor cannot spend one — so the thing to pin is the import
 * list, the same way `packages/dota-client` is pinned out of `apps/web`.
 */
describe("the acquisition planner's dependencies", () => {
  it("imports no vendor client, so zero calls is structural", () => {
    const source = readFileSync(
      resolve(process.cwd(), "src/corpus/replayPlan.ts"),
      "utf8",
    );

    expect(source).not.toMatch(/@dotacoach\/dota-client/);
    expect(source).not.toMatch(/from "\.\/run"/);
    expect(source).not.toMatch(/meteredFetch/);
  });
});
