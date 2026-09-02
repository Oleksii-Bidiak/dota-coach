import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createDb } from "../db";
import { matchReplayDerived } from "../db/schema";
import { loadEnvFiles } from "../env";
import {
  assertDerivedShape,
  readDerivedMatchMetadataPlayers,
  readDerivedGameEvents,
} from "./readDerivedPlayback";
import { createPostgresReplayStore } from "./postgresReplayStore";
import { PARSER_VERSION } from "./replayParse";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * The SQL a typechecker is blind to, and the first DB-backed test this store
 * has ever had — `postgresCorpusStore`, `postgresPlaybackStore` and
 * `postgresReportStore` all carry one, and `match_replay_derived` did not.
 *
 * It exists for a defect that shipped and was caught by accident: `putDerived`
 * is last-write-wins and updated `raw` and `parser_version` but not
 * `fetched_at`, so a rewritten row kept the timestamp of its FIRST insert. That
 * surfaced during the 2026-08-08 re-parse as rows rewritten seconds earlier
 * still reading two days old — the run looked stalled when it was not. The same
 * defect had already been made and fixed once in `refetchCorpusV2`, on
 * `matches`, which is why it is pinned here rather than just patched.
 *
 * Skipped without a database; run it with
 * `docker compose up -d && pnpm db:migrate`.
 */
