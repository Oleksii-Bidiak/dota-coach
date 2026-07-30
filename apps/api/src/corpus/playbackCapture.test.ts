import { DotaClientError } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { MaxCallsReachedError } from "./meteredFetch";
import { capturePlayback, PLAYBACK_WINDOW_DAYS } from "./playbackCapture";
import { createMemoryPlaybackStore } from "./playbackStore";

const NOW_MS = 1_753_800_000_000; // fixed clock — the window edge is relative
const NOW_S = NOW_MS / 1000;
const DAY_S = 24 * 60 * 60;

const COHORT = "account:42";

function candidate(matchId: number, ageDays: number, cohort = COHORT) {
  return { matchId, cohort, startEpochSeconds: NOW_S - ageDays * DAY_S };
}

const populated = {
  id: 1,
  players: [{ playbackData: { playerUpdatePositionEvents: [] } }],
};
const allNull = { id: 2, players: [{ playbackData: null }] };

function makeDeps(
  store: ReturnType<typeof createMemoryPlaybackStore>,
  fetchMatchPlaybackRaw: (matchId: number) => Promise<unknown>,
) {
  return {
    playbackSource: { fetchMatchPlaybackRaw: vi.fn(fetchMatchPlaybackRaw) },
    playback: store,
    log: vi.fn(),
    now: () => NOW_MS,
  };
}

describe("capturePlayback", () => {
  it("dry run reports the plan and makes no vendor calls", async () => {
    const store = createMemoryPlaybackStore([
      candidate(101, 1),
      candidate(102, 2),
    ]);
    await store.putPlayback(102, populated);
    const deps = makeDeps(store, async () => populated);

    const summary = await capturePlayback(deps, {
      cohort: COHORT,
      dryRun: true,
    });

    expect(summary).toMatchObject({
      candidates: 2,
      alreadyStored: 1,
      captured: 0,
    });
    expect(deps.playbackSource.fetchMatchPlaybackRaw).not.toHaveBeenCalled();
  });

  it("stores a populated capture once — a re-run spends no call on it", async () => {
    const store = createMemoryPlaybackStore([candidate(101, 1)]);
    const deps = makeDeps(store, async () => populated);

    const first = await capturePlayback(deps, { cohort: COHORT });
    const second = await capturePlayback(deps, { cohort: COHORT });

    expect(first.captured).toBe(1);
    expect(store.stored.has(101)).toBe(true);
    expect(second).toMatchObject({ alreadyStored: 1, captured: 0 });
    expect(deps.playbackSource.fetchMatchPlaybackRaw).toHaveBeenCalledTimes(1);
  });

  it("writes nothing on an all-null response so the match stays a retry candidate", async () => {
    const store = createMemoryPlaybackStore([candidate(101, 1)]);
    const deps = makeDeps(store, async () => allNull);

    const first = await capturePlayback(deps, { cohort: COHORT });
    const second = await capturePlayback(deps, { cohort: COHORT });

    expect(first.empty).toBe(1);
    expect(store.stored.size).toBe(0);
    // No row means the next weekly run tries again — that is the contract.
    expect(second.empty).toBe(1);
    expect(deps.playbackSource.fetchMatchPlaybackRaw).toHaveBeenCalledTimes(2);
  });

  it("never lists a match older than the vendor window", async () => {
    const store = createMemoryPlaybackStore([
      candidate(101, 1),
      candidate(90, PLAYBACK_WINDOW_DAYS + 5),
    ]);
    const deps = makeDeps(store, async () => populated);

    const summary = await capturePlayback(deps, { cohort: COHORT });

    expect(summary.candidates).toBe(1);
    expect(deps.playbackSource.fetchMatchPlaybackRaw).toHaveBeenCalledWith(101);
    expect(deps.playbackSource.fetchMatchPlaybackRaw).toHaveBeenCalledTimes(1);
  });

  it("skips a vendor refusal and keeps the run alive", async () => {
    const store = createMemoryPlaybackStore([
      candidate(102, 1),
      candidate(101, 2),
    ]);
    const deps = makeDeps(store, async (matchId) => {
      if (matchId === 102)
        throw new DotaClientError("NOT_FOUND", "STRATZ has no match 102");
      return populated;
    });

    const summary = await capturePlayback(deps, { cohort: COHORT });

    expect(summary).toMatchObject({ skipped: 1, captured: 1 });
    expect(store.stored.has(101)).toBe(true);
  });

  it("stops cleanly at the per-run call ceiling, keeping what it stored", async () => {
    const store = createMemoryPlaybackStore([
      candidate(102, 1),
      candidate(101, 2),
    ]);
    let calls = 0;
    const deps = makeDeps(store, async () => {
      calls += 1;
      if (calls > 1) throw new MaxCallsReachedError(1);
      return populated;
    });

    const summary = await capturePlayback(deps, { cohort: COHORT });

    expect(summary.stoppedEarly).toBe("max-calls");
    expect(summary.captured).toBe(1);
    expect(store.stored.has(102)).toBe(true);
  });

  it("only lists the requested cohort", async () => {
    const store = createMemoryPlaybackStore([
      candidate(101, 1),
      candidate(102, 1, "high-mmr"),
    ]);
    const deps = makeDeps(store, async () => populated);

    const summary = await capturePlayback(deps, { cohort: "high-mmr" });

    expect(summary.candidates).toBe(1);
    expect(deps.playbackSource.fetchMatchPlaybackRaw).toHaveBeenCalledWith(102);
  });
});
