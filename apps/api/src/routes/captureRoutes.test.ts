import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import {
  createMemoryCallBudget,
  type VendorCallBudget,
} from "../budget/callBudget";
import type { CorpusStore } from "../corpus/corpusStore";
import {
  RunInProgressError,
  type IngestRun,
  type IngestRunStore,
} from "../corpus/ingestRunStore";
import { createMemoryPlaybackStore } from "../corpus/playbackStore";
import { BUDGET_SAFETY_FLOOR } from "../corpus/run";
import { createMemoryEntitlementStore } from "../entitlements/entitlementStore";
import { createMemoryEventStore } from "../events/eventStore";
import type { CorpusContextFactory } from "../services/ingestRunService";

const OPERATOR = "op-test-1";
const auth = (value: string) => ({ authorization: `Bearer ${value}` });

const run: IngestRun = {
  id: "22222222-3333-4444-5555-666666666666",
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
  startedAt: new Date("2026-08-03T04:00:00Z"),
  heartbeatAt: new Date("2026-08-03T04:00:00Z"),
  finishedAt: null,
};

function fakeRuns(overrides: Partial<IngestRunStore> = {}): IngestRunStore {
  return {
    start: vi.fn().mockResolvedValue(run),
    heartbeat: vi.fn().mockResolvedValue(undefined),
    finish: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(run),
    recent: vi.fn().mockResolvedValue([run]),
    sweepStale: vi.fn().mockResolvedValue(0),
    ...overrides,
  };
}

const fakeCorpus = (): CorpusStore => ({
  label: vi.fn().mockResolvedValue(undefined),
  stats: vi.fn().mockResolvedValue([]),
});

/** As in the ingest tests: a route test physically cannot reach a vendor. */
const neverStarts: CorpusContextFactory = () =>
  Promise.reject(new Error("no vendor access in tests"));

function app(
  options: { runs?: IngestRunStore; budget?: VendorCallBudget } = {},
) {
  return buildApp({
    entitlements: createMemoryEntitlementStore(),
    playback: createMemoryPlaybackStore([]),
    admin: {
      runs: options.runs ?? fakeRuns(),
      corpus: fakeCorpus(),
      budget:
        options.budget ??
        createMemoryCallBudget({ stratz: 8000, opendota: 3000 }),
      createContext: neverStarts,
      captureCallCap: 1500,
    },
    operatorToken: OPERATOR,
    events: createMemoryEventStore(),
  });
}

describe("POST /api/admin/capture", () => {
  it("refuses without operator credentials", async () => {
    const response = await app().inject({
      method: "POST",
      url: "/api/admin/capture",
      payload: { all: true },
    });
    expect(response.statusCode).toBe(401);
  });

  it("answers 202 with a run id rather than waiting for a two-hour drain", async () => {
    const runs = fakeRuns();
    const response = await app({ runs }).inject({
      method: "POST",
      url: "/api/admin/capture",
      headers: auth(OPERATOR),
      payload: { all: true },
    });

    expect(response.statusCode).toBe(202);
    expect(response.json()).toMatchObject({ runId: run.id });
    expect(runs.start).toHaveBeenCalledWith("entitled", undefined, "capture");
  });

  it("labels a single-account drain by its cohort string", async () => {
    const runs = fakeRuns();
    await app({ runs }).inject({
      method: "POST",
      url: "/api/admin/capture",
      headers: auth(OPERATOR),
      payload: { steamAccountId: 1_088_267_496 },
    });

    // Same string the deletion manifest matches on, so a per-account capture
    // run is erased with the account.
    expect(runs.start).toHaveBeenCalledWith(
      "account:1088267496",
      undefined,
      "capture",
    );
  });

  it("answers 409 when an ingest already holds the shared lock", async () => {
    const runs = fakeRuns({
      start: vi.fn().mockRejectedValue(new RunInProgressError("ingest-id")),
    });
    const response = await app({ runs }).inject({
      method: "POST",
      url: "/api/admin/capture",
      headers: auth(OPERATOR),
      payload: { all: true },
    });

    // One lock across both kinds: a drain and an ingest contend for the same
    // free-tier quota, so they may never run together.
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      error: { code: "RUN_IN_PROGRESS", details: { activeRunId: "ingest-id" } },
    });
  });

  it("refuses 429 at the interactive floor, before a run row exists", async () => {
    const budget = createMemoryCallBudget({ stratz: 8000, opendota: 3000 });
    for (let call = 0; call < 8000 - BUDGET_SAFETY_FLOOR; call += 1) {
      await budget.consume("stratz");
    }
    const runs = fakeRuns();

    const response = await app({ runs, budget }).inject({
      method: "POST",
      url: "/api/admin/capture",
      headers: auth(OPERATOR),
      payload: { all: true },
    });

    // Checked in the request, not in the detached drain: by the time the
    // background task discovered it, the caller would already have a 202 and
    // the refusal would surface half an hour later as a failed run.
    expect(response.statusCode).toBe(429);
    expect(response.json().error.code).toBe("QUOTA_BUDGET");
    expect(runs.start).not.toHaveBeenCalled();
  });

  it("rejects a body the drain could not act on", async () => {
    const server = app();
    for (const payload of [
      {},
      { all: false },
      { cohort: "public" },
      { steamAccountId: -1 },
    ]) {
      const response = await server.inject({
        method: "POST",
        url: "/api/admin/capture",
        headers: auth(OPERATOR),
        payload,
      });
      expect(response.statusCode).toBe(400);
    }
  });
});

describe("GET /api/admin/stats", () => {
  it("reports per-vendor caps beside usage, so the burn-down has a denominator", async () => {
    const response = await app().inject({
      method: "GET",
      url: "/api/admin/stats",
      headers: auth(OPERATOR),
    });

    expect(response.json().caps).toEqual({ stratz: 8000, opendota: 3000 });
  });
});
