import type { ReplayFacts } from "@dotacoach/dota-client";
import { DotaClientError } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { BudgetExhaustedError } from "../budget/callBudget";
import {
  acquireReplays,
  type ReplayAcquireDeps,
  type ReplayFileStore,
} from "./replayAcquire";
import { ReplayStatusError, type DownloadOutcome } from "./replayDownload";
import { createMemoryReplayStore } from "./replayStore";

const NOW_MS = 1_753_800_000_000;
const NOW_S = NOW_MS / 1000;
const DAY_S = 24 * 60 * 60;
const COHORT = "account:42";

const candidate = (matchId: number, ageDays = 5) => ({
  matchId,
  cohort: COHORT,
  startEpochSeconds: NOW_S - ageDays * DAY_S,
});

const SALTED: ReplayFacts = { salt: 111, cluster: 274, hasGcData: true };

/**
 * A complete parse — both streams the parser emits since SPEC-0037 §F. Empty
 * arrays, but PRESENT: the store's definition of "already parsed" is that the
 * row carries everything today's parser extracts, so a positions-only payload
 * is deliberately not one (see "re-queues a match parsed before creep deaths").
 */
const PARSED = { positions: [], creepDeaths: [] };
const UNSALTED: ReplayFacts = { hasGcData: false };

interface Overrides {
  facts?: (matchId: number) => ReplayFacts;
  download?: (url: string, path: string) => Promise<DownloadOutcome>;
  parse?: (path: string) => Promise<unknown>;
  consume?: (vendor: string) => Promise<void>;
  /** Replays a previous run downloaded and could not parse. */
  onDisk?: string[];
}

function makeDeps(
  store: ReturnType<typeof createMemoryReplayStore>,
  overrides: Overrides = {},
) {
  const removed: string[] = [];
  const onDisk = new Set(overrides.onDisk ?? []);
  const files: ReplayFileStore = {
    pathFor: (matchId) => `/tmp/${matchId}.dem`,
    remove: (path) => {
      removed.push(path);
      onDisk.delete(path);
      return Promise.resolve();
    },
    exists: (path) => Promise.resolve(onDisk.has(path)),
  };
  const deps: ReplayAcquireDeps = {
    replays: store,
    salts: {
      fetchReplayFacts: vi.fn((matchId: number) =>
        Promise.resolve(overrides.facts?.(matchId) ?? SALTED),
      ),
      requestMatchParse: vi.fn(() => Promise.resolve()),
    },
    downloader: {
      download: vi.fn(
        overrides.download ?? (() => Promise.resolve<DownloadOutcome>("ok")),
      ),
    },
    parser: {
      parse: vi.fn(overrides.parse ?? (() => Promise.resolve(PARSED))),
    },
    files,
    budget: { consume: vi.fn(overrides.consume ?? (() => Promise.resolve())) },
    log: vi.fn(),
    now: () => NOW_MS,
  };
  return { deps, removed };
}

