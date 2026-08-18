import { bracketFromRankTier, type MatchSummary } from "@dotacoach/core";
import { DotaClientError, mapStratzMatchFacts } from "@dotacoach/dota-client";

import type { ReportDeps } from "./deps";

/**
 * SPEC-0076 (ADR-0023 stage A): the matches list must not die with a vendor.
 * Live first; on any vendor failure that is not an answer about the account,
 * the stored history window (`player_match_summaries`, SPEC-0002) serves the
 * list instead. `source` tells the caller which one it got — the surface owes
 * the user that honesty.
 */
export interface MatchListResult {
  matches: MatchSummary[];
  source: "live" | "cache";
}

export async function serveRecentMatches(
  deps: Pick<ReportDeps, "dotaClient" | "cache">,
  steamAccountId: number,
  limit: number,
  warn: (message: string) => void,
): Promise<MatchListResult> {
  let vendorError: unknown;
  try {
    const matches = await deps.dotaClient.fetchRecentRankedMatches(
      steamAccountId,
      limit,
    );
    return { matches, source: "live" };
  } catch (error) {
    // NOT_FOUND is an answer about the account (profile not public / unknown
    // id), not an outage — masking it with stored rows would hide the
    // «Expose Public Match Data» fix from exactly the user who needs it.
    if (error instanceof DotaClientError && error.code === "NOT_FOUND") {
      throw error;
    }
    vendorError = error;
  }

  const rows = await deps.cache.getPlayerSummaries(steamAccountId, limit);
  if (rows.length === 0) throw vendorError;
  warn(
    `match list vendor failed (${
      vendorError instanceof Error ? vendorError.message : String(vendorError)
    }) — serving the stored window (SPEC-0076)`,
  );
  return { matches: rows.map(summaryFromStoredRow), source: "cache" };
}

/**
 * A stored history row through the existing vendor edge (`mapStratzMatchFacts`
 * validates and maps; raw jsonb never leaks) into the picker's summary shape.
 * Same optional role/bracket honesty as the live path: absent = dropped from
 * the row, never guessed.
 */
function summaryFromStoredRow(raw: unknown): MatchSummary {
  const facts = mapStratzMatchFacts(raw);
  const bracket = bracketFromRankTier(facts.lobbyAverageRank);
  return {
    matchId: facts.matchId,
    heroId: facts.heroId,
    won: facts.won,
    durationSeconds: facts.durationSeconds,
    startDateTime: facts.startDateTime,
    kills: facts.kills,
    deaths: facts.deaths,
    assists: facts.assists,
    ...(facts.role === undefined ? {} : { role: facts.role }),
    ...(bracket === undefined ? {} : { bracket }),
  };
}
