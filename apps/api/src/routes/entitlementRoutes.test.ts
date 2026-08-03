import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemoryCallBudget } from "../budget/callBudget";
import type { CorpusStore } from "../corpus/corpusStore";
import type { IngestRunStore } from "../corpus/ingestRunStore";
import { createMemoryPlaybackStore } from "../corpus/playbackStore";
import { createMemoryEventStore } from "../events/eventStore";
import {
  createMemoryEntitlementStore,
  type EntitlementStore,
} from "../entitlements/entitlementStore";
import { maxEntitled } from "../entitlements/capacity";
import type { CorpusContextFactory } from "../services/ingestRunService";

const OPERATOR = "op-test-1";
const auth = (value: string) => ({ authorization: `Bearer ${value}` });

/**
 * A daily cap chosen so the capacity formula yields exactly ONE seat —
 * floor(7×30 / (74×2)) = 1. Filling a 70-seat table in a test would say
 * nothing that one seat does not.
 */
const ONE_SEAT_CAP = 30;

/**
 * The structural claim of SPEC-0036 §a, made testable: a factory that EXPLODES
 * if anyone ever invokes it. Every entitlement request below succeeds with
 * this wired in, which is the proof that editing rights cannot spend vendor
 * calls — not a convention, a wiring property.
 */
const explodes: CorpusContextFactory = () => {
  throw new Error("entitlement editing must never build a vendor context");
};

const fakeRuns = (): IngestRunStore => ({
  start: vi.fn(),
  heartbeat: vi.fn().mockResolvedValue(undefined),
  finish: vi.fn().mockResolvedValue(undefined),
  get: vi.fn().mockResolvedValue(undefined),
  recent: vi.fn().mockResolvedValue([]),
  sweepStale: vi.fn().mockResolvedValue(0),
});

const fakeCorpus = (): CorpusStore => ({
  label: vi.fn().mockResolvedValue(undefined),
  stats: vi.fn().mockResolvedValue([]),
});

function app(
  options: {
    entitlements?: EntitlementStore;
    playback?: ReturnType<typeof createMemoryPlaybackStore>;
    captureCallCap?: number;
  } = {},
) {
  return buildApp({
    entitlements: options.entitlements ?? createMemoryEntitlementStore(),
    playback: options.playback ?? createMemoryPlaybackStore([]),
    admin: {
      runs: fakeRuns(),
      corpus: fakeCorpus(),
      budget: createMemoryCallBudget({ stratz: 8000, opendota: 3000 }),
      createContext: explodes,
      captureCallCap: options.captureCallCap ?? 1500,
    },
    operatorToken: OPERATOR,
    events: createMemoryEventStore(),
  });
}

const grant = (activeUntil = "2027-01-01T00:00:00.000Z") => ({
  plan: "pro" as const,
  activeUntil,
});

describe("entitlement routes — the gate", () => {
  it("refuses every route without credentials", async () => {
    const server = app();
    for (const [method, url] of [
      ["GET", "/api/admin/entitlements"],
      ["PUT", "/api/admin/entitlements/42"],
      ["DELETE", "/api/admin/entitlements/42"],
    ] as const) {
      const response = await server.inject({ method, url, payload: grant() });
      expect(response.statusCode).toBe(401);
    }
  });
});

describe("entitlement routes — rights, never calls", () => {
  it("edits rights with a context factory that throws on sight", async () => {
    const entitlements = createMemoryEntitlementStore();
    const server = app({ entitlements });

    const put = await server.inject({
      method: "PUT",
      url: "/api/admin/entitlements/1088267496",
      headers: auth(OPERATOR),
      payload: grant(),
    });
    const list = await server.inject({
      method: "GET",
      url: "/api/admin/entitlements",
      headers: auth(OPERATOR),
    });
    const revoke = await server.inject({
      method: "DELETE",
      url: "/api/admin/entitlements/1088267496",
      headers: auth(OPERATOR),
    });

    expect([put.statusCode, list.statusCode, revoke.statusCode]).toEqual([
      200, 200, 200,
    ]);
    expect(await entitlements.get(1_088_267_496)).toBeUndefined();
  });

  it("404s a revoke of an entitlement that is not there", async () => {
    const response = await app().inject({
      method: "DELETE",
      url: "/api/admin/entitlements/42",
      headers: auth(OPERATOR),
    });
    expect(response.statusCode).toBe(404);
  });

  it("rejects a plan outside the closed set", async () => {
    // `free` is the one that matters: the founder deferred Free-tier capture,
    // and a row saying `free` would promise capture nobody decided to give.
    for (const plan of ["free", "enterprise", ""]) {
      const response = await app().inject({
        method: "PUT",
        url: "/api/admin/entitlements/42",
        headers: auth(OPERATOR),
        payload: { plan, activeUntil: "2027-01-01T00:00:00.000Z" },
      });
      expect(response.statusCode).toBe(400);
    }
  });

  it("rejects an activeUntil that is not a date", async () => {
    const response = await app().inject({
      method: "PUT",
      url: "/api/admin/entitlements/42",
      headers: auth(OPERATOR),
      payload: { plan: "pro", activeUntil: "whenever" },
    });
    expect(response.statusCode).toBe(400);
  });
});