describe("acquireReplays", () => {
  it("downloads, parses, stores and PRESERVES the .dem by default (D-05)", async () => {
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps, removed } = makeDeps(store);

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary).toMatchObject({
      downloaded: 1,
      parsed: 1,
      preserved: 1,
      deleted: 0,
      retained: 0,
      expired: 0,
      failed: 0,
    });
    expect(store.derived.get(101)).toEqual(PARSED);
    // Preservation is the default (D-05, 2026-09-02) — `files.remove` is
    // never called on a successful parse unless the caller opts out.
    expect(removed).toEqual([]);
  });

  it("deletes the .dem when preservation is explicitly OFF, exactly as before D-05", async () => {
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps, removed } = makeDeps(store);

    const summary = await acquireReplays(deps, {
      cohorts: [COHORT],
      preserveDem: false,
    });

    expect(summary).toMatchObject({
      downloaded: 1,
      parsed: 1,
      preserved: 0,
      deleted: 1,
      expired: 0,
      failed: 0,
    });
    expect(store.derived.get(101)).toEqual(PARSED);
    expect(removed).toEqual(["/tmp/101.dem"]);
  });

  it("KEEPS the .dem when the parse throws, so the transfer is not paid twice (preservation ON)", async () => {
    // Reversed on 2026-08-06 by founder decision. The old rule deleted here to
    // protect the disk; it cost six fully downloaded replays in one run when
    // Application Control refused the parser launch, which on the operator's
    // link was an hour of transfer. The disk is protected by the data-budget
    // gate instead, which refuses the NEXT run rather than losing this one.
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps, removed } = makeDeps(store, {
      parse: () => Promise.reject(new Error("corrupt entity stream")),
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(removed).toEqual([]);
    expect(summary).toMatchObject({
      downloaded: 1,
      parsed: 0,
      deleted: 0,
      preserved: 0,
      retained: 1,
      failed: 1,
    });
    expect(store.attempts.get(101)).toBe("failed");
    expect(store.derived.has(101)).toBe(false);
  });

  it("KEEPS the .dem when the parse throws even with preservation OFF — a failed parse never deletes", async () => {
    // `retained` and `preserved` are separate counters with separate
    // meanings (T-01.5-01B): a FAILED parse must never land in `preserved`,
    // under either setting.
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps, removed } = makeDeps(store, {
      parse: () => Promise.reject(new Error("corrupt entity stream")),
    });

    const summary = await acquireReplays(deps, {
      cohorts: [COHORT],
      preserveDem: false,
    });

    expect(removed).toEqual([]);
    expect(summary).toMatchObject({
      downloaded: 1,
      parsed: 0,
      deleted: 0,
      preserved: 0,
      retained: 1,
      failed: 1,
    });
    expect(store.attempts.get(101)).toBe("failed");
    expect(store.derived.has(101)).toBe(false);
  });

  it("reuses a replay already on disk — no vendor call, no transfer", async () => {
    // The payoff of keeping it: the retry costs a parse, not ten minutes.
    // preserveDem: false pins the pre-D-05 deletion assertions below; the
    // reuse behaviour itself is independent of the preservation setting.
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps, removed } = makeDeps(store, { onDisk: ["/tmp/101.dem"] });

    const summary = await acquireReplays(deps, {
      cohorts: [COHORT],
      preserveDem: false,
    });

    expect(summary).toMatchObject({
      reused: 1,
      downloaded: 0,
      parsed: 1,
      deleted: 1,
    });
    expect(deps.salts.fetchReplayFacts).not.toHaveBeenCalled();
    expect(deps.budget.consume).not.toHaveBeenCalled();
    expect(deps.downloader.download).not.toHaveBeenCalled();
    expect(removed).toEqual(["/tmp/101.dem"]);
    expect(store.derived.get(101)).toEqual(PARSED);
  });

  it("deletes only AFTER the row is stored", async () => {
    // Order matters: deleting first would turn a failed write into a lost
    // replay, which is the exact failure this policy exists to prevent.
    // preserveDem: false so a delete actually happens for this ordering test.
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps, removed } = makeDeps(store);
    const originalPut = store.putDerived.bind(store);
    store.putDerived = (matchId, raw) => {
      expect(removed).toEqual([]);
      return originalPut(matchId, raw);
    };

    const summary = await acquireReplays(deps, {
      cohorts: [COHORT],
      preserveDem: false,
    });

    expect(summary).toMatchObject({ parsed: 1, deleted: 1 });
    expect(removed).toEqual(["/tmp/101.dem"]);
  });

  it("keeps the replay when the row write itself fails", async () => {
    // A parse can succeed and the database still refuse. Losing the replay
    // there would be the same mistake with a different cause.
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps, removed } = makeDeps(store);
    store.putDerived = () => Promise.reject(new Error("db is down"));

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(removed).toEqual([]);
    expect(summary).toMatchObject({ parsed: 0, retained: 1, failed: 1 });
  });

  it("records a 502 as expired and never downloads it again", async () => {
    const store = createMemoryReplayStore([candidate(101), candidate(102)]);
    const { deps } = makeDeps(store, {
      download: (_url, path) =>
        Promise.resolve<DownloadOutcome>(
          path.includes("101") ? "expired" : "ok",
        ),
    });

    const first = await acquireReplays(deps, { cohorts: [COHORT] });
    expect(first).toMatchObject({ expired: 1, parsed: 1 });
    expect(store.attempts.get(101)).toBe("expired");

    // The second run must not spend a single call on it — the plan drops
    // terminal outcomes before the loop ever sees them.
    const { deps: second } = makeDeps(store);
    const again = await acquireReplays(second, { cohorts: [COHORT] });

    expect(again).toMatchObject({ downloaded: 0, expired: 0 });
    expect(second.salts.fetchReplayFacts).not.toHaveBeenCalled();
  });

  it("never counts a download it did not delete", async () => {
    // `deleted` exists to be compared against `downloaded`. An expired match
    // downloads nothing, so it must not inflate either counter.
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps, removed } = makeDeps(store, {
      download: () => Promise.resolve<DownloadOutcome>("expired"),
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary).toMatchObject({ downloaded: 0, deleted: 0, expired: 1 });
    expect(removed).toEqual([]);
  });

  it("requests a parse when there is no salt, and leaves it for next run", async () => {
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps } = makeDeps(store, { facts: () => UNSALTED });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(deps.salts.requestMatchParse).toHaveBeenCalledWith(101);
    expect(summary).toMatchObject({ requested: 1, noSalt: 1, downloaded: 0 });
    expect(store.attempts.get(101)).toBe("no-salt");
    // no-salt is NOT terminal: the queue may simply not have reached it.
    expect(deps.downloader.download).not.toHaveBeenCalled();
  });

  it("treats a salt without a cluster as no salt at all", async () => {
    // Half an answer would assemble `replayundefined.valve.net` and 404.
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps } = makeDeps(store, { facts: () => ({ salt: 111 }) });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.noSalt).toBe(1);
    expect(deps.downloader.download).not.toHaveBeenCalled();
  });

  it("skips a match that is already parsed without spending a call", async () => {
    const store = createMemoryReplayStore([candidate(101)]);
    await store.putDerived(101, PARSED);
    const { deps } = makeDeps(store);

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(deps.budget.consume).not.toHaveBeenCalled();
    expect(deps.salts.fetchReplayFacts).not.toHaveBeenCalled();
    expect(summary.downloaded).toBe(0);
  });

  it("puts every vendor call through the budget", async () => {
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps } = makeDeps(store, { facts: () => UNSALTED });

    await acquireReplays(deps, { cohorts: [COHORT] });

    // Two OpenDota calls for an unsalted match: the read and the request.
    expect(deps.budget.consume).toHaveBeenCalledTimes(2);
    expect(deps.budget.consume).toHaveBeenCalledWith("opendota");
  });

  it("stops the whole run when the budget is exhausted, keeping what it parsed", async () => {
    const store = createMemoryReplayStore([
      candidate(101, 9),
      candidate(102, 8),
    ]);
    let calls = 0;
    const { deps } = makeDeps(store, {
      consume: () => {
        calls += 1;
        return calls > 1
          ? Promise.reject(new BudgetExhaustedError("opendota", 3000))
          : Promise.resolve();
      },
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.stoppedEarly).toBe("budget");
    expect(summary.parsed).toBe(1);
    expect(store.derived.has(101)).toBe(true);
  });

  it("does not blame the match for a budget refusal", async () => {
    // A budget stop is about the RUN. Recording it as an attempt would send a
    // healthy match to the back of the queue for a reason that was never its.
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps } = makeDeps(store, {
      consume: () => Promise.reject(new BudgetExhaustedError("opendota", 3000)),
    });

    await acquireReplays(deps, { cohorts: [COHORT] });

    expect(store.attempts.size).toBe(0);
  });

  it("walks the oldest match of each cohort first", async () => {
    const other = "account:7";
    const store = createMemoryReplayStore([
      candidate(101, 3),
      { matchId: 201, cohort: other, startEpochSeconds: NOW_S - 40 * DAY_S },
      { matchId: 202, cohort: other, startEpochSeconds: NOW_S - 50 * DAY_S },
    ]);
    const seen: number[] = [];
    const { deps } = makeDeps(store, {
      facts: (matchId) => {
        seen.push(matchId);
        return SALTED;
      },
    });

    await acquireReplays(deps, { cohorts: [other, COHORT] });

    expect(seen).toEqual([202, 201, 101]);
  });
});

