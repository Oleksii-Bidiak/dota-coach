import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createDb } from "../db";
import {
  corpusLabels,
  matchPlayback,
  matches,
  playbackCaptureAttempts,
} from "../db/schema";
import { loadEnvFiles } from "../env";
import { createPostgresPlaybackStore } from "./postgresPlaybackStore";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * The SQL a typechecker is blind to (SPEC-0026): the jsonb `startDateTime`
 * cast behind the window filter, the cohort join, and the first-write-wins
 * conflict clause. Skipped without a database; run it with
 * `docker compose up -d && pnpm db:migrate`.
 */
describe.skipIf(databaseUrl === undefined)(
  "createPostgresPlaybackStore",
  () => {
    const db = createDb(databaseUrl!);
    const store = createPostgresPlaybackStore(db);
    // Ids far outside the real Dota range, and a cohort name no real ingest
    // writes — same collision-avoidance reasoning as postgresCorpusStore.test.ts.
    const FRESH_ID = 999_100_001;
    const OLD_ID = 999_100_002;
    const OTHER_COHORT_ID = 999_100_003;
    const ALL_IDS = [FRESH_ID, OLD_ID, OTHER_COHORT_ID];
    const COHORT = "test-playback:999999999";
    const OTHER_COHORT = "test-playback-other:999999999";
    const NOW_S = Math.floor(Date.now() / 1000);

    const clean = async (): Promise<void> => {
      await db
        .delete(playbackCaptureAttempts)
        .where(inArray(playbackCaptureAttempts.matchId, ALL_IDS));
      await db
        .delete(matchPlayback)
        .where(inArray(matchPlayback.matchId, ALL_IDS));
      await db
        .delete(corpusLabels)
        .where(inArray(corpusLabels.matchId, ALL_IDS));
      await db.delete(matches).where(inArray(matches.matchId, ALL_IDS));
    };

    const seed = async (
      matchId: number,
      cohort: string,
      startEpochSeconds: number,
    ): Promise<void> => {
      await db.insert(matches).values({
        matchId,
        raw: { id: matchId, startDateTime: startEpochSeconds },
      });
      await db.insert(corpusLabels).values({ matchId, cohort });
    };

    beforeEach(clean);
    afterAll(clean);

    it("lists only in-window matches of the cohort", async () => {
      await seed(FRESH_ID, COHORT, NOW_S - 24 * 60 * 60);
      await seed(OLD_ID, COHORT, NOW_S - 90 * 24 * 60 * 60);
      await seed(OTHER_COHORT_ID, OTHER_COHORT, NOW_S - 24 * 60 * 60);

      const since = NOW_S - 60 * 24 * 60 * 60;
      await expect(store.listCandidates(COHORT, since)).resolves.toEqual([
        FRESH_ID,
      ]);
    });

    it("orders candidates window-edge-first, by start time and not by id", async () => {
      // The ids are seeded in the OPPOSITE order to the start times, so an
      // implementation that ordered by id — as SPEC-0026's did — fails here.
      await seed(FRESH_ID, COHORT, NOW_S - 2 * 24 * 60 * 60);
      await seed(OLD_ID, COHORT, NOW_S - 50 * 24 * 60 * 60);

      const since = NOW_S - 60 * 24 * 60 * 60;
      await expect(store.listCandidates(COHORT, since)).resolves.toEqual([
        OLD_ID,
        FRESH_ID,
      ]);
    });

    it("counts coverage without pulling a single playback payload", async () => {
      await seed(FRESH_ID, COHORT, NOW_S - 24 * 60 * 60);
      await seed(OLD_ID, COHORT, NOW_S - 2 * 24 * 60 * 60);
      await seed(OTHER_COHORT_ID, OTHER_COHORT, NOW_S - 24 * 60 * 60);
      await store.putPlayback(FRESH_ID, { players: ["one"] });

      const since = NOW_S - 60 * 24 * 60 * 60;
      await expect(store.coverage(COHORT, since)).resolves.toEqual({
        inWindow: 2,
        captured: 1,
      });
    });

    it("remembers an empty answer for the weekly retry cadence", async () => {
      const now = Date.now();
      const week = 7 * 24 * 60 * 60 * 1000;
      await store.markEmptyAttempt(FRESH_ID, now);

      // Inside the week the match is suppressed; past it, it is a candidate
      // again — which is what keeps a daily drain from costing ×7 (§c.5).
      await expect(
        store.recentEmptyAttempts(ALL_IDS, now - week),
      ).resolves.toEqual(new Set([FRESH_ID]));
      await expect(
        store.recentEmptyAttempts(ALL_IDS, now + 1),
      ).resolves.toEqual(new Set());
    });

    it("keeps only the NEWEST empty answer per match", async () => {
      const now = Date.now();
      await store.markEmptyAttempt(FRESH_ID, now - 10 * 24 * 60 * 60 * 1000);
      await store.markEmptyAttempt(FRESH_ID, now);

      await expect(
        store.recentEmptyAttempts([FRESH_ID], now - 1000),
      ).resolves.toEqual(new Set([FRESH_ID]));
    });

    it("answers existence and keeps the first write (a re-capture changes nothing)", async () => {
      await store.putPlayback(FRESH_ID, { players: ["first"] });
      await store.putPlayback(FRESH_ID, { players: ["second"] });

      const has = await store.hasPlayback(ALL_IDS);
      expect(has).toEqual(new Set([FRESH_ID]));

      const rows = await db
        .select({ raw: matchPlayback.raw })
        .from(matchPlayback)
        .where(inArray(matchPlayback.matchId, [FRESH_ID]));
      expect(rows[0]?.raw).toEqual({ players: ["first"] });
    });
  },
);