describe("entitlement routes — capacity", () => {
  it("refuses a NEW account past capacity, and writes nothing", async () => {
    const entitlements = createMemoryEntitlementStore();
    const server = app({ entitlements, captureCallCap: ONE_SEAT_CAP });
    await server.inject({
      method: "PUT",
      url: "/api/admin/entitlements/1",
      headers: auth(OPERATOR),
      payload: grant(),
    });

    const response = await server.inject({
      method: "PUT",
      url: "/api/admin/entitlements/2",
      headers: auth(OPERATOR),
      payload: grant(),
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: {
        code: "CAPACITY_EXCEEDED",
        details: { granted: 1, max: maxEntitled(ONE_SEAT_CAP) },
      },
    });
    // Overselling is refused at the moment of overselling — no half-written
    // promise left behind for a drain to discover it cannot keep.
    expect(await entitlements.get(2)).toBeUndefined();
  });

  it("lets a renewal through a full table", async () => {
    const server = app({ captureCallCap: ONE_SEAT_CAP });
    await server.inject({
      method: "PUT",
      url: "/api/admin/entitlements/1",
      headers: auth(OPERATOR),
      payload: grant(),
    });

    const renewal = await server.inject({
      method: "PUT",
      url: "/api/admin/entitlements/1",
      headers: auth(OPERATOR),
      payload: grant("2028-01-01T00:00:00.000Z"),
    });

    expect(renewal.statusCode).toBe(200);
    expect(renewal.json().entitlement.plan).toBe("pro");
  });

  it("does not count an expired row against capacity", async () => {
    const server = app({ captureCallCap: ONE_SEAT_CAP });
    await server.inject({
      method: "PUT",
      url: "/api/admin/entitlements/1",
      headers: auth(OPERATOR),
      payload: grant("2020-01-01T00:00:00.000Z"),
    });

    const response = await server.inject({
      method: "PUT",
      url: "/api/admin/entitlements/2",
      headers: auth(OPERATOR),
      payload: grant(),
    });

    // The formula prices ongoing capture load, and an expired row generates
    // none — it stays only as history.
    expect(response.statusCode).toBe(200);
  });
});

describe("entitlement routes — the listing", () => {
  it("reports no-data rather than 100% for an account with nothing in window", async () => {
    const server = app({
      entitlements: createMemoryEntitlementStore(),
      playback: createMemoryPlaybackStore([]),
    });
    await server.inject({
      method: "PUT",
      url: "/api/admin/entitlements/42",
      headers: auth(OPERATOR),
      payload: grant(),
    });

    const response = await server.inject({
      method: "GET",
      url: "/api/admin/entitlements",
      headers: auth(OPERATOR),
    });

    const body = response.json();
    expect(body.entitlements[0].coverage).toEqual({ status: "no-data" });
    expect(body.capacity).toMatchObject({ granted: 1, max: 70 });
  });

  it("counts an uncaptured in-window match against coverage", async () => {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const playback = createMemoryPlaybackStore([
      { matchId: 1, cohort: "account:42", startEpochSeconds: nowSeconds - 100 },
      { matchId: 2, cohort: "account:42", startEpochSeconds: nowSeconds - 200 },
    ]);
    await playback.putPlayback(1, { players: [] });
    const server = app({ playback });
    await server.inject({
      method: "PUT",
      url: "/api/admin/entitlements/42",
      headers: auth(OPERATOR),
      payload: grant(),
    });

    const response = await server.inject({
      method: "GET",
      url: "/api/admin/entitlements",
      headers: auth(OPERATOR),
    });

    expect(response.json().entitlements[0].coverage).toEqual({
      inWindow: 2,
      captured: 1,
      pct: 50,
    });
  });
});