describe("acquireReplays — vendor rate limiting", () => {
  it("stops cleanly on a 429 instead of losing the summary to a stack trace", async () => {
    // The run this loop exists for is hours long and unattended. A crash would
    // replace the only record of what was parsed and what was permanently lost
    // with a stack trace, and the operator would not know where to resume.
    const store = createMemoryReplayStore([
      candidate(101, 9),
      candidate(102, 8),
    ]);
    let seen = 0;
    const { deps } = makeDeps(store, {
      facts: () => {
        seen += 1;
        if (seen > 1) {
          throw new DotaClientError(
            "RATE_LIMITED",
            "OpenDota rate limit reached",
          );
        }
        return SALTED;
      },
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.stoppedEarly).toBe("rate-limit");
    expect(summary.parsed).toBe(1);
    // Not recorded against the match: the vendor said no, the match is fine.
    expect(store.attempts.has(102)).toBe(false);
  });
});

describe("acquireReplays — attempt bookkeeping", () => {
  it("clears the no-salt marker once the match actually parses", async () => {
    // The two-run shape makes `no-salt` the normal first outcome, so without
    // this the attempts table ends a healthy run full of rows claiming
    // failures that did not happen — measured at 85 of them on the first bulk
    // run before the fix.
    const store = createMemoryReplayStore([candidate(101)]);
    store.attempts.set(101, "no-salt");
    const { deps } = makeDeps(store);

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.parsed).toBe(1);
    expect(store.attempts.has(101)).toBe(false);
  });

  it("keeps the marker when the parse fails", async () => {
    const store = createMemoryReplayStore([candidate(101)]);
    const { deps } = makeDeps(store, {
      parse: () => Promise.reject(new Error("corrupt entity stream")),
    });

    await acquireReplays(deps, { cohorts: [COHORT] });

    expect(store.attempts.get(101)).toBe("failed");
  });
});

