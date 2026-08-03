import { describe, expect, it, vi } from "vitest";

import { BudgetExhaustedError } from "../budget/callBudget";
import type { IngestRun, IngestRunStore } from "../corpus/ingestRunStore";
import { MaxCallsReachedError } from "../corpus/meteredFetch";
import { createMemoryPlaybackStore } from "../corpus/playbackStore";
import type { CorpusContext } from "../corpus/run";
import {
  createMemoryEntitlementStore,
  type CaptureEntitlement,
  type CapturePlan,
} from "../entitlements/entitlementStore";
import {
  captureRunCohort,
  startCaptureDrain,
  type CaptureDrainSummary,
} from "./captureDrainService";

const NOW = Date.UTC(2026, 7, 3, 4, 0, 0);
const DAY = 24 * 60 * 60 * 1000;

/**
 * These cover the seam only the drain owns: WHICH accounts, in WHAT order, and
 * what a stop leaves behind. The vendor half is `playbackCapture.test.ts` and
 * the ingest half is `ingest.test.ts`; neither can see the ordering, which is
 * the part an operator would only ever notice as one customer silently never
 * getting captured.
 */

const run = (overrides: Partial<IngestRun> = {}): IngestRun => ({
  id: "run-1",
  cohort: "entitled",
  kind: "capture",
  summary: null,
  requested: null,
  status: "running",
  discovered: 0,
  alreadyCached: 0,
  fetched: 0,
  skipped: 0,
  callsSpent: 0,
  stoppedEarly: null,
  error: null,
  startedAt: new Date(NOW),
  heartbeatAt: new Date(NOW),
  finishedAt: null,
  ...overrides,
});

const fakeRuns = (): IngestRunStore => ({
  start: vi.fn().mockResolvedValue(run()),
  heartbeat: vi.fn().mockResolvedValue(undefined),
  finish: vi.fn().mockResolvedValue(undefined),
  get: vi.fn().mockResolvedValue(run()),
  recent: vi.fn().mockResolvedValue([]),
  sweepStale: vi.fn().mockResolvedValue(0),
});

function entitlement(
  steamAccountId: number,
  plan: CapturePlan,
  lastDrainedAt: Date | null = null,
): CaptureEntitlement {
  return {
    steamAccountId,
    plan,
    activeUntil: new Date(NOW + 30 * DAY),
    grantedAt: new Date(NOW - 30 * DAY),
    updatedAt: new Date(NOW - 30 * DAY),
    lastDrainedAt,
  };
}

/**
 * A context whose history fetch throws the given error on the FIRST account,
 * so the drain stops exactly where we want to observe it. `ingestFullHistory`
 * is the first vendor touch of every account's turn.
 */
function fakeContext(fail?: () => Error): CorpusContext {
  const fetchPlayerMatchHistoryRaw = vi.fn(() => {
    if (fail !== undefined) return Promise.reject(fail());
    return Promise.resolve([]);
  });
  return {
    deps: {
      dotaClient: {
        fetchPlayerMatchHistoryRaw,
      } as unknown as CorpusContext["deps"]["dotaClient"],
      openDota: {} as CorpusContext["deps"]["openDota"],
      cache: {
        hasMatches: vi.fn().mockResolvedValue(new Set()),
        putPlayerSummaries: vi.fn().mockResolvedValue(undefined),
        getPlayerSummaries: vi.fn().mockResolvedValue([]),
      } as unknown as CorpusContext["deps"]["cache"],
      corpus: {
        label: vi.fn().mockResolvedValue(undefined),
      } as unknown as CorpusContext["deps"]["corpus"],
      log: vi.fn(),
      warn: vi.fn(),
    },
    stratz: {} as CorpusContext["stratz"],
    db: {} as CorpusContext["db"],
    budget: {} as CorpusContext["budget"],
    metered: { fetch: globalThis.fetch, callsSpent: () => 3 },
    maxCalls: 1500,
    close: vi.fn().mockResolvedValue(undefined),
  };
}

const deps = (
  entitlements: CaptureEntitlement[],
  context: CorpusContext,
  runs = fakeRuns(),
) => ({
  runs,
  entitlements: createMemoryEntitlementStore(entitlements),
  playback: createMemoryPlaybackStore([]),
  createContext: () => Promise.resolve(context),
  log: vi.fn(),
  now: () => NOW,
});

const finishedSummary = (runs: IngestRunStore): CaptureDrainSummary =>
  (runs.finish as ReturnType<typeof vi.fn>).mock.calls[0]![1]
    .detail as CaptureDrainSummary;

describe("captureRunCohort", () => {
  it("labels the run so the console can tell the three triggers apart", () => {
    expect(captureRunCohort({ steamAccountId: 1_088_267_496 })).toBe(
      // Matches the deletion manifest's cohort string, so a per-account
      // capture run is erased with the account (SPEC-0010).
      "account:1088267496",
    );
    expect(captureRunCohort({ cohort: "high-mmr" })).toBe("high-mmr");
    expect(captureRunCohort({ all: true })).toBe("entitled");
  });
});

