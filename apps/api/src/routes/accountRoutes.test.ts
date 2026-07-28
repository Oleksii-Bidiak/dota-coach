import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createDb } from "../db";
import { events, reports, sessions } from "../db/schema";
import { eq } from "drizzle-orm";
import { loadEnvFiles } from "../env";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * The self-service erasure endpoint (SPEC-0010 + SPEC-0012). It needs a real
 * database because the thing being tested is that a REQUEST really deletes
 * rows — a mocked service would only prove the wiring.
 */
describe.skipIf(databaseUrl === undefined)("DELETE /api/account", () => {
  const db = createDb(databaseUrl!);
  const ACCOUNT = 990_100_001;
  const OTHER = 990_100_002;

  const store = createMemorySessionStore();

  const app = buildApp({ sessions: store, db });

  const wipe = async (): Promise<void> => {
    for (const id of [ACCOUNT, OTHER]) {
      await db.delete(reports).where(eq(reports.steamAccountId, id));
      await db.delete(events).where(eq(events.steamAccountId, id));
      await db.delete(sessions).where(eq(sessions.steamAccountId, id));
    }
  };

  const seed = async (id: number): Promise<void> => {
    await db
      .insert(reports)
      .values({ steamAccountId: id, matchId: 1, report: {} });
  };

  const rowsFor = async (id: number): Promise<number> =>
    (await db.select().from(reports).where(eq(reports.steamAccountId, id)))
      .length;

  beforeEach(wipe);
  afterAll(async () => {
    await wipe();
    await db.$client.end();
  });

  it("refuses without a session at all", async () => {
    const response = await app.inject({
      method: "DELETE",
      url: "/api/account",
    });
    expect(response.statusCode).toBe(401);
  });

  it("refuses a session nobody verified — the whole point of ADR-0009", async () => {
    // This is the session `POST /api/sessions` mints for anyone who types an
    // account id. Letting it erase would mean a public Steam ID is enough to
    // destroy someone's data.
    await seed(ACCOUNT);
    const session = await store.create(ACCOUNT);

    const response = await app.inject({
      method: "DELETE",
      url: "/api/account",
      headers: { authorization: `Bearer ${session.token}` },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("VERIFICATION_REQUIRED");
    expect(await rowsFor(ACCOUNT)).toBe(1);
  });

  it("refuses a verification that has gone stale", async () => {
    await seed(ACCOUNT);
    const session = await store.create(ACCOUNT, {
      verifiedAt: new Date(Date.now() - 60 * 60 * 1000),
    });

    const response = await app.inject({
      method: "DELETE",
      url: "/api/account",
      headers: { authorization: `Bearer ${session.token}` },
    });

    expect(response.statusCode).toBe(403);
    expect(await rowsFor(ACCOUNT)).toBe(1);
  });

  it("erases the session's own account, and reports what went", async () => {
    await seed(ACCOUNT);
    const session = await store.create(ACCOUNT, { verifiedAt: new Date() });

    const response = await app.inject({
      method: "DELETE",
      url: "/api/account",
      headers: { authorization: `Bearer ${session.token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().deleted.reports).toBe(1);
    expect(await rowsFor(ACCOUNT)).toBe(0);
  });

  it("takes the account from the session, never from the request", async () => {
    // There is no body parameter to abuse — a verified session can only ever
    // erase itself.
    await seed(ACCOUNT);
    await seed(OTHER);
    const session = await store.create(ACCOUNT, { verifiedAt: new Date() });

    await app.inject({
      method: "DELETE",
      url: "/api/account",
      headers: { authorization: `Bearer ${session.token}` },
      payload: { steamAccountId: OTHER },
    });

    expect(await rowsFor(OTHER)).toBe(1);
  });
});

describe.skipIf(databaseUrl === undefined)("GET /api/account/export", () => {
  const db = createDb(databaseUrl!);
  const ACCOUNT = 990_100_003;
  const store = createMemorySessionStore();
  const app = buildApp({ sessions: store, db });

  afterAll(async () => {
    await db.delete(sessions).where(eq(sessions.steamAccountId, ACCOUNT));
    await db.$client.end();
  });

  it("refuses a session nobody verified", async () => {
    // Same gate as erasure, and for a sharper reason: a wrong disclosure is
    // invisible to its victim and permanent.
    const session = await store.create(ACCOUNT);
    const response = await app.inject({
      method: "GET",
      url: "/api/account/export",
      headers: { authorization: `Bearer ${session.token}` },
    });
    expect(response.statusCode).toBe(403);
  });

  it("hands a verified session its own document, and never a token", async () => {
    const session = await store.create(ACCOUNT, { verifiedAt: new Date() });
    const response = await app.inject({
      method: "GET",
      url: "/api/account/export",
      headers: { authorization: `Bearer ${session.token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(String(response.headers["content-disposition"])).toContain(
      "attachment",
    );
    const body = response.json();
    expect(body.steamAccountId).toBe(ACCOUNT);
    expect(body.sections.length).toBeGreaterThan(0);
    // The one thing that must never leave, asserted on the whole document.
    expect(JSON.stringify(body)).not.toContain(session.token);
  });
});
