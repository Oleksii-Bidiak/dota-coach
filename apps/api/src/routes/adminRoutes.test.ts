import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemoryCallBudget } from "../budget/callBudget";
import type { CorpusStore } from "../corpus/corpusStore";
import {
  RunInProgressError,
  type IngestRun,
  type IngestRunStore,
} from "../corpus/ingestRunStore";
import { createMemoryEventStore } from "../events/eventStore";
import type { CorpusContextFactory } from "../services/ingestRunService";

/** Short on purpose: a long fixture here trips the repo's secret guard. */
const OPERATOR = "op-test-1";

const run = (overrides: Partial<IngestRun> = {}): IngestRun => ({
  id: "11111111-2222-3333-4444-555555555555",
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
  ...overrides,
});

function fakeRuns(overrides: Partial<IngestRunStore> = {}): IngestRunStore {
  return {
    start: vi.fn().mockResolvedValue(run()),
    heartbeat: vi.fn().mockResolvedValue(undefined),
    finish: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(run()),
    recent: vi.fn().mockResolvedValue([run()]),
    sweepStale: vi.fn().mockResolvedValue(0),
    ...overrides,
  };
}

const fakeCorpus = (): CorpusStore => ({
  label: vi.fn().mockResolvedValue(undefined),
  stats: vi
    .fn()
    .mockResolvedValue([
      { cohort: "public", matches: 5, lastAddedAt: 1_751_500_000_000 },
    ]),
});

/**
 * The context factory is injected, so these tests physically cannot reach a
 * vendor. Before that change the route built a REAL STRATZ client inside a
 * fire-and-forget task — a route test could have spent live quota, and only
 * vitest exiting first stopped it.
 */
const neverStarts: CorpusContextFactory = () =>
  Promise.reject(new Error("no vendor access in tests"));

function app(options: { runs?: IngestRunStore } = {}) {
  return buildApp({
    admin: {
      runs: options.runs ?? fakeRuns(),
      corpus: fakeCorpus(),
      budget: createMemoryCallBudget({ stratz: 100, opendota: 100 }),
      createContext: neverStarts,
      captureCallCap: 1500,
    },
    operatorToken: OPERATOR,
    events: createMemoryEventStore(),
  });
}

const auth = (value: string) => ({ authorization: `Bearer ${value}` });

describe("admin routes — the gate", () => {
  it("refuses every route without credentials", async () => {
    const server = app();
    for (const [method, url] of [
      ["GET", "/api/admin/stats"],
      ["GET", "/api/admin/ingest"],
      ["GET", "/api/admin/ingest/abc"],
      ["POST", "/api/admin/ingest"],
    ] as const) {
      const response = await server.inject({ method, url });
      expect(response.statusCode).toBe(401);
    }
  });

  it("answers a wrong value exactly like a missing one", async () => {
    // Telling them apart is a free oracle for whoever is guessing.
    const server = app();
    const missing = await server.inject({
      method: "GET",
      url: "/api/admin/stats",
    });
    const wrong = await server.inject({
      method: "GET",
      url: "/api/admin/stats",
      headers: auth("not-it"),
    });
    expect(wrong.statusCode).toBe(missing.statusCode);
    expect(wrong.body).toBe(missing.body);
  });

  it("rejects a same-length guess too", async () => {
    const response = await app().inject({
      method: "GET",
      url: "/api/admin/stats",
      headers: auth("x".repeat(OPERATOR.length)),
    });
    expect(response.statusCode).toBe(401);
  });

  it("registers nothing at all when no operator credentials are configured", async () => {
    // A deployment that forgot the secret gets no admin surface, not an open
    // one — so the route is absent (404), not merely guarded (401).
    const server = buildApp({ events: createMemoryEventStore() });
    const response = await server.inject({
      method: "GET",
      url: "/api/admin/stats",
      headers: auth(OPERATOR),
    });
    expect(response.statusCode).toBe(404);
  });
});

describe("admin routes — starting a run", () => {
  it("answers 202 with a run id instead of waiting for the run", async () => {
    const runs = fakeRuns();
    const response = await app({ runs }).inject({
      method: "POST",
      url: "/api/admin/ingest",
      headers: auth(OPERATOR),
      payload: { cohort: "public", count: 300 },
    });

    expect(response.statusCode).toBe(202);
    expect(response.json()).toMatchObject({ runId: run().id });
    expect(runs.start).toHaveBeenCalledWith("public", 300);
  });

  it("labels an account run by its cohort string", async () => {
    const runs = fakeRuns();
    await app({ runs }).inject({
      method: "POST",
      url: "/api/admin/ingest",
      headers: auth(OPERATOR),
      payload: { cohort: "account", steamAccountId: 1_088_267_496 },
    });

    // Account mode takes the whole history, so there is no requested count —
    // and the cohort string is what the deletion manifest matches on.
    expect(runs.start).toHaveBeenCalledWith("account:1088267496", undefined);
  });

  it("answers 409 and names the active run when one is already going", async () => {
    const runs = fakeRuns({
      start: vi.fn().mockRejectedValue(new RunInProgressError("active-id")),
    });
    const response = await app({ runs }).inject({
      method: "POST",
      url: "/api/admin/ingest",
      headers: auth(OPERATOR),
      payload: { cohort: "public", count: 300 },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      error: { code: "RUN_IN_PROGRESS", details: { activeRunId: "active-id" } },
    });
  });

  it("rejects a body the ingest could not act on", async () => {
    const server = app();
    for (const payload of [
      { cohort: "public" }, // count missing
      { cohort: "nonsense", count: 10 },
      { cohort: "account", steamAccountId: -1 },
      { cohort: "public", count: 0 },
    ]) {
      const response = await server.inject({
        method: "POST",
        url: "/api/admin/ingest",
        headers: auth(OPERATOR),
        payload,
      });
      expect(response.statusCode).toBe(400);
    }
  });
});

describe("admin routes — reading", () => {
  it("returns a run by id", async () => {
    const response = await app().inject({
      method: "GET",
      url: `/api/admin/ingest/${run().id}`,
      headers: auth(OPERATOR),
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().run).toMatchObject({ cohort: "public" });
  });

  it("404s an unknown run rather than inventing an empty one", async () => {
    const runs = fakeRuns({ get: vi.fn().mockResolvedValue(undefined) });
    const response = await app({ runs }).inject({
      method: "GET",
      url: "/api/admin/ingest/does-not-exist",
      headers: auth(OPERATOR),
    });
    expect(response.statusCode).toBe(404);
  });

  it("returns corpus, usage and funnel together, with no vendor client in sight", async () => {
    // Safe to poll precisely because it cannot spend quota: this app is built
    // with no `deps`, so there is no vendor client at all.
    const response = await app().inject({
      method: "GET",
      url: "/api/admin/stats",
      headers: auth(OPERATOR),
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.corpus).toEqual([
      { cohort: "public", matches: 5, lastAddedAt: 1_751_500_000_000 },
    ]);
    expect(body.usage).toEqual([]);
    expect(body.beta).toHaveProperty("totals");
  });
});