describe("startCaptureDrain", () => {
  it("takes the shared lock with kind=capture", async () => {
    const runs = fakeRuns();
    const { completed } = await startCaptureDrain(
      deps([], fakeContext(), runs),
      { all: true },
    );
    await completed;

    // Shared with the ingest lock on purpose: both spend the same free-tier
    // quota, so two locks would defeat the one that exists.
    expect(runs.start).toHaveBeenCalledWith("entitled", undefined, "capture");
  });

  it("returns as soon as the row exists, before any account is drained", async () => {
    let release: (() => void) | undefined;
    const runs = fakeRuns();
    const { run: started, completed } = await startCaptureDrain(
      {
        ...deps([entitlement(1, "pro")], fakeContext(), runs),
        createContext: () =>
          new Promise((resolve) => {
            release = () => {
              resolve(fakeContext());
            };
          }),
      },
      { all: true },
    );

    expect(started.id).toBe("run-1");
    expect(runs.finish).not.toHaveBeenCalled();
    release?.();
    await completed;
  });

  it("stops on a budget refusal and names who was not reached, in order", async () => {
    const runs = fakeRuns();
    const { completed } = await startCaptureDrain(
      deps(
        [
          entitlement(3, "comp"),
          entitlement(1, "pro", new Date(NOW - DAY)),
          entitlement(2, "team", null),
        ],
        fakeContext(() => new BudgetExhaustedError("stratz", 8000)),
        runs,
      ),
      { all: true },
    );
    await completed;

    const summary = finishedSummary(runs);
    expect(summary.stoppedEarly).toBe("budget");
    // Order: paying first, never-drained before drained, comp last. The stop
    // hit account 2, so 1 and 3 are the ones still owed a capture — and an
    // operator can read exactly that off the row.
    expect(summary.notReached).toEqual([1, 3]);
    expect(runs.finish).toHaveBeenCalledWith(
      "run-1",
      expect.objectContaining({ status: "stopped" }),
    );
  });

  it("stops the same way on the per-run call ceiling", async () => {
    const runs = fakeRuns();
    const { completed } = await startCaptureDrain(
      deps(
        [entitlement(1, "pro")],
        fakeContext(() => new MaxCallsReachedError(1500)),
        runs,
      ),
      { all: true },
    );
    await completed;

    expect(finishedSummary(runs).stoppedEarly).toBe("max-calls");
  });

  it("skips expired entitlements entirely", async () => {
    const runs = fakeRuns();
    const expired: CaptureEntitlement = {
      ...entitlement(1, "pro"),
      activeUntil: new Date(NOW - DAY),
    };
    const { completed } = await startCaptureDrain(
      deps(
        [expired],
        fakeContext(() => new BudgetExhaustedError("stratz", 1)),
        runs,
      ),
      { all: true },
    );
    await completed;

    // No ACCOUNT was drained, so the context's exploding history fetch was
    // never reached: an expired row is history, and history costs no vendor
    // calls. The etalon still runs — it is always last, and always there.
    expect(runs.finish).toHaveBeenCalledWith(
      "run-1",
      expect.objectContaining({ status: "done" }),
    );
    expect(finishedSummary(runs).cohorts.map((r) => r.cohort)).toEqual([
      "high-mmr",
    ]);
  });

  it("puts the etalon last, after every entitled account", async () => {
    const runs = fakeRuns();
    const { completed } = await startCaptureDrain(
      deps(
        [entitlement(1, "pro"), entitlement(2, "comp")],
        fakeContext(),
        runs,
      ),
      { all: true },
    );
    await completed;

    // Founder decision D-3: our own reference corpus may never take a call
    // away from someone paying for theirs.
    expect(finishedSummary(runs).cohorts.map((r) => r.cohort)).toEqual([
      "account:1",
      "account:2",
      "high-mmr",
    ]);
  });

  it("records a failure on the row rather than throwing into the void", async () => {
    const runs = fakeRuns();
    const { completed } = await startCaptureDrain(
      {
        ...deps([], fakeContext(), runs),
        createContext: () => Promise.reject(new Error("STRATZ token missing")),
      },
      { all: true },
    );
    await completed;

    // The background task has no caller left to throw at, so the row is the
    // only place an operator will ever see what went wrong.
    expect(runs.finish).toHaveBeenCalledWith("run-1", {
      status: "failed",
      callsSpent: undefined,
      error: "STRATZ token missing",
    });
  });

  it("closes the context even when the drain fails", async () => {
    const context = fakeContext(() => new Error("boom"));
    const { completed } = await startCaptureDrain(
      deps([entitlement(1, "pro")], context),
      { all: true },
    );
    await completed;

    // A leaked pool per drain would outlast the process.
    expect(context.close).toHaveBeenCalled();
  });
});
