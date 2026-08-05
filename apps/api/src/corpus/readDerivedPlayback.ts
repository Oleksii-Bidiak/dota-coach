import {
  mapReplayDerived,
  type DerivedCreepDeath,
  type Match,
  type MatchPlayback,
} from "@dotacoach/core";
import { z } from "zod";

/**
 * The edge for our own parser's output (SPEC-0037 ⚠ Q2).
 *
 * `packages/core` carries no runtime dependencies, so the mapper there takes a
 * typed input and this module is where an untyped jsonb row becomes that type.
 * The stored payload is ours rather than a vendor's, but it still crossed a
 * database and a schema migration to get here, and "we wrote it" is not the
 * same as "it is the shape we think".
 *
 * The roster comes from the cached match, not from the replay: a `.dem`
 * identifies heroes, and only the match payload knows the people behind them.
 */

const derivedSchema = z.object({
  positions: z.array(
    z.object({
      timeSeconds: z.number(),
      heroId: z.number(),
      x: z.number(),
      y: z.number(),
    }),
  ),
});

const creepDeathsSchema = z.object({
  creepDeaths: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        target: z.string(),
        attackerHeroId: z.number(),
        attackerIsIllusion: z.boolean(),
        isDeny: z.boolean(),
        value: z.number(),
        lastHits: z.number(),
        eventLocation: z.number(),
        neutralCampType: z.number(),
        // Optional, and listed rather than left out: a zod object STRIPS keys
        // it does not name, so omitting this would silently discard the one
        // field that says a hero's own unit made the kill while the hero was
        // somewhere else.
        attackerUnit: z.string().optional(),
      }),
    )
    .optional(),
});

export class DerivedReplayShapeError extends Error {
  constructor(matchId: number, detail: string) {
    super(
      `derived replay for match ${matchId} has an unexpected shape: ${detail}`,
    );
    this.name = "DerivedReplayShapeError";
  }
}

/**
 * Maps a stored `match_replay_derived` row into the same `MatchPlayback` the
 * playback mapper produces, so a detector cannot tell the sources apart.
 */
export function readDerivedPlayback(
  raw: unknown,
  match: Pick<Match, "matchId" | "durationSeconds" | "players">,
): MatchPlayback {
  const parsed = derivedSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(
      match.matchId,
      parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; "),
    );
  }
  return mapReplayDerived({
    matchId: match.matchId,
    durationSeconds: match.durationSeconds,
    derived: parsed.data,
    roster: match.players.map((player) => ({
      steamAccountId: player.steamAccountId,
      heroId: player.heroId,
      isRadiant: player.isRadiant,
    })),
  });
}

/**
 * The creep-death stream of a stored row (SPEC-0037 §F).
 *
 * Returns `undefined` for a row written before the parser read the combat log —
 * data, not error, the way an absent playback stream is. The re-acquisition
 * replaces those rows, and until it has, "this source does not carry it" is the
 * true thing to say.
 *
 * Separate from `readDerivedPlayback` because the two answer different
 * questions: that one produces the vendor-shaped `MatchPlayback` a detector
 * reads, while these events are raw parser output that no detector consumes yet
 * — the decode table is built from them, not a finding.
 */
export function readDerivedCreepDeaths(
  raw: unknown,
  matchId: number,
): DerivedCreepDeath[] | undefined {
  const parsed = creepDeathsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(
      matchId,
      parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; "),
    );
  }
  return parsed.data.creepDeaths;
}
