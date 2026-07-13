import {
  analyzeMatch,
  bracketPairUp,
  sanitizeReportLessons,
  verifyNarrativeGrounded,
  type Bracket,
  type HeroBenchmark,
  type LessonGateViolation,
  type LlmCoach,
  type Match,
  type NarrativeRequest,
  type Report,
} from "@dotacoach/core";
import {
  DotaClientError,
  mapStratzHeroBenchmark,
  mapStratzMatch,
  type DotaClient,
} from "@dotacoach/dota-client";

import type { ReportDeps } from "./deps";
import { trackLatestFocus } from "./progressService";

export type { ReportDeps };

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

export interface GenerateReportOptions {
  /**
   * Re-run the pipeline and store a NEW row instead of serving the stored one.
   * Both rows stay readable — the history of what the user actually saw.
   */
  regenerate?: boolean;
}

/**
 * The report pipeline: stored report (cache semantics, 0 LLM calls) or cached
 * raw match → domain types → deterministic analyzer → focus follow-through →
 * persisted row. Benchmarks and progress are best-effort — a failure in either
 * degrades the report (comparisons/progress omitted) instead of failing it
 * (spec 0001).
 *
 * A served report is user data (SPEC-0006): the LLM narrative is
 * non-deterministic, so what the user saw is stored, never silently
 * regenerated.
 */
export async function generateReport(
  deps: ReportDeps,
  steamAccountId: number,
  matchId: number,
  options: GenerateReportOptions = {},
): Promise<Report> {
  if (options.regenerate !== true) {
    const stored = await deps.reports.getLatestForMatch(
      steamAccountId,
      matchId,
    );
    if (stored !== undefined) return stored.report;
  }

  let raw = await deps.cache.getMatch(matchId);
  if (raw === undefined) {
    raw = await deps.dotaClient.fetchMatchRaw(matchId);
    await deps.cache.putMatch(matchId, raw);
  }
  const match = mapStratzMatch(raw);
  const benchmark = await loadBenchmarkForPlayer(deps, match, steamAccountId);
  const higherBenchmark = await loadHigherBenchmarkForPlayer(
    deps,
    match,
    steamAccountId,
  );
  const report = await composeReport({
    match,
    steamAccountId,
    benchmark,
    higherBenchmark,
    llm: deps.llm,
    warn: deps.warn,
  });

  const served: Report = {
    ...report,
    focusProgress: await loadFocusProgress(deps, steamAccountId, matchId),
  };
  const stored = await deps.reports.insert(steamAccountId, matchId, served);
  return stored.report;
}

/**
 * The "минулий фокус" block (SPEC-0006): follow-through on the focus set by the
 * newest report about an EARLIER match, over the games played since it. Any
 * failure here costs the block, never the report — the coaching the user came
 * for does not depend on the progress plumbing.
 */
async function loadFocusProgress(
  deps: ReportDeps,
  steamAccountId: number,
  matchId: number,
): Promise<Report["focusProgress"]> {
  try {
    return await trackLatestFocus(deps, steamAccountId, {
      beforeMatchId: matchId,
    });
  } catch (error) {
    deps.warn?.(
      `focus progress unavailable (${(error as Error).message}) — report ships without the progress block`,
    );
    return undefined;
  }
}

export interface ComposeReportInput {
  match: Match;
  steamAccountId: number;
  benchmark?: HeroBenchmark;
  /** One bracket pair up (SPEC-0005 §3); absent = top pair or unavailable. */
  higherBenchmark?: HeroBenchmark;
  llm?: LlmCoach;
  warn?: (message: string) => void;
  /**
   * Fires when the lesson gate degraded the report (SPEC-0003). Production
   * only warns (a report never fails); the eval harness passes this to turn
   * the same degradation into a hard failure — a violating detector must
   * fail `pnpm eval`, not silently ship a quieter report.
   */
  onLessonGateViolations?: (violations: LessonGateViolation[]) => void;
}

