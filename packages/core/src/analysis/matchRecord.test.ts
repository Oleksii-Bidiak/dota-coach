import { describe, expect, it } from "vitest";

import type { Match, PlayerPerformance } from "../domain/match";
import type { DerivedMatchMetadataPlayer } from "../domain/replayDerived";
import { composeMatchRecord } from "./matchRecord";

function player(over: Partial<PlayerPerformance> = {}): PlayerPerformance {
  return {
    steamAccountId: 0,
    heroId: 0,
    isRadiant: true,
    won: true,
    kills: 0,
    deaths: 0,
    assists: 0,
    goldPerMinute: 0,
    experiencePerMinute: 0,
    lastHits: 0,
    denies: 0,
    ...over,
  };
}

/**
 * Ten players in vendor order: radiant hero ids 1-5 (steam 100-104), then
 * dire hero ids 6-10 (steam 200-204) — the per-side ordering
 * `matchRecord.ts`'s `sideIndex` pairs against `metadata` sorted ascending
 * by `playerSlot`. See `sideIndex`'s own doc comment for why this is an
 * ASSUMPTION about vendor ordering, not a proven per-row identity.
 */
function tenPlayerMatch(
  over: Partial<Record<number, Partial<PlayerPerformance>>> = {},
): Match {
  const players: PlayerPerformance[] = [];
  for (let i = 0; i < 5; i++) {
    players.push(
      player({
        steamAccountId: 100 + i,
        heroId: i + 1,
        isRadiant: true,
        ...(over[i] ?? {}),
      }),
    );
  }
  for (let i = 0; i < 5; i++) {
    players.push(
      player({
        steamAccountId: 200 + i,
        heroId: i + 6,
        isRadiant: false,
        ...(over[5 + i] ?? {}),
      }),
    );
  }
  return {
    matchId: 1,
    didRadiantWin: true,
    durationSeconds: 2000,
    startDateTime: 1_700_000_000,
    players,
  };
}

/**
 * One `matchMetadataPlayers` row. `playerSlot` is the only join key this
 * fixture needs — `matchRecord.ts`'s `sideIndex` splits on it (0-4 Radiant,
 * 128-132 Dire) and sorts ascending within each side.
 */
function metadataRow(
  playerSlot: number,
  over: Partial<DerivedMatchMetadataPlayer> = {},
): DerivedMatchMetadataPlayer {
  return {
    matchId: 1,
    teamNumber: playerSlot < 128 ? 2 : 3,
    playerSlot,
    ...over,
  };
}

describe("composeMatchRecord — Task 1, the parity floor", () => {
  it("returns exactly ten rows for a ten-player match, metadata undefined", () => {
    const record = composeMatchRecord(tenPlayerMatch());
    expect(record.rows).toHaveLength(10);
  });

  it("renders an absent networth as undefined, never as 0", () => {
    const match = tenPlayerMatch({ 0: { networth: undefined } });
    const record = composeMatchRecord(match);
    expect(record.rows[0]!.networth).toBeUndefined();
  });

  it("copies heroId, isRadiant, steamAccountId and networth verbatim", () => {
    const match = tenPlayerMatch({
      0: { heroId: 42, isRadiant: true, steamAccountId: 555, networth: 12345 },
    });
    const record = composeMatchRecord(match);
    expect(record.rows[0]).toEqual({
      heroId: 42,
      isRadiant: true,
      steamAccountId: 555,
      networth: 12345,
      // The rest of PlayerPerformance's REQUIRED fields, at `player()`'s
      // own defaults — `toEqual` ignores `undefined`-valued keys (level,
      // heroDamage, towerDamage, lane, role), but not MISSING ones, so the
      // always-present fields must be named here too.
      kills: 0,
      deaths: 0,
      assists: 0,
      goldPerMinute: 0,
      experiencePerMinute: 0,
      lastHits: 0,
      denies: 0,
    });
  });
});

describe("composeMatchRecord — Task 2, D-19's full column order", () => {
  it("returns kills, deaths and assists verbatim", () => {
    const match = tenPlayerMatch({ 0: { kills: 3, deaths: 9, assists: 11 } });
    const record = composeMatchRecord(match);
    expect(record.rows[0]).toMatchObject({ kills: 3, deaths: 9, assists: 11 });
  });

  it("returns level as metadata.levelUpTimes.length", () => {
    const match = tenPlayerMatch();
    const metadata = [metadataRow(0, { levelUpTimes: Array(17).fill(0) })];
    const record = composeMatchRecord(match, metadata);
    expect(record.rows[0]!.level).toBe(17);
  });

  it("returns level as undefined when metadata is present but levelUpTimes is absent", () => {
    const match = tenPlayerMatch();
    const metadata = [metadataRow(0)];
    const record = composeMatchRecord(match, metadata);
    expect(record.rows[0]!.level).toBeUndefined();
  });

  it("returns all ten rows with every vendor-cache field populated and every metadata-sourced field undefined when metadata is entirely absent", () => {
    const match = tenPlayerMatch({ 0: { kills: 3, deaths: 9, assists: 11 } });
    const record = composeMatchRecord(match);
    expect(record.rows).toHaveLength(10);
    expect(record.rows[0]).toMatchObject({ kills: 3, deaths: 9, assists: 11 });
    expect(record.rows[0]!.level).toBeUndefined();
  });

  it("renders a genuinely zero denies as 0, distinguishable from undefined", () => {
    const match = tenPlayerMatch({ 0: { denies: 0 } });
    const record = composeMatchRecord(match);
    expect(record.rows[0]!.denies).toBe(0);
    expect(record.rows[0]!.denies).not.toBeUndefined();
  });
});