describe.skipIf(databaseUrl === undefined)("createPostgresReplayStore", () => {
  const db = createDb(databaseUrl!);
  const store = createPostgresReplayStore(db);
  // Far outside the real Dota id range, same collision avoidance as the
  // sibling store tests.
  const MATCH_ID = 999_200_001;
  const ALL_IDS = [MATCH_ID];

  const row = (x: number) => ({
    positions: [{ timeSeconds: 0, heroId: 8, x, y: 2 }],
    creepDeaths: [],
  });

  const stored = async () => {
    const rows = await db
      .select()
      .from(matchReplayDerived)
      .where(eq(matchReplayDerived.matchId, MATCH_ID));
    return rows[0];
  };

  const clean = async (): Promise<void> => {
    await db
      .delete(matchReplayDerived)
      .where(inArray(matchReplayDerived.matchId, ALL_IDS));
  };

  beforeEach(clean);
  afterAll(clean);

  it("stamps the parser version and a fetch time on first write", async () => {
    await store.putDerived(MATCH_ID, row(1));

    const first = await stored();
    expect(first?.parserVersion).toBe(PARSER_VERSION);
    expect(first?.fetchedAt).toBeInstanceOf(Date);
  });

  it("moves fetched_at forward when the row is overwritten", async () => {
    await store.putDerived(MATCH_ID, row(1));
    const first = await stored();

    // Backdate the stored row rather than sleeping: the assertion is about the
    // conflict clause writing a NEW timestamp, and a test that waited on the
    // wall clock would be slow and still only prove milliseconds.
    const backdated = new Date(Date.now() - 48 * 60 * 60 * 1000);
    await db
      .update(matchReplayDerived)
      .set({ fetchedAt: backdated })
      .where(eq(matchReplayDerived.matchId, MATCH_ID));

    await store.putDerived(MATCH_ID, row(2));

    const second = await stored();
    expect(second?.fetchedAt.getTime()).toBeGreaterThan(backdated.getTime());
    // The payload really was replaced — otherwise a passing timestamp would be
    // measuring nothing. Read off the `positions` COLUMN, not `raw`: since
    // SPEC-0085 (01.3-07) `putDerived` splits every registered stream out of
    // `raw` into its own column, so `raw` alone no longer carries `positions`.
    expect((second?.positions as { x: number }[] | null)?.[0]?.x).toBe(2);
    expect(first?.matchId).toBe(second?.matchId);
  });

  it("refuses a malformed payload before it reaches the table", async () => {
    // Write-time validation, not read-time: a parser regression must not bank
    // silently into a corpus whose replays expire.
    await expect(
      store.putDerived(MATCH_ID, { positions: [{ timeSeconds: "0:00" }] }),
    ).rejects.toThrow(/unexpected shape/);

    expect(await stored()).toBeUndefined();
  });

  it("counts a row as parsed only once it carries a creep stream", async () => {
    // The jsonb key predicate `hasDerived` runs, which a typechecker cannot
    // see. A positions-only row is what a RESET leaves behind, and it must
    // read as unfinished or the planner retires a match it never re-parsed.
    await db.insert(matchReplayDerived).values({
      matchId: MATCH_ID,
      raw: { positions: [] },
    });
    expect(await store.hasDerived(ALL_IDS)).toEqual(new Set());

    await store.putDerived(MATCH_ID, row(1));
    expect(await store.hasDerived(ALL_IDS)).toEqual(new Set([MATCH_ID]));
  });

  it("counts a WITHHELD creep stream as parsed — the parser did look", async () => {
    // Without this arm the match is re-downloaded every week forever, which is
    // a 56 MB tax for an answer that cannot change until the parser does.
    await store.putDerived(MATCH_ID, {
      positions: [],
      creepDeathsUnavailable: "npc_dota_lone_druid_bear1",
    });

    expect(await store.hasDerived(ALL_IDS)).toEqual(new Set([MATCH_ID]));
  });

  // SPEC-0085 (01.3-07): the same four-arm predicate on the DECOMPOSED
  // shape. Each case inserts directly (like the RESET case above), bypassing
  // `putDerived`, because the REAL parser always attempts every registered
  // stream and so always stamps a full manifest — these cases exist to pin
  // `derivedIsComplete()`'s own SQL against column/manifest states a
  // hand-written or partially-migrated row could still be in.

  it("a decomposed positions-only row reads unfinished — same as the legacy shape", async () => {
    await db.insert(matchReplayDerived).values({
      matchId: MATCH_ID,
      raw: {},
      positions: [],
    });
    expect(await store.hasDerived(ALL_IDS)).toEqual(new Set());
  });

  it("a decomposed row with an EMPTY creepDeaths column reads parsed", async () => {
    // A non-null column — even an empty array — is itself the "attempted"
    // answer; no manifest is needed to say so.
    await db.insert(matchReplayDerived).values({
      matchId: MATCH_ID,
      raw: {},
      positions: [],
      creepDeaths: [],
    });
    expect(await store.hasDerived(ALL_IDS)).toEqual(new Set([MATCH_ID]));
  });

  it("a decomposed row whose MANIFEST lists creepDeaths, with a NULL column, reads parsed", async () => {
    // The parser looked and this match had no such event — the manifest is
    // what makes that statement possible without a non-null column.
    await db.insert(matchReplayDerived).values({
      matchId: MATCH_ID,
      raw: {},
      positions: [],
      streamManifest: {
        parserVersion: "test-version",
        streams: ["creepDeaths"],
      },
    });
    expect(await store.hasDerived(ALL_IDS)).toEqual(new Set([MATCH_ID]));
  });

  it("a decomposed row whose raw RESIDUE holds creepDeathsUnavailable reads parsed", async () => {
    await db.insert(matchReplayDerived).values({
      matchId: MATCH_ID,
      raw: { creepDeathsUnavailable: "npc_dota_lone_druid_bear1" },
      positions: [],
    });
    expect(await store.hasDerived(ALL_IDS)).toEqual(new Set([MATCH_ID]));
  });

  it("round-trips putDerived -> getDerived to the payload that was written", async () => {
    const written = row(3);
    await store.putDerived(MATCH_ID, written);
    const composed = await store.getDerived(MATCH_ID);
    expect(composed).toEqual(written);
  });

  // 01.4-07 Task 2. The regression this test exists to pin: `heals` is the
  // PAYLOAD key `assertDerivedShape`/the parser/every domain type uses, but
  // `matchReplayDerived.heal` is the singular column property it is stored
  // under — one of nine such divergences (`derivedPayload.ts`'s
  // `COLUMN_BY_KEY` names all nine). `streamColumnValues` used to key its
  // write-side object by the PAYLOAD key, which Drizzle silently dropped
  // (an unrecognised property, not a type error) rather than writing —
  // banking `NULL` into `heal` on every match that ever carried a heal
  // event. This round-trip fails on that defect and passes once
  // `streamColumnValues` is keyed by `column`.
  it("round-trips a stream whose payload key and schema column diverge (heals -> heal)", async () => {
    const written = {
      ...row(4),
      heals: [
        {
          timeSeconds: 601,
          clockSeconds: 601,
          targetUnit: "npc_dota_hero_juggernaut",
          targetTeam: 2,
          targetSource: "npc_dota_hero_juggernaut",
          value: 40,
          health: 400,
          lastHits: 0,
          networth: 9750,
        },
      ],
    };
    await store.putDerived(MATCH_ID, written);
    const composed = await store.getDerived(MATCH_ID);
    expect(composed).toEqual(written);
  });

  // SPEC-0091 (01.4-01): staleDerived is a SIBLING question to hasDerived,
  // never a second opinion on it — these four cases pin the new predicate
  // against the real database without touching a single case above.

  it("hasDerived and staleDerived DISAGREE on a row banked by an older parser — that disagreement IS the door", async () => {
    await db.insert(matchReplayDerived).values({
      matchId: MATCH_ID,
      raw: {},
      positions: [],
      creepDeaths: [],
      parserVersion: "some-old-parser-version",
    });

    expect(await store.hasDerived(ALL_IDS)).toEqual(new Set([MATCH_ID]));
    expect(await store.staleDerived(ALL_IDS)).toEqual(new Set([MATCH_ID]));
  });

  it("putDerived's stamp of the CURRENT version reads as not stale", async () => {
    await store.putDerived(MATCH_ID, row(1));

    expect(await store.staleDerived(ALL_IDS)).toEqual(new Set());
  });

  it("a NULL parser_version reads as stale — IS DISTINCT FROM treats NULL as different, and 68 live rows hold exactly that", async () => {
    await db.insert(matchReplayDerived).values({
      matchId: MATCH_ID,
      raw: {},
      positions: [],
      creepDeaths: [],
      // parserVersion intentionally omitted — the column stays NULL.
    });

    expect(await store.staleDerived(ALL_IDS)).toEqual(new Set([MATCH_ID]));
  });

  it("staleDerived([]) returns an empty set", async () => {
    expect(await store.staleDerived([])).toEqual(new Set());
  });

  // Phase 1.5, 01.5-03 (D-01/D-04). The scoreboard stream's DB-backed round
  // trip — T-01.5-03A: a DB-backed round-trip case populates EVERY optional
  // field and asserts each survives, so a zod schema silently omitting a
  // field is caught by DATA rather than by re-reading the schema.

  /** One fully-populated scoreboard row — every optional field set. */
  function fullMatchMetadataPlayer(teamNumber: number, playerSlot: number) {
    return {
      matchId: MATCH_ID,
      teamNumber,
      playerSlot,
      farmScore: 12.5,
      fightScore: 34.1,
      pushScore: 8.2,
      supportScore: 21.7,
      campsStacked: 4,
      wardsDewarded: 2,
      couriersKilled: 1,
      rapiersPurchased: 0,
      aegisSnatched: 1,
      rampages: 0,
      tripleKills: 1,
      observerWardsPlaced: 6,
      sentryWardsPlaced: 3,
      supportGoldSpent: 4200,
      winStreak: 2,
      bestWinStreak: 5,
      laneSelectionFlags: 3,
      rankMmrBoostType: 0,
      heroXp: 25000,
      featuredHeroStickerIndex: 7,
      featuredHeroStickerQuality: 2,
      teamSlot: playerSlot,
      gamePlayerId: playerSlot,
      netWorthRank: 3,
      avgGpmX16: 9600,
      avgXpmX16: 10240,
      avgKillsX16: 96,
      avgAssistsX16: 128,
      avgDeathsX16: 48,
      bestGpmX16: 12800,
      bestXpmX16: 14336,
      bestKillsX16: 160,
      bestAssistsX16: 192,
      avgStatsCalibrated: true,
      stunDuration: 42.5,
      abilityUpgrades: [5000, 5001, 5002],
      graphHeroDamage: [0, 120, 480],
      graphNetWorth: [600, 1200, 2400],
      guildIds: [101, 202],
      levelUpTimes: [90, 210, 340],
      autoStyleCriteria: [{ nameToken: 7, value: 1.5 }],
      contractProgress: [
        {
          guildId: 101,
          eventId: 9,
          challengeInstanceId: 3,
          challengeParameter: 2,
          contractStars: 1,
          contractSlot: 0,
          completed: false,
        },
      ],
      eventData: [
        {
          eventId: 9,
          eventPoints: 400,
          challengeInstanceId: 3,
          challengeQuestId: 1,
          challengeQuestChallengeId: 2,
          challengeCompleted: true,
          challengeRankCompleted: 1,
          challengeRankPreviouslyCompleted: 0,
          eventOwned: true,
          periodicPointAdjustments: 10,
          activeSeasonId: 5,
          actionsGrantedCount: 3,
          periodicResourcesCount: 1,
        },
      ],
      inventorySnapshot: [
        {
          itemId: [1, 2, 3],
          gameTime: 601,
          kills: 2,
          deaths: 1,
          assists: 3,
          level: 12,
          lastHits: 55,
          denies: 4,
          flags: 0,
        },
      ],
      items: [{ itemId: 44, purchaseTime: 120 }],
      kills: [{ victimSlot: 3, count: 2 }],
      overworldRewards: { overworldId: 6, tokenCount: 2 },
      victoryPrediction: [
        {
          itemId: 9001,
          itemDefIndex: 12,
          startingValue: 5,
          isVictory: true,
        },
      ],
    };
  }

  const TEN_PLAYERS = Array.from({ length: 10 }, (_, i) =>
    fullMatchMetadataPlayer(i < 5 ? 2 : 3, i),
  );

  it("round-trips matchMetadataPlayers with every optional field set on all ten players", async () => {
    const written = { ...row(5), matchMetadataPlayers: TEN_PLAYERS };
    await store.putDerived(MATCH_ID, written);

    const composed = await store.getDerived(MATCH_ID);
    // The production door: applies matchMetadataPlayersSchema, so a field
    // the schema omits entirely — the zod-strips-what-it-does-not-name
    // trap — disappears HERE even though the raw jsonb still carries it.
    const players = readDerivedMatchMetadataPlayers(composed, MATCH_ID);

    expect(players).toHaveLength(10);
    for (const [index, player] of TEN_PLAYERS.entries()) {
      expect(players?.[index]).toEqual(player);
    }
  });

  it("keeps an absent matchMetadataPlayers stream absent — undefined, not []", async () => {
    await store.putDerived(MATCH_ID, row(6));

    const composed = await store.getDerived(MATCH_ID);
    expect(readDerivedMatchMetadataPlayers(composed, MATCH_ID)).toBeUndefined();
  });

  it("a legacy row with matchMetadataPlayers NULL is untouched — assertDerivedShape does not throw, other streams still read", async () => {
    // A row banked before this column existed: the column is NULL, and
    // that must read as "the parser predates this stream", never as
    // corruption or a fabricated empty answer.
    await db.insert(matchReplayDerived).values({
      matchId: MATCH_ID,
      raw: {},
      positions: [{ timeSeconds: 0, heroId: 8, x: 1, y: 2 }],
      creepDeaths: [],
      // matchMetadataPlayers intentionally omitted — the column stays NULL.
    });

    const composed = await store.getDerived(MATCH_ID);
    expect(() => assertDerivedShape(composed, MATCH_ID)).not.toThrow();
    expect(readDerivedMatchMetadataPlayers(composed, MATCH_ID)).toBeUndefined();
    // The other streams on the same row still read — a legacy row is a
    // partial answer, never a corrupt one.
    expect(
      (composed as { positions?: unknown[] } | undefined)?.positions,
    ).toEqual([{ timeSeconds: 0, heroId: 8, x: 1, y: 2 }]);
  });

  // Phase 1.5, 01.5-04 (D-02). The dynamic game-events key bag, on
  // matchMetadataPlayers's own three-case terms above: a populated round
  // trip, an absent stream reading undefined, and a legacy NULL row left
  // untouched.
  const SAMPLE_GAME_EVENTS = [
    {
      timeSeconds: 612.5,
      clockSeconds: 612,
      name: "dota_chase_hero",
      keys: { target1playerid: 3, target2playerid: 7 },
    },
    {
      timeSeconds: 700.1,
      clockSeconds: 700,
      name: "dota_player_gained_level",
      keys: { level: true, extra: "unnamed_key" },
    },
  ];

  it("round-trips gameEvents with a populated dynamic key bag surviving the read", async () => {
    const written = { ...row(7), gameEvents: SAMPLE_GAME_EVENTS };
    await store.putDerived(MATCH_ID, written);

    const composed = await store.getDerived(MATCH_ID);
    // The production door: applies gameEventsSchema (z.record), so a key
    // NAME the schema does not enumerate (there is nothing to enumerate —
    // that is the whole point) survives here, unlike a fixed z.object
    // shape, which would silently strip every key it does not name.
    const events = readDerivedGameEvents(composed, MATCH_ID);

    expect(events).toHaveLength(2);
    expect(events).toEqual(SAMPLE_GAME_EVENTS);
  });

  it("keeps an absent gameEvents stream absent — undefined, not []", async () => {
    await store.putDerived(MATCH_ID, row(8));

    const composed = await store.getDerived(MATCH_ID);
    expect(readDerivedGameEvents(composed, MATCH_ID)).toBeUndefined();
  });

  it("a legacy row with gameEvents NULL is untouched — assertDerivedShape does not throw, other streams still read", async () => {
    // A row banked before this column existed: the column is NULL, and
    // that must read as "the parser predates this stream", never as
    // corruption or a fabricated empty answer.
    await db.insert(matchReplayDerived).values({
      matchId: MATCH_ID,
      raw: {},
      positions: [{ timeSeconds: 0, heroId: 8, x: 1, y: 2 }],
      creepDeaths: [],
      // gameEvents intentionally omitted — the column stays NULL.
    });

    const composed = await store.getDerived(MATCH_ID);
    expect(() => assertDerivedShape(composed, MATCH_ID)).not.toThrow();
    expect(readDerivedGameEvents(composed, MATCH_ID)).toBeUndefined();
    // The other streams on the same row still read — a legacy row is a
    // partial answer, never a corrupt one.
    expect(
      (composed as { positions?: unknown[] } | undefined)?.positions,
    ).toEqual([{ timeSeconds: 0, heroId: 8, x: 1, y: 2 }]);
  });
});
