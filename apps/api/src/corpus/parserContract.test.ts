import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { Match } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import {
  readDerivedCreepDeaths,
  readDerivedPlayback,
} from "./readDerivedPlayback";
import {
  CREEP_DEATHS_UNAVAILABLE_PREFIX,
  OWNED_UNITS_PREFIX,
} from "./replayParse";

/**
 * The TypeScript half of the cross-language contract. The Go half is
 * `services/replay-parser/cmd/replay-parser/contract_test.go`, and both read
 * the SAME `services/replay-parser/contract.json` — which is the only reason
 * either is worth running. A field renamed on one side alone now fails on the
 * other, where before it compiled everywhere and was silently dropped by zod
 * into a corpus that cannot be re-acquired.
 *
 * These assertions are deliberately BEHAVIOURAL rather than introspective: a
 * test that read `schema.shape` would pin zod's internals, and what matters is
 * that a payload carrying exactly the contract's fields survives the real read
 * path with every field intact.
 */

interface StreamContract {
  goType: string;
  required: string[];
  optional: string[];
}

interface ParserContract {
  markers: { creepDeathsUnavailable: string; ownedUnits: string };
  streams: Record<string, StreamContract>;
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");

const contract = JSON.parse(
  readFileSync(join(repoRoot, "services/replay-parser/contract.json"), "utf8"),
) as ParserContract;

const match = {
  matchId: 8_845_485_881,
  durationSeconds: 2773,
  players: [{ steamAccountId: 1_088_267_496, heroId: 8, isRadiant: false }],
} as unknown as Pick<Match, "matchId" | "durationSeconds" | "players">;

/** A value for every field the contract names, typed as the read path expects. */
const sampleValues: Record<string, unknown> = {
  timeSeconds: 601,
  heroId: 8,
  x: 127.5,
  y: 186,
  clockSeconds: 601,
  target: "npc_dota_creep_goodguys_ranged",
  attackerHeroId: 8,
  attackerIsIllusion: false,
  isDeny: false,
  value: 44,
  lastHits: 37,
  eventLocation: 0,
  neutralCampType: 0,
  attackerUnit: "npc_dota_lone_druid_bear1",
  // The measured SPEC-0041 case: a hero killed by a team-2 mud golem, which is
  // Enchantress's dominated creep, so the killer resolves to HER.
  victimHeroId: 26,
  killerKind: "dominated-neutral",
  killerTeam: 2,
  killerUnit: "npc_dota_neutral_mud_golem",
  killerHeroId: 58,
};

function build(stream: StreamContract, fields: string[]): Record<string, unknown> {
  return Object.fromEntries(
    fields.map((field) => {
      expect(
        sampleValues,
        `contract names ${stream.goType}.${field} but this test has no value for it`,
      ).toHaveProperty(field);
      return [field, sampleValues[field]];
    }),
  );
}

describe("the parser contract", () => {
  it("names the same stdout markers the parser prints", () => {
    // The whole status protocol: "positions are sound, the creep stream is
    // withheld" travels as a stdout prefix because `go run` eats exit codes.
    // A stray character makes the caller ignore the line and bank a partial
    // parse as a complete one.
    expect(CREEP_DEATHS_UNAVAILABLE_PREFIX).toBe(
      contract.markers.creepDeathsUnavailable,
    );
    expect(OWNED_UNITS_PREFIX).toBe(contract.markers.ownedUnits);
  });

  it("carries every position field through the read path", () => {
    const stream = contract.streams.positionSample!;
    const positions = [build(stream, [...stream.required, ...stream.optional])];

    const playback = readDerivedPlayback({ positions }, match);

    expect(playback.players[0]?.positions).toEqual([
      { timeSeconds: 601, x: 127.5, y: 186 },
    ]);
  });

  it("carries every creep-death field through the read path, optional ones included", () => {
    // `attackerUnit` is the one that matters here and the reason the schema
    // lists it: a zod object STRIPS keys it does not name, so an optional field
    // left out of the schema disappears without an error anywhere.
    const stream = contract.streams.creepDeath!;
    const fields = [...stream.required, ...stream.optional];

    const events = readDerivedCreepDeaths(
      { positions: [], creepDeaths: [build(stream, fields)] },
      match.matchId,
    );

    expect(events).toHaveLength(1);
    for (const field of fields) {
      expect(events?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("carries every hero-death field through the read path", async () => {
    // `killerHeroId` is the field the whole spec exists for, and it is optional
    // — so it is exactly the one a zod object would strip without a word.
    const { readDerivedHeroDeaths } = await import("./readDerivedPlayback");
    const stream = contract.streams.heroDeath!;
    const fields = [...stream.required, ...stream.optional];

    const deaths = readDerivedHeroDeaths(
      { positions: [], heroDeaths: [build(stream, fields)] },
      match.matchId,
    );

    expect(deaths).toHaveLength(1);
    for (const field of fields) {
      expect(deaths?.[0]).toHaveProperty(field, sampleValues[field]);
    }
  });

  it("refuses a killer kind outside the closed set", async () => {
    // An unrecognised kind means the parser learned a class this reader does
    // not know. Banking it silently is how a corpus that cannot be re-acquired
    // ends up holding a value nothing can interpret.
    const { readDerivedHeroDeaths } = await import("./readDerivedPlayback");
    const stream = contract.streams.heroDeath!;
    const row = build(stream, stream.required);

    expect(() =>
      readDerivedHeroDeaths(
        { positions: [], heroDeaths: [{ ...row, killerKind: "roshan" }] },
        match.matchId,
      ),
    ).toThrow(/unexpected shape/);
  });

  it("refuses a creep death missing a required field", () => {
    // Required means required: a stream short of a field is a parser change
    // nobody declared, and banking it would put the gap in the corpus rather
    // than in the run log.
    const stream = contract.streams.creepDeath!;
    for (const omitted of stream.required) {
      const kept = stream.required.filter((field) => field !== omitted);
      expect(
        () =>
          readDerivedCreepDeaths(
            { positions: [], creepDeaths: [build(stream, kept)] },
            match.matchId,
          ),
        `dropping ${omitted} was accepted`,
      ).toThrow();
    }
  });

  it("refuses a malformed payload at WRITE time, not at read time", async () => {
    // The window this closes: `ReplayParser.parse` returns `unknown` and
    // `putDerived` took `unknown`, so a parser regression was banked silently
    // and surfaced one report at a time — months later, on rows whose replays
    // had expired and could not be re-acquired.
    const { createMemoryReplayStore } = await import("./replayStore");
    const store = createMemoryReplayStore([]);

    await expect(
      store.putDerived(8_925_566_573, { positions: [{ timeSeconds: "0:00" }] }),
    ).rejects.toThrow(/unexpected shape/);
    expect(store.derived.size).toBe(0);
  });

  it("accepts the shape the parser actually produces", async () => {
    const { createMemoryReplayStore } = await import("./replayStore");
    const store = createMemoryReplayStore([]);
    const positionStream = contract.streams.positionSample!;
    const creepStream = contract.streams.creepDeath!;

    await store.putDerived(8_925_566_573, {
      positions: [build(positionStream, positionStream.required)],
      creepDeaths: [
        build(creepStream, [...creepStream.required, ...creepStream.optional]),
      ],
    });

    expect(store.derived.size).toBe(1);
  });

  it("describes a wire big enough to be the real one", () => {
    // The same anti-vacuity guard the Go half and replayAcquisitionBoundary
    // carry: every assertion above passes trivially against an empty contract.
    const fields = Object.values(contract.streams).flatMap((stream) => [
      ...stream.required,
      ...stream.optional,
    ]);
    expect(Object.keys(contract.streams).length).toBe(4);
    expect(fields.length).toBeGreaterThanOrEqual(15);
  });
});
