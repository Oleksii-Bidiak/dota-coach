import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { mapStratzPlayback } from "./mapPlayback";

const HERE = dirname(fileURLToPath(import.meta.url));
/** The nine golden playback captures (SPEC-0026) — the only tier-3 fixtures. */
const GOLDEN_DIR = join(HERE, "../../../../eval/cases/data");

const goldenFiles = readdirSync(GOLDEN_DIR).filter((f) =>
  f.endsWith(".playback.json"),
);

/** A minimal synthetic payload for the branches the golden set cannot show. */
function syntheticMatch() {
  return {
    id: 1,
    durationSeconds: 1800,
    players: [
      {
        steamAccountId: 111,
        heroId: 14,
        isRadiant: true,
        playbackData: {
          playerUpdatePositionEvents: [
            { time: 20, x: 100, y: 100 },
            { time: 10, x: 90, y: 90 },
          ],
          csEvents: [
            {
              time: 300,
              attacker: 14,
              npcId: 1,
              gold: null,
              xp: null,
              positionX: null,
              positionY: null,
              isCreep: true,
              isNeutral: false,
              isAncient: false,
              mapLocation: "MID_LANE",
            },
            // Deliberately EARLIER than the event above: proves the mapper
            // sorts a second stream, not just positions.
            {
              time: 120,
              attacker: 14,
              npcId: 2,
              gold: 40,
              xp: 30,
              positionX: 10,
              positionY: 10,
              isCreep: true,
              isNeutral: false,
              isAncient: false,
              mapLocation: "MID_LANE",
            },
          ],
          buyBackEvents: [
            { time: 1500, heroId: 14, deathTimeRemaining: 40, cost: 2000 },
          ],
          runeEvents: [
            {
              time: 360,
              rune: "BOUNTY",
              action: "PICKED_UP",
              gold: null,
              positionX: 50,
              positionY: 50,
            },
          ],
          purchaseEvents: [{ time: 90, itemId: 44 }],
        },
      },
      // Partial coverage as stored by SPEC-0026: the player stays, streams go.
      { steamAccountId: 222, heroId: 8, isRadiant: false, playbackData: null },
    ],
  };
}

describe("mapStratzPlayback — golden fixtures", () => {
  it("finds the nine golden captures", () => {
    expect(goldenFiles).toHaveLength(9);
  });

  it.each(goldenFiles)("maps %s: 10 players, sorted positions", (file) => {
    const raw = JSON.parse(readFileSync(join(GOLDEN_DIR, file), "utf8"));

    const playback = mapStratzPlayback(raw);

    expect(playback.matchId).toBeGreaterThan(0);
    expect(playback.durationSeconds).toBeGreaterThan(0);
    expect(playback.players).toHaveLength(10);
    for (const player of playback.players) {
      // Golden captures store only populated playback (SPEC-0026: empties are
      // never written), so every player must carry the tier-3 core stream.
      expect(player.positions).toBeDefined();
      expect(player.positions!.length).toBeGreaterThan(0);
      const times = player.positions!.map((s) => s.timeSeconds);
      expect(times).toEqual([...times].sort((a, b) => a - b));
    }
  });
});

describe("mapStratzPlayback — contract branches", () => {
  it("sorts every stream ascending by timeSeconds", () => {
    const playback = mapStratzPlayback(syntheticMatch());

    const positions = playback.players[0]!.positions!;
    expect(positions.map((s) => s.timeSeconds)).toEqual([10, 20]);
    const csEvents = playback.players[0]!.csEvents!;
    expect(csEvents.map((e) => e.timeSeconds)).toEqual([120, 300]);
  });

  it("keeps a playbackData:null player but with all five streams absent", () => {
    const playback = mapStratzPlayback(syntheticMatch());

    const bare = playback.players[1]!;
    expect(bare.heroId).toBe(8);
    expect(bare.positions).toBeUndefined();
    expect(bare.csEvents).toBeUndefined();
    expect(bare.runeEvents).toBeUndefined();
    expect(bare.buybackEvents).toBeUndefined();
    expect(bare.itemPurchases).toBeUndefined();
  });

  it("maps null cs-event fields to omission, never zeros", () => {
    const playback = mapStratzPlayback(syntheticMatch());

    // The all-null event is the LATER one (time 300) — index 1 after sorting.
    const event = playback.players[0]!.csEvents![1]!;
    expect(event.timeSeconds).toBe(300);
    expect(event.gold).toBeUndefined();
    expect(event.xp).toBeUndefined();
    expect(event.x).toBeUndefined();
    expect(event.y).toBeUndefined();
    expect(event.mapLocation).toBe("MID_LANE");
  });

  it("drops the vendor's redundant fields (buyback heroId, rune gold)", () => {
    const playback = mapStratzPlayback(syntheticMatch());

    const buyback = playback.players[0]!.buybackEvents![0]!;
    expect(buyback).toEqual({
      timeSeconds: 1500,
      deathTimeRemainingSeconds: 40,
      cost: 2000,
    });
    const rune = playback.players[0]!.runeEvents![0]!;
    expect(rune).toEqual({
      timeSeconds: 360,
      rune: "BOUNTY",
      action: "PICKED_UP",
      x: 50,
      y: 50,
    });
  });

  it("rejects a malformed payload with VENDOR_ERROR naming the bad path", () => {
    expect(() => mapStratzPlayback({ id: 1 })).toThrowError(
      expect.objectContaining({ code: "VENDOR_ERROR" }),
    );
    expect(() => mapStratzPlayback({ id: 1 })).toThrowError(/players/);
  });

  it("rejects wrong TYPES, not only missing fields", () => {
    const wrongType = { id: 1, durationSeconds: 1800, players: "nope" };
    expect(() => mapStratzPlayback(wrongType)).toThrowError(
      expect.objectContaining({ code: "VENDOR_ERROR" }),
    );
    expect(() => mapStratzPlayback(wrongType)).toThrowError(/players/);
  });
});
