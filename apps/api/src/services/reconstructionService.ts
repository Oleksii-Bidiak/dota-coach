import {
  buildEpisodeReconstructions,
  type EpisodeReconstruction,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import { ACTIVATABLE_ITEMS } from "../corpus/activatableItems";
import { episodesForMatch, playerEpisodes } from "../corpus/episodeFacts";
import type { ReportDeps } from "./deps";
import { loadParsedReplay, loadPlayback } from "./reportService";

/**
 * Episode reconstructions (SPEC-0072 §B) — a report companion with the
 * freeze-frames' hard contract inherited: ZERO vendor calls. The match comes
 * from the Postgres cache only, positions from `match_playback` /
 * `match_replay_derived` only; absence of any of them is a `coverage`
 * answer, never a fetch.
 */

export type ReconstructionCoverage = "ok" | "no-positions" | "no-match";

export interface ReconstructionResult {
  coverage: ReconstructionCoverage;
  episodes: EpisodeReconstruction[];
}

export async function buildReconstructionForMatch(
  deps: ReportDeps,
  steamAccountId: number,
  matchId: number,
): Promise<ReconstructionResult> {
  const none = (coverage: ReconstructionCoverage): ReconstructionResult => ({
    coverage,
    episodes: [],
  });

  // Cache only — reconstructions accompany a report, and a report already
  // cached the match. A missing row means «no report was ever built here».
  const rawMatch = await deps.cache.getMatch(matchId);
  if (rawMatch === undefined) return none("no-match");
  const match = mapStratzMatch(rawMatch);
  const self = match.players.find(
    (player) => player.steamAccountId === steamAccountId,
  );
  if (self === undefined) return none("no-match");

  const playback = await loadPlayback(deps, matchId);
  const parsedReplay = await loadParsedReplay(deps, match);

  // The SAME assembly the report used (SPEC-0070's `composeReport` call), so
  // a card and its reconstruction can never disagree about which deaths
  // exist — the SPEC-0039/0043 connectedness lesson.
  const episodes = playerEpisodes(
    episodesForMatch({
      match,
      ...(playback === undefined ? {} : { playback }),
      ...(parsedReplay === undefined ? {} : { parsedReplay }),
      activatableItems: ACTIVATABLE_ITEMS,
    }),
    self.heroId,
  );
  // `undefined` covers both «no position source» and the rare «positions but
  // no death anchor anywhere» — either way there is nothing to reconstruct
  // and the closed coverage union names the dominant cause.
  if (episodes === undefined) return none("no-positions");

  // The parse's own playback wins where a match has both — the exact
  // preference `episodesForMatch` applies internally, repeated here because
  // the reconstruction needs the STREAMS, not just the episodes.
  const positions = parsedReplay?.playback ?? playback;
  // Unreachable when episodes exist (the same formula decided that above);
  // kept because the type cannot see across the function boundary.
  if (positions === undefined) return none("no-positions");

  return {
    coverage: "ok",
    episodes: buildEpisodeReconstructions(positions, self.heroId, episodes),
  };
}
