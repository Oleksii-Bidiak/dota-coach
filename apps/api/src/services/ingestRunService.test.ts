import { describe, expect, it, vi } from "vitest";

import type { CorpusContext } from "../corpus/run";
import type { IngestRun, IngestRunStore } from "../corpus/ingestRunStore";
import {
  cohortLabel,
  startIngestRun,
  type CorpusContextFactory,
} from "./ingestRunService";

const run: IngestRun = {
  id: "run-1",
  cohort: "public",
  kind: "ingest",
  summary: null,
  requested: 300,
  status: "running",
  discovered: 0,
  alreadyCached: 0,
  fetched: 0,
  skipped: 0,
  callsSpent: 0,
  stoppedEarly: null,
  error: null,
  startedAt: new Date("2026-07-28T12:00:00Z"),
  heartbeatAt: new Date("2026-07-28T12:00:00Z"),
  finishedAt: null,
};

const fakeRuns = (): IngestRunStore => ({
  start: vi.fn().mockResolvedValue(run),
  heartbeat: vi.fn().mockResolvedValue(undefined),
  finish: vi.fn().mockResolvedValue(undefined),
  get: vi.fn().mockResolvedValue(run),
  recent: vi.fn().mockResolvedValue([]),
  sweepStale: vi.fn().mockResolvedValue(0),
});

/**
 * A context whose ingest never touches a vendor: `publicIngest` asks OpenDota
 * for ids first, so a client that throws ends the run immediately and lets us
 * assert the outcome recording without the network.
 */
function fakeContext(overrides: Partial<CorpusContext> = {}): CorpusContext {
  const close = vi.fn().mockResolvedValue(undefined);
  return {
    deps: {
      dotaClient: {} as CorpusContext["deps"]["dotaClient"],
      openDota: {
        fetchPublicMatchIds: vi.fn().mockRejectedValue(new Error("no network")),
        fetchProMatchIds: vi.fn().mockRejectedValue(new Error("no network")),
      } as unknown as CorpusContext["deps"]["openDota"],
      cache: {} as CorpusContext["deps"]["cache"],
      corpus: {} as CorpusContext["deps"]["corpus"],
      log: vi.fn(),
      warn: vi.fn(),
    },
    stratz: {} as CorpusContext["stratz"],
    db: {} as CorpusContext["db"],
    budget: {} as CorpusContext["budget"],
    metered: { fetch: globalThis.fetch, callsSpent: () => 7 },
    maxCalls: 1500,
    close,
    ...overrides,
  };
}

describe("cohortLabel", () => {
  it("names an account run the way the deletion manifest matches it", () => {
    // SPEC-0010 erases ingest_runs by exactly this string.
    expect(
      cohortLabel({ cohort: "account", steamAccountId: 1_088_267_496 }),
    ).toBe("account:1088267496");
    expect(cohortLabel({ cohort: "public", count: 10 })).toBe("public");
    expect(cohortLabel({ cohort: "high-mmr", count: 10 })).toBe("high-mmr");
  });
});

describe("startIngestRun", () => {
  it("returns as soon as the row exists, before the run has done anything", async () => {
    const runs = fakeRuns();
    let releaseContext: (() => void) | undefined;
    const createContext: CorpusContextFactory = () =>
      new Promise((resolve) => {
        releaseContext = () => {
          resolve(fakeContext());
        };
      });

    const { run: started, completed } = await startIngestRun(
      { runs, createContext, log: vi.fn() },
      { cohort: "public", count: 300 },
    );

    // The context is still being built; the caller already has its id.
    expect(started.id).toBe("run-1");
    expect(runs.finish).not.toHaveBeenCalled();
    releaseContext?.();
    await completed;
  });

  it("records a failure on the row rather than throwing into the void", async () => {
    // The background task has no caller left to throw at, so the row is the
    // only place an operator will ever see what went wrong.
    const runs = fakeRuns();
    const createContext: CorpusContextFactory = () =>
      Promise.reject(new Error("STRATZ_API_TOKEN is not set"));

    const { completed } = await startIngestRun(
      { runs, createContext, log: vi.fn() },
      { cohort: "public", count: 300 },
    );
    await completed;

    expect(runs.finish).toHaveBeenCalledWith("run-1", {
      status: "failed",
      callsSpent: undefined,
      error: "STRATZ_API_TOKEN is not set",
    });
  });

  it("closes the context even when the run fails", async () => {
    const runs = fakeRuns();
    const context = fakeContext();
    const { completed } = await startIngestRun(
      { runs, createContext: () => Promise.resolve(context), log: vi.fn() },
      { cohort: "public", count: 300 },
    );
    await completed;

    // A leaked database pool per failed run would outlast the process.
    expect(context.close).toHaveBeenCalled();
  });

  it("passes maxCalls through to the context, which is what caps it", async () => {
    const runs = fakeRuns();
    const createContext = vi.fn().mockResolvedValue(fakeContext());
    const { completed } = await startIngestRun(
      { runs, createContext, log: vi.fn() },
      { cohort: "public", count: 300, maxCalls: 999_999 },
    );
    await completed;

    // The console cannot outspend the CLI: createCorpusContext trims this to
    // DEFAULT_RUN_CALL_CAP and to the interactive floor. The service just
    // forwards it — the ceiling is not its decision to make.
    expect(createContext).toHaveBeenCalledWith(
      expect.objectContaining({ maxCalls: 999_999 }),
    );
  });
});
