import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createDb } from "../db";
import { vendorCallCounters } from "../db/schema";
import { loadEnvFiles } from "../env";
import { BudgetExhaustedError, createPostgresCallBudget } from "./callBudget";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * The Postgres side of the two reads a bulk run depends on: the daily counter
 * that guards the interactive floor (SPEC-0004), and the bulk cache-existence
 * check that keeps a re-run free. Both are SQL a typechecker cannot verify.
 * Skipped without a database.
 */
describe.skipIf(databaseUrl === undefined)(
  "postgres budget + cache reads",
  () => {
    const db = createDb(databaseUrl!);
    const VENDOR = "test-vendor";
    const NOON = Date.UTC(2026, 6, 14, 12, 0, 0);
    const budget = createPostgresCallBudget(db, { [VENDOR]: 3 }, () => NOON);

    const clean = async (): Promise<void> => {
      await db
        .delete(vendorCallCounters)
        .where(eq(vendorCallCounters.vendor, VENDOR));
    };

    beforeEach(clean);
    afterAll(clean);

    it("reads back exactly what was consumed today, and 0 when nothing was", async () => {
      expect(await budget.used(VENDOR)).toBe(0);

      await budget.consume(VENDOR);
      await budget.consume(VENDOR);

      expect(await budget.used(VENDOR)).toBe(2);
    });

    it("refuses the call past the daily cap", async () => {
      await budget.consume(VENDOR);
      await budget.consume(VENDOR);
      await budget.consume(VENDOR);

      await expect(budget.consume(VENDOR)).rejects.toBeInstanceOf(
        BudgetExhaustedError,
      );
    });

    it("hasMatches reports only the ids actually cached", async () => {
      const cache = createPostgresVendorCache(db);
      // Ids outside the real Dota range — this asserts absence, so it must not
      // depend on what a real ingest has already collected.
      expect(await cache.hasMatches([999_000_101, 999_000_102])).toEqual(
        new Set(),
      );
      expect(await cache.hasMatches([])).toEqual(new Set());
    });
  },
);
