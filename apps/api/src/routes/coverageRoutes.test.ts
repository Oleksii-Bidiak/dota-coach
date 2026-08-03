import { afterAll, describe, expect, it } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryPlaybackStore } from "../corpus/playbackStore";
import { createDb } from "../db";
import { sessions } from "../db/schema";
import { eq } from "drizzle-orm";
import { loadEnvFiles } from "../env";
import {
  createMemoryEntitlementStore,
  type CaptureEntitlement,
} from "../entitlements/entitlementStore";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * The subscriber-facing half of SPEC-0036: "how much of my recent play do you
 * actually have the deep data for". It shares a registration with the erasure
 * routes, which need a database — hence the skip; the answer itself comes from
 * in-memory stores, because what is being tested is the SHAPE of the honest
 * answer, not SQL.
 */
describe.skipIf(databaseUrl === undefined)("GET /api/account/coverage", () => {
  const db = createDb(databaseUrl!);
  const ACCOUNT = 990_100_004;
  const store = createMemorySessionStore();
  const nowSeconds = Math.floor(Date.now() / 1000);

  const entitlement = (
    overrides: Partial<CaptureEntitlement> = {},
  ): CaptureEntitlement => ({
    steamAccountId: ACCOUNT,
    plan: "pro",
    activeUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    grantedAt: new Date(),
    updatedAt: new Date(),
    lastDrainedAt: null,
    ...overrides,
  });

  const app = (options: {
    entitlements?: CaptureEntitlement[];
    matches?: { matchId: number; ageSeconds: number; captured?: boolean }[];
  }) => {
    const playback = createMemoryPlaybackStore(
      (options.matches ?? []).map((row) => ({
        matchId: row.matchId,
        cohort: `account:${ACCOUNT}`,
        startEpochSeconds: nowSeconds - row.ageSeconds,
      })),
    );
    for (const row of options.matches ?? []) {
      if (row.captured === true) void playback.putPlayback(row.matchId, {});
    }
    return buildApp({
      sessions: store,
      db,
      playback,
      entitlements: createMemoryEntitlementStore(options.entitlements ?? []),
    });
  };

  afterAll(async () => {
    await db.delete(sessions).where(eq(sessions.steamAccountId, ACCOUNT));
    await db.$client.end();
  });

  const asSession = async (): Promise<Record<string, string>> => {
    const session = await store.create(ACCOUNT);
    return { authorization: `Bearer ${session.token}` };
  };

  it("refuses without a session", async () => {
    const response = await app({}).inject({
      method: "GET",
      url: "/api/account/coverage",
    });
    expect(response.statusCode).toBe(401);
  });

  it("answers an UNVERIFIED session — reading your own coverage is not destructive", async () => {
    // Deliberately one gate lower than erasure and export (SPEC-0012 ladder):
    // this discloses nothing beyond the owner and destroys nothing, so asking
    // for a fresh Steam round-trip would be ceremony.
    const response = await app({}).inject({
      method: "GET",
      url: "/api/account/coverage",
      headers: await asSession(),
    });
    expect(response.statusCode).toBe(200);
  });

  it("says no-data rather than 100% when nothing is in the window", async () => {
    // 0 of 0 is the one wrong answer that would look like the right one.
    const response = await app({ entitlements: [entitlement()] }).inject({
      method: "GET",
      url: "/api/account/coverage",
      headers: await asSession(),
    });

    expect(response.json()).toMatchObject({
      status: "no-data",
      entitled: true,
      plan: "pro",
    });
    expect(response.json().pct).toBeUndefined();
  });

  it("counts an uncaptured in-window match against the percentage", async () => {
    const response = await app({
      entitlements: [entitlement()],
      matches: [
        { matchId: 1, ageSeconds: 100, captured: true },
        { matchId: 2, ageSeconds: 200 },
        { matchId: 3, ageSeconds: 300 },
        { matchId: 4, ageSeconds: 400 },
      ],
    }).inject({
      method: "GET",
      url: "/api/account/coverage",
      headers: await asSession(),
    });

    expect(response.json()).toMatchObject({
      windowDays: 60,
      inWindow: 4,
      captured: 1,
      pct: 25,
    });
  });

  it("ignores matches past the vendor window entirely", async () => {
    const response = await app({
      entitlements: [entitlement()],
      matches: [
        { matchId: 1, ageSeconds: 100, captured: true },
        { matchId: 2, ageSeconds: 90 * 24 * 60 * 60 },
      ],
    }).inject({
      method: "GET",
      url: "/api/account/coverage",
      headers: await asSession(),
    });

    // An out-of-window match is not a failure to capture — it was never
    // capturable. Counting it would make every honest account look neglected.
    expect(response.json()).toMatchObject({ inWindow: 1, pct: 100 });
  });

  it("reports an expired subscription as not entitled, but still names it", async () => {
    const response = await app({
      entitlements: [entitlement({ activeUntil: new Date(Date.now() - 1000) })],
    }).inject({
      method: "GET",
      url: "/api/account/coverage",
      headers: await asSession(),
    });

    // "Your Pro ran out on the 3rd" is the useful answer; silence would read
    // as "you never had one".
    expect(response.json()).toMatchObject({ entitled: false, plan: "pro" });
  });

  it("reports someone with no row as simply not entitled", async () => {
    const response = await app({}).inject({
      method: "GET",
      url: "/api/account/coverage",
      headers: await asSession(),
    });

    const body = response.json();
    expect(body.entitled).toBe(false);
    expect(body.plan).toBeUndefined();
  });
});
