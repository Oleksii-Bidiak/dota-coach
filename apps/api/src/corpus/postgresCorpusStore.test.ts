import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createDb } from "../db";
import { corpusLabels } from "../db/schema";
import { loadEnvFiles } from "../env";
import { createPostgresCorpusStore } from "./postgresCorpusStore";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * The SQL a typechecker is blind to: the conflict clause that makes a re-ingest
 * idempotent, and the aggregate behind `corpus:stats`. Skipped without a
 * database; run it with `docker compose up -d && pnpm db:migrate`.
 */
describe.skipIf(databaseUrl === undefined)("createPostgresCorpusStore", () => {
  const db = createDb(databaseUrl!);
  const store = createPostgresCorpusStore(db);
  // Ids far outside the real Dota range so the fixture can never collide with
  // corpus data collected by an actual run — and, for the same reason, cohort
  // names no real ingest writes: `stats()` aggregates the WHOLE table, so a
  // fixture that borrowed the real "high-mmr" name started counting the 300
  // matches an actual run had collected.
  const MATCH_IDS = [999_000_001, 999_000_002, 999_000_003];
  const COHORT = "account:999999999";
  const OTHER_COHORT = "test:999999999";

  const clean = async (): Promise<void> => {
    await db
      .delete(corpusLabels)
      .where(inArray(corpusLabels.matchId, MATCH_IDS));
  };

  beforeEach(clean);
  afterAll(clean);

  it("labels a match, and re-labelling it is a no-op (a re-run adds nothing)", async () => {
    await store.label(MATCH_IDS[0]!, COHORT);
    await store.label(MATCH_IDS[0]!, COHORT);

    const stat = (await store.stats()).find((row) => row.cohort === COHORT);
    expect(stat?.matches).toBe(1);
    expect(stat?.lastAddedAt).toBeGreaterThan(0);
  });

  it("counts one match per cohort — the same match can belong to several", async () => {
    await store.label(MATCH_IDS[0]!, COHORT);
    await store.label(MATCH_IDS[1]!, COHORT);
    await store.label(MATCH_IDS[0]!, OTHER_COHORT);

    const stats = await store.stats();
    expect(stats.find((row) => row.cohort === COHORT)?.matches).toBe(2);
    expect(stats.find((row) => row.cohort === OTHER_COHORT)?.matches).toBe(1);
  });
});