/**
 * Everything after data fetching: eligibility checks → deterministic analyzer
 * → optional LLM phrasing behind the groundedness gate. The eval harness
 * calls THIS function over frozen payloads (parity rule, ADR-0004) — keep the
 * fetch/cache concerns out of it.
 */
export async function composeReport(
  input: ComposeReportInput,
): Promise<Report> {
  const {
    match,
    steamAccountId,
    benchmark,
    higherBenchmark,
    llm,
    warn,
    onLessonGateViolations,
  } = input;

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
      `Steam account ${steamAccountId} did not play in match ${match.matchId}`,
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

  const analyzed = analyzeMatch({
    match,
    steamAccountId,
    bracket: match.bracket,
    role: player.role,
    benchmark,
    higherBenchmark,
  });
  // «Урок або мовчання» in production (SPEC-0003, founder decision
  // 2026-07-12): a gate violation is a code bug — degrade the insight to a
  // fact-only observation and warn loudly rather than fail the report or
  // ship an unbacked prescription.
  const { report, violations } = sanitizeReportLessons(analyzed);
  if (violations.length > 0) {
    warn?.(
      `Lesson gate violations degraded to observations (fix the emitting detector): ${violations
        .map((v) => v.detail)
        .join("; ")}`,
    );
    onLessonGateViolations?.(violations);
  }
  return applyLlmNarrative(report, llm, warn);
}

/**
 * LLM phrasing behind the groundedness gate (ADR-0004): an ungrounded
 * narrative or any provider failure degrades to the deterministic template —
 * a report never fails, and never ships an unverified LLM claim.
 */
async function applyLlmNarrative(
  report: Report,
  llm: LlmCoach | undefined,
  warn: ((message: string) => void) | undefined,
): Promise<Report> {
  if (llm === undefined) return report;
  const request: NarrativeRequest = {
    role: report.role,
    bracket: report.bracket,
    insights: report.insights,
    focus: report.focus,
  };
  try {
    const narrative = await llm.phraseNarrative(request);
    const gate = verifyNarrativeGrounded(narrative, request);
    if (!gate.grounded) {
      warn?.(
        `LLM narrative rejected by the groundedness gate (${gate.violations
          .map((v) => v.detail)
          .join("; ")}) — shipping the template narrative`,
      );
      return report;
    }
    return { ...report, narrative: narrative.trim(), narrativeSource: "llm" };
  } catch (error) {
    warn?.(
      `LLM narrative unavailable (${(error as Error).message}) — shipping the template narrative`,
    );
    return report;
  }
}

/** Benchmarks need the player's hero + lobby bracket; when either is missing composeReport raises the real error. */
async function loadBenchmarkForPlayer(
  deps: ReportDeps,
  match: Match,
  steamAccountId: number,
): Promise<HeroBenchmark | undefined> {
  const player = match.players.find((p) => p.steamAccountId === steamAccountId);
  if (player === undefined || match.bracket === undefined) return undefined;
  return loadBenchmark(deps, player.heroId, match.bracket);
}

/**
 * One bracket pair up for the §3 comparison lesson (SPEC-0005). Same
 * cache-first path as the own-pair benchmark (keyed by the pair-up bracket),
 * loaded sequentially AFTER it — never burst-parallel against the free API.
 * Absent for top-pair players (bracketPairUp → undefined) and on any vendor
 * failure: the lesson source then stays silent.
 */
async function loadHigherBenchmarkForPlayer(
  deps: ReportDeps,
  match: Match,
  steamAccountId: number,
): Promise<HeroBenchmark | undefined> {
  const player = match.players.find((p) => p.steamAccountId === steamAccountId);
  if (player === undefined || match.bracket === undefined) return undefined;
  const higher = bracketPairUp(match.bracket);
  if (higher === undefined) return undefined;
  return loadBenchmark(deps, player.heroId, higher);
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
