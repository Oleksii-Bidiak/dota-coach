import {
  analyzeMatch,
  type Bracket,
  type HeroBenchmark,
  type Report,
} from "@dotacoach/core";
import {
  DotaClientError,
  mapStratzHeroBenchmark,
  mapStratzMatch,
  type DotaClient,
} from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";

/** Benchmarks refresh window (ADR-0006). Patch-aware keys come later. */
const BENCHMARK_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Why this match can't produce a report — maps to a 422 in the error envelope. */
export class ReportRequestError extends Error {
  constructor(
    readonly code:
      | "NOT_RANKED"
      | "PLAYER_NOT_IN_MATCH"
      | "BRACKET_UNRESOLVED"
      | "ROLE_UNRESOLVED",
    message: string,
  ) {
    super(message);
    this.name = "ReportRequestError";
  }
}

export interface ReportDeps {
  dotaClient: DotaClient;
  cache: VendorCache;
  /** For degradation warnings; fastify's request.log fits. */
  warn?: (message: string) => void;
}

/**
 * The v1a report pipeline: cached raw match → domain types → deterministic
 * analyzer. Benchmarks are best-effort — a vendor failure degrades the report
 * (comparisons omitted) instead of failing it (spec 0001).
 */
export async function generateReport(
  deps: ReportDeps,
  steamAccountId: number,
  matchId: number,
): Promise<Report> {
  let raw = await deps.cache.getMatch(matchId);
  if (raw === undefined) {
    raw = await deps.dotaClient.fetchMatchRaw(matchId);
    await deps.cache.putMatch(matchId, raw);
  }
  const match = mapStratzMatch(raw);

  if (match.isRanked === false) {
    throw new ReportRequestError(
      "NOT_RANKED",
      "Reports are ranked-only for now — pick a ranked match from the list",
    );
  }
  const player = match.players.find((p) => p.steamAccountId === steamAccountId);
  if (player === undefined) {
    throw new ReportRequestError(
      "PLAYER_NOT_IN_MATCH",
      `Steam account ${steamAccountId} did not play in match ${matchId}`,
    );
  }
  if (match.bracket === undefined) {
    throw new ReportRequestError(
      "BRACKET_UNRESOLVED",
      "This lobby has no average rank to benchmark against — pick another ranked match",
    );
  }
  if (player.role === undefined) {
    throw new ReportRequestError(
      "ROLE_UNRESOLVED",
      "The data source hasn't resolved positions for this match yet — try again in a few minutes or pick another match",
    );
  }

  const benchmark = await loadBenchmark(deps, player.heroId, match.bracket);
  return analyzeMatch({
    match,
    steamAccountId,
    bracket: match.bracket,
    role: player.role,
    benchmark,
  });
}

async function loadBenchmark(
  deps: ReportDeps,
  heroId: number,
  bracket: Bracket,
): Promise<HeroBenchmark | undefined> {
  try {
    let raw = await deps.cache.getBenchmark(
      heroId,
      bracket,
      BENCHMARK_MAX_AGE_MS,
    );
    if (raw === undefined) {
      raw = await deps.dotaClient.fetchHeroBenchmarkRaw(heroId, bracket);
      await deps.cache.putBenchmark(heroId, bracket, raw);
    }
    return mapStratzHeroBenchmark(raw, heroId, bracket);
  } catch (error) {
    if (error instanceof DotaClientError) {
      deps.warn?.(
        `benchmark unavailable for hero ${heroId} / ${bracket}: ${error.message} — report degrades to match-local evidence`,
      );
      return undefined;
    }
    throw error;
  }
}
