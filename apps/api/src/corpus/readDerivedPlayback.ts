import {
  mapReplayDerived,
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
