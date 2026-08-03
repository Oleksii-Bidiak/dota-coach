import { DotaClientError } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { MaxCallsReachedError } from "./meteredFetch";
import {
  capturePlayback,
  EMPTY_RETRY_INTERVAL_MS,
  PLAYBACK_WINDOW_DAYS,
} from "./playbackCapture";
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

  it("stops cleanly at the per-run call ceiling, keeping the match nearest the window edge", async () => {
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
    // WINDOW-EDGE-FIRST (SPEC-0036 §c.4, reversing SPEC-0026): the run kept
    // the OLDER match. That is the whole point — 101 would have aged out of
    // the vendor window before the next tick and been lost forever, while 102
    // still has ~59 days of retry runway.
    expect(store.stored.has(101)).toBe(true);
    expect(store.stored.has(102)).toBe(false);
  });

  it("asks about candidates oldest first", async () => {
    const store = createMemoryPlaybackStore([
      candidate(101, 1),
      candidate(102, 30),
      candidate(103, 15),
    ]);
    const deps = makeDeps(store, async () => populated);

    await capturePlayback(deps, { cohort: COHORT });

    expect(
      deps.playbackSource.fetchMatchPlaybackRaw.mock.calls.map(
        ([matchId]) => matchId,
      ),
    ).toEqual([102, 103, 101]);
  });
});

/**
 * The weekly retry cadence (SPEC-0036 §c.5). Load-bearing arithmetic, not
 * politeness: the §d capacity formula prices the empty-retry pass as WEEKLY,
 * so a daily drain without this costs ×7 what the formula says — and the
 * number of accounts we may safely sell to is computed from that cost.
 */
describe("capturePlayback — empty-retry cadence", () => {
  it("does not re-ask about a match that answered empty this week", async () => {
    const store = createMemoryPlaybackStore([candidate(101, 1)]);
    const deps = makeDeps(store, async () => allNull);
    const drainRequest = {
      cohort: COHORT,
      retryEmptyAfterMs: EMPTY_RETRY_INTERVAL_MS,
    };

    const first = await capturePlayback(deps, drainRequest);
    const second = await capturePlayback(deps, drainRequest);

    expect(first.empty).toBe(1);
    expect(second).toMatchObject({ empty: 0, emptySkipped: 1 });
    // One call for the whole week, not one per daily tick.
    expect(deps.playbackSource.fetchMatchPlaybackRaw).toHaveBeenCalledTimes(1);
  });

  it("retries once the week has passed", async () => {
    const store = createMemoryPlaybackStore([candidate(101, 1)]);
    let now = NOW_MS;
    const deps = { ...makeDeps(store, async () => allNull), now: () => now };
    const drainRequest = {
      cohort: COHORT,
      retryEmptyAfterMs: EMPTY_RETRY_INTERVAL_MS,
    };

    await capturePlayback(deps, drainRequest);
    now += EMPTY_RETRY_INTERVAL_MS + 1;
    const later = await capturePlayback(deps, drainRequest);

    expect(later.empty).toBe(1);
    expect(deps.playbackSource.fetchMatchPlaybackRaw).toHaveBeenCalledTimes(2);
  });

  it("leaves the weekly CLI's every-run retry alone", async () => {
    // The SPEC-0026 operator command passes no interval and keeps its old
    // behaviour exactly: it runs weekly already, so suppressing retries would
    // cost it a whole week for nothing.
    const store = createMemoryPlaybackStore([candidate(101, 1)]);
    const deps = makeDeps(store, async () => allNull);

    await capturePlayback(deps, { cohort: COHORT });
    const second = await capturePlayback(deps, { cohort: COHORT });

    expect(second).toMatchObject({ empty: 1, emptySkipped: 0 });
    expect(deps.playbackSource.fetchMatchPlaybackRaw).toHaveBeenCalledTimes(2);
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