/**
 * A transport failure Node reports the way `fetch` really does: a bare
 * `TypeError` whose `cause` carries the actual code. Matching the shape
 * matters — the run must tell this apart from a `TypeError` in our own code.
 */
const connectTimeout = (): Error =>
  Object.assign(new TypeError("fetch failed"), {
    cause: { code: "UND_ERR_CONNECT_TIMEOUT" },
  });

describe("a transport failure is the match's problem, not the run's", () => {
  it("records the match, keeps going, and still returns a summary", async () => {
    const store = createMemoryReplayStore([
      candidate(1),
      candidate(2),
      candidate(3),
    ]);
    const { deps } = makeDeps(store, {
      download: (_url, path) =>
        path.includes("/2.dem")
          ? Promise.reject(connectTimeout())
          : Promise.resolve("ok"),
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    // The run did NOT end at match 2 — this is the whole point.
    expect(summary.parsed).toBe(2);
    expect(summary.failed).toBe(1);
    expect(summary.stoppedEarly).toBeUndefined();
    expect(await store.getDerived(3)).toBeDefined();
  });

  it("leaves the failed match retryable rather than expired", async () => {
    const store = createMemoryReplayStore([candidate(1)]);
    const { deps } = makeDeps(store, {
      download: () => Promise.reject(connectTimeout()),
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.failed).toBe(1);
    // `expired` is the one terminal verdict and a timeout is not it: the
    // replay may well still be on the CDN.
    expect(summary.expired).toBe(0);
    expect(await store.getDerived(1)).toBeUndefined();
  });

  it("still ends the run on an error that is not the network", async () => {
    const store = createMemoryReplayStore([candidate(1)]);
    const { deps } = makeDeps(store, {
      // No `cause.code` — this is our own bug and must stay loud.
      download: () => Promise.reject(new TypeError("bad argument")),
    });

    await expect(acquireReplays(deps, { cohorts: [COHORT] })).rejects.toThrow(
      "bad argument",
    );
  });
});

describe("a vendor error on the SALT lookup is the match's problem", () => {
  it("records an OpenDota outage against the match and keeps going", async () => {
    // Measured 2026-08-09: OpenDota answered HTTP 521 on the first salt call
    // of a 637-match run and killed it before one row landed. The download
    // path had been hardened twice by SPEC-0040; this call never was, because
    // a DotaClientError carries neither of our error types nor a transport
    // `cause.code`.
    const store = createMemoryReplayStore([candidate(1), candidate(2)]);
    let seen = 0;
    const { deps } = makeDeps(store, {
      facts: () => {
        seen += 1;
        if (seen === 1) {
          throw new DotaClientError(
            "VENDOR_ERROR",
            "OpenDota responded with HTTP 521",
          );
        }
        return SALTED;
      },
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.failed).toBe(1);
    expect(summary.parsed).toBe(1);
    expect(summary.stoppedEarly).toBeUndefined();
    // Retryable, not expired: the outage says nothing about the replay. Which
    // of the two got it is not asserted — the planner orders by age, and this
    // test is about the classification rather than the order.
    expect(store.attempts.size).toBe(1);
  });

  it("still STOPS on a rate limit, which is about the run and not a match", async () => {
    // The line the widening must not cross. If `isVendorErrorOnOneMatch` ever
    // grows to cover every DotaClientError, this run would keep going and
    // hammer an API that just asked us to stop — so the guard is pinned from
    // both sides.
    const store = createMemoryReplayStore([candidate(1), candidate(2)]);
    const { deps } = makeDeps(store, {
      facts: () => {
        throw new DotaClientError(
          "RATE_LIMITED",
          "OpenDota rate limit reached",
        );
      },
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.stoppedEarly).toBe("rate-limit");
    expect(summary.failed).toBe(0);
    expect(store.attempts.has(1)).toBe(false);
  });
});

describe("an unexpected CDN status is also the match's problem", () => {
  it("records a 403 as UNREACHABLE and keeps going", async () => {
    const store = createMemoryReplayStore([candidate(1), candidate(2)]);
    const { deps } = makeDeps(store, {
      download: (_url, path) =>
        path.includes("/1.dem")
          ? Promise.reject(new ReplayStatusError(403))
          : Promise.resolve("ok"),
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    // This used to count as `failed`, i.e. retry next week — and the retry
    // never worked. Measured 2026-08-11: a 403/418 comes from clusters served
    // by Tencent/Alibaba rather than Google-Edge-Cache, and every one of the
    // 45 matches then queued in `public:CRUSADER_ARCHON` was one. Retrying
    // spent a vendor call each, weekly, to hear the same refusal.
    expect(summary.unreachable).toBe(1);
    expect(summary.failed).toBe(0);
    expect(store.attempts.get(1)).toBe("unreachable");
    expect(summary.parsed).toBe(1);
    expect(summary.stoppedEarly).toBeUndefined();
    // Still not expired, and that distinction is now load-bearing in two
    // directions: 502 is the only status measured to mean the file is gone,
    // and `unreachable` claims nothing about the file at all.
    expect(summary.expired).toBe(0);
  });

  /**
   * SPEC-0052 §C. The cluster is written before the download, so it survives
   * BOTH terminal outcomes — and the one that matters most is success, because
   * `clearAttempt` deletes the attempts row and a reach rate's numerator is
   * exactly the successes. A cluster recorded on the attempts row would have
   * described every failure and no parse.
   */
  it("records the cluster of a parsed match, which outlives clearAttempt", async () => {
    const store = createMemoryReplayStore([candidate(1)]);
    const { deps } = makeDeps(store);

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.parsed).toBe(1);
    expect(store.attempts.get(1)).toBeUndefined();
    expect(store.clusters.get(1)).toBe(SALTED.cluster);
  });

  it("records the cluster of a refused match too — that is the rate's other half", async () => {
    const store = createMemoryReplayStore([candidate(1)]);
    const { deps } = makeDeps(store, {
      facts: () => ({ salt: 111, cluster: 413, hasGcData: true }),
      download: () => Promise.reject(new ReplayStatusError(403)),
    });

    await acquireReplays(deps, { cohorts: [COHORT] });

    expect(store.attempts.get(1)).toBe("unreachable");
    expect(store.clusters.get(1)).toBe(413);
  });

  /**
   * A match with no salt yet has no cluster BY DEFINITION — the cluster arrives
   * with the salt. It must stay unrecorded rather than be guessed, because the
   * reach report counts unkeyed matches in an explicit `unknown` bucket and a
   * fabricated cluster would move a real one's rate.
   */
  it("records nothing when there is no salt yet", async () => {
    const store = createMemoryReplayStore([candidate(1)]);
    const { deps } = makeDeps(store, {
      facts: () => ({ salt: undefined, cluster: undefined, hasGcData: false }),
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.noSalt).toBe(1);
    expect(store.clusters.has(1)).toBe(false);
  });

  it("keeps a 500 retryable — only a REFUSAL leaves the pool", async () => {
    // The narrow list is the point. A server error is the host failing to
    // serve a file it has; a 403/418 is the host declining to serve US. Only
    // the second repeats forever, so only the second may end the retry.
    const store = createMemoryReplayStore([candidate(1)]);
    const { deps } = makeDeps(store, {
      download: () => Promise.reject(new ReplayStatusError(500)),
    });

    const summary = await acquireReplays(deps, { cohorts: [COHORT] });

    expect(summary.failed).toBe(1);
    expect(summary.unreachable).toBe(0);
    expect(store.attempts.get(1)).toBe("failed");
  });
});
