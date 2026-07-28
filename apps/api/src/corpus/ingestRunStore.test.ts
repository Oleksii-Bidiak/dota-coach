import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createDb } from "../db";
import { ingestRuns } from "../db/schema";
import { loadEnvFiles } from "../env";
import {
  createPostgresIngestRunStore,
  RunInProgressError,
  STALE_AFTER_MS,
} from "./ingestRunStore";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * Single-flight and stale-run recovery are the two things here that a
 * typechecker cannot see and that break in the worst way: the first lets two
 * runs spend the same free-tier quota at once, the second lets one crashed
 * process block every future run forever.
 */
describe.skipIf(databaseUrl === undefined)(
  "createPostgresIngestRunStore",
  () => {
    const db = createDb(databaseUrl!);
    let clock = Date.UTC(2026, 6, 28, 12, 0, 0);
    const store = createPostgresIngestRunStore(db, () => clock);

    beforeEach(async () => {
      clock = Date.UTC(2026, 6, 28, 12, 0, 0);
      await db.delete(ingestRuns);
    });

    afterAll(async () => {
      await db.delete(ingestRuns);
      await db.$client.end();
    });

    it("starts a run and hands back a row with an id", async () => {
      const run = await store.start("public", 300);
      expect(run.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(run.status).toBe("running");
      expect(run.cohort).toBe("public");
      expect(run.requested).toBe(300);
    });

    it("refuses a second run and names the one already going", async () => {
      const first = await store.start("public", 300);

      // Not an in-process guard: this is the database index, which is what makes
      // it hold across API instances.
      await expect(store.start("high-mmr", 100)).rejects.toBeInstanceOf(
        RunInProgressError,
      );
      await store.start("high-mmr", 100).catch((error: unknown) => {
        expect((error as RunInProgressError).activeRunId).toBe(first.id);
      });
    });

    it("allows the next run once the previous one finished", async () => {
      const first = await store.start("public", 300);
      await store.finish(first.id, {
        status: "done",
        summary: {
          cohort: "public",
          discovered: 10,
          alreadyCached: 4,
          fetched: 6,
          skipped: 0,
        },
        callsSpent: 6,
      });

      const second = await store.start("high-mmr", 100);
      expect(second.status).toBe("running");

      const finished = await store.get(first.id);
      expect(finished?.status).toBe("done");
      expect(finished?.fetched).toBe(6);
      expect(finished?.callsSpent).toBe(6);
      expect(finished?.finishedAt).not.toBeNull();
    });

    it("advances counters and the heartbeat while running", async () => {
      const run = await store.start("public", 300);
      clock += 30_000;

      await store.heartbeat(run.id, { fetched: 25, discovered: 300 });

      const seen = await store.get(run.id);
      expect(seen?.fetched).toBe(25);
      expect(seen?.discovered).toBe(300);
      expect(seen?.heartbeatAt.getTime()).toBe(clock);
    });

    it("ignores a heartbeat that arrives after the run finished", async () => {
      const run = await store.start("public", 300);
      await store.finish(run.id, { status: "stopped" });

      await store.heartbeat(run.id, { fetched: 999 });

      const seen = await store.get(run.id);
      expect(seen?.status).toBe("stopped");
      expect(seen?.fetched).toBe(0);
    });

    it("buries a run whose process died, and lets the next one start", async () => {
      const dead = await store.start("public", 300);

      // Nobody advanced it; the clock moved past the staleness window.
      clock += STALE_AFTER_MS + 1000;
      const swept = await store.sweepStale();

      expect(swept).toBe(1);
      const buried = await store.get(dead.id);
      expect(buried?.status).toBe("failed");
      expect(buried?.error).toContain("process died");
      await expect(store.start("high-mmr", 100)).resolves.toMatchObject({
        status: "running",
      });
    });

    it("sweeps before starting, so a corpse never blocks a new run", async () => {
      await store.start("public", 300);
      clock += STALE_AFTER_MS + 1000;

      // No explicit sweep — start() does it, which is the whole point.
      const next = await store.start("high-mmr", 100);

      expect(next.status).toBe("running");
    });

    it("leaves a live run alone", async () => {
      const alive = await store.start("public", 300);
      clock += STALE_AFTER_MS - 1000;

      expect(await store.sweepStale()).toBe(0);
      expect((await store.get(alive.id))?.status).toBe("running");
    });

    it("lists recent runs newest first", async () => {
      const first = await store.start("public", 1);
      await store.finish(first.id, { status: "done" });
      clock += 60_000;
      const second = await store.start("high-mmr", 2);
      await store.finish(second.id, { status: "done" });

      const recent = await store.recent(10);
      expect(recent.map((run) => run.id)).toEqual([second.id, first.id]);
    });

    it("records a failure with its message", async () => {
      const run = await store.start("public", 300);
      await store.finish(run.id, { status: "failed", error: "boom" });

      const seen = await store.get(run.id);
      expect(seen?.status).toBe("failed");
      expect(seen?.error).toBe("boom");
    });
  },
);
