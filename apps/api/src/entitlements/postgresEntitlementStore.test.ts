import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createDb } from "../db";
import { captureEntitlements } from "../db/schema";
import { loadEnvFiles } from "../env";
import { createPostgresEntitlementStore } from "./postgresEntitlementStore";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * The SQL a typechecker is blind to: the upsert's SET clause. Getting it wrong
 * is silent and slow-acting — a renewal that reset `last_drained_at` would send
 * the account back to the head of the drain queue on every renewal, and a
 * renewal that reset `granted_at` would quietly rewrite when the relationship
 * started. Skipped without a database.
 */
describe.skipIf(databaseUrl === undefined)(
  "createPostgresEntitlementStore",
  () => {
    const db = createDb(databaseUrl!);
    const ACCOUNT = 990_200_001;
    const NOW = Date.UTC(2026, 7, 3, 12, 0, 0);
    const DAY = 24 * 60 * 60 * 1000;
    const store = createPostgresEntitlementStore(db, () => NOW);

    const clean = async (): Promise<void> => {
      await db
        .delete(captureEntitlements)
        .where(eq(captureEntitlements.steamAccountId, ACCOUNT));
    };

    beforeEach(clean);
    afterAll(async () => {
      await clean();
      await db.$client.end();
    });

    it("round-trips a grant", async () => {
      const granted = await store.upsert({
        steamAccountId: ACCOUNT,
        plan: "pro",
        activeUntil: new Date(NOW + 30 * DAY),
      });

      expect(granted).toMatchObject({ steamAccountId: ACCOUNT, plan: "pro" });
      expect(granted.lastDrainedAt).toBeNull();
      expect(await store.get(ACCOUNT)).toMatchObject({ plan: "pro" });
    });

    it("a renewal keeps grantedAt and the drain position", async () => {
      await store.upsert({
        steamAccountId: ACCOUNT,
        plan: "pro",
        activeUntil: new Date(NOW + 30 * DAY),
      });
      await store.markDrained(ACCOUNT, new Date(NOW - DAY));

      const renewed = await store.upsert({
        steamAccountId: ACCOUNT,
        plan: "team",
        activeUntil: new Date(NOW + 400 * DAY),
      });

      expect(renewed.plan).toBe("team");
      expect(renewed.grantedAt).toEqual(new Date(NOW));
      expect(renewed.lastDrainedAt).toEqual(new Date(NOW - DAY));
      expect(renewed.activeUntil).toEqual(new Date(NOW + 400 * DAY));
    });

    it("reports whether a revoke removed anything, so the route can 404", async () => {
      expect(await store.remove(ACCOUNT)).toBe(false);
      await store.upsert({
        steamAccountId: ACCOUNT,
        plan: "comp",
        activeUntil: new Date(NOW + DAY),
      });
      expect(await store.remove(ACCOUNT)).toBe(true);
      expect(await store.get(ACCOUNT)).toBeUndefined();
    });
  },
);
