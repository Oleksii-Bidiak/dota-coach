import {
  analyzeMatch,
  attachPlayerStory,
  classifyStoryClaims,
  renderStoryEngagement,
  selectClaimEvidence,
  bracketPairUp,
  isStructuredReport,
  narratableInsights,
  renderStructuredReport,
  sanitizeReportLessons,
  stripRenderRefs,
  structureReport,
  verifyNarrativeGrounded,
  type Bracket,
  type HeroBenchmark,
  type LessonGateViolation,
  type LlmCoach,
  type Locale,
  type Match,
  type MatchPlayback,
  type NarrativeRequest,
  type ParsedReplay,
  type Report,
  type Role,
} from "@dotacoach/core";
import {
  DotaClientError,
  mapStratzHeroBenchmark,
  mapStratzMatch,
  mapStratzPlayback,
} from "@dotacoach/dota-client";

import { readParsedReplay } from "../corpus/readDerivedPlayback";
import { ACTIVATABLE_ITEMS } from "../corpus/activatableItems";
import { episodesForMatch, playerEpisodes } from "../corpus/episodeFacts";
import type { StoredReportPayload } from "../reports/reportStore";
import type { ReportDeps } from "./deps";
import { trackLatestFocus } from "./progressService";

export type { ReportDeps };

/** Benchmarks refresh window (ADR-0006). Patch-aware keys come later. */
const BENCHMARK_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Why this match can't produce a report — maps to a 422 in the error envelope. */
export class ReportRequestError extends Error {
  constructor(
    // `BRACKET_UNRESOLVED` was removed by SPEC-0054: an unresolved bracket is
    // no longer a reason to refuse a report, and no other condition raised it.
    readonly code: "NOT_RANKED" | "PLAYER_NOT_IN_MATCH" | "ROLE_UNRESOLVED",
    message: string,
  ) {
    super(message);
    this.name = "ReportRequestError";
  }
}

/**
 * User-visible request-error messages, both locales (SPEC-0007). API-owned
 * text stays in the api — core's catalogs cover analysis output only.
 */
const REPORT_ERROR_MESSAGES: Record<
  Locale,
  {
    notRanked: string;
    playerNotInMatch: (steamAccountId: number, matchId: number) => string;
    roleUnresolved: string;
  }
> = {
  en: {
    notRanked:
      "Reports are ranked-only for now — pick a ranked match from the list",
    playerNotInMatch: (steamAccountId, matchId) =>
      `Steam account ${steamAccountId} did not play in match ${matchId}`,
    roleUnresolved:
      "The data source hasn't resolved positions for this match yet — try again in a few minutes or pick another match",
  },
  uk: {
    notRanked:
      "Звіти поки що лише для ранкед-ігор — вибери ранкед-матч зі списку",
    playerNotInMatch: (steamAccountId, matchId) =>
      `Steam-акаунт ${steamAccountId} не грав у матчі ${matchId}`,
    roleUnresolved:
      "Джерело даних ще не визначило позиції для цього матчу — спробуй за кілька хвилин або вибери інший матч",
  },
};

export interface GenerateReportOptions {
  /**
   * Re-run the pipeline and store a NEW row instead of serving the stored one.
   * Both rows stay readable — the history of what the user actually saw.
   */
  regenerate?: boolean;
  /**
   * Language for a NEWLY generated report (SPEC-0007). The stored-report
   * lookup deliberately ignores it: a stored report is what the user saw and
   * is served as-is (`report.locale` says what it is); `regenerate` is the
   * way to get the other language. Never spends an LLM call over a language
   * mismatch. Defaults to "en" like core; routes pass the product default.
   */
  locale?: Locale;
  /**
   * The player's story (SPEC-0018) — used only when a report is actually
   * GENERATED; a stored report is served as-is with whatever story it was
   * generated with (SPEC-0006), so `regenerate` is the way to attach one to
   * a match that already has a report.
   */
  playerStory?: string;
}

export interface ServedReport {
  report: Report;
  /** True when an already-stored row was served (a re-view, 0 LLM calls). */
  stored: boolean;
  /**
   * Present only when this request SENT a story: whether that story rides
   * the served report verbatim. False means the late-story drop happened —
   * the stored row won (SPEC-0006) and the sent story is not in what the
   * user sees; `regenerate` is the escape hatch (SPEC-0018 amendment
   * 2026-08-03). A story-less request leaves it undefined so an ordinary
   * re-view is not misread as a drop.
   */
  storyAttached?: boolean;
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
 * regenerated. The stored/generated distinction is returned so the route can
 * log an honest `report_generated` event (SPEC-0008).
 */
export async function generateReport(
  deps: ReportDeps,
  steamAccountId: number,
  matchId: number,
  options: GenerateReportOptions = {},
): Promise<ServedReport> {
  if (options.regenerate !== true) {
    const stored = await deps.reports.getLatestForMatch(
      steamAccountId,
      matchId,
    );
    if (stored !== undefined) {
      // SPEC-0031: a structured row renders in the REQUESTED locale — the
      // wrong-language edge is gone for new reports, 0 LLM calls. Legacy
      // rendered rows are served exactly as they were shown (regenerate
      // remains their path to the other language).
      const report = renderStoredReportOutward(
        stored.report,
        options.locale ?? "en",
      );
      return {
        report,
        stored: true,
        storyAttached: storyAttached(report, options.playerStory),
      };
    }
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
  // Hoisted out of the compose call: the story-engagement selector needs to
  // know whether this match HAS playback, and «0 rotation deaths» versus
  // «nothing was judged» are different sentences (SPEC-0032 §Errors).
  const playback = await loadPlayback(deps, matchId);
  const report = await composeReport({
    match,
    steamAccountId,
    benchmark,
    higherBenchmark,
    llm: deps.llm,
    warn: deps.warn,
    locale: options.locale,
    playback,
    parsedReplay: await loadParsedReplay(deps, match),
    playerStory: options.playerStory,
  });

  // The SPEC-0032 block is already on `report`: `composeReport` engages the
  // story, so this path and every offline harness share one implementation.
  const served: Report = {
    ...report,
    focusProgress: await loadFocusProgress(
      deps,
      steamAccountId,
      matchId,
      options.locale ?? "en",
    ),
  };
  // SPEC-0031: persistence stores the STRUCTURE (refs, numbers, frozen LLM
  // prose); the outward report is the rendered one, refs stripped so the
  // served shape is unchanged from before the refactor.
  await deps.reports.insert(steamAccountId, matchId, structureReport(served));
  const outward = outwardShape(served);
  return {
    report: outward,
    stored: false,
    storyAttached: storyAttached(outward, options.playerStory),
  };
}

/**
 * What actually goes on the wire: the rendered report with the two internal
 * plumbing fields removed.
 *
 * `refs` is SPEC-0031's render-at-display machinery. `measuredFacts` is
 * SPEC-0032's cap-independent facts, and it is deliberately server-side only:
 * it carries numbers that did NOT survive the 7-insight display cap, and the
 * cap is a product decision about what a reader should be shown. Handing a
 * renderer the pre-cap set is how a client comes to recite the stats this
 * product exists not to recite. Everything downstream that needs the facts —
 * the story block — is computed here, before this point.
 *
 * It stays in the STORED row (a lossless structure is a core invariant) and in
 * the GDPR export, which ships what we hold rather than what we displayed.
 */
function outwardShape(report: Report): Report {
  const { measuredFacts, ...rest } = stripRenderRefs(report);
  void measuredFacts;
  return rest;
}

/**
 * A stored row rendered for the wire — the report path's stored branch and
 * the room's attached-report door (SPEC-0073) share this one implementation,
 * so a room tab can never disagree with what POST /api/reports would serve.
 * 0 LLM and 0 vendor calls by construction: everything comes off the row.
 */
export function renderStoredReportOutward(
  payload: StoredReportPayload,
  locale: Locale,
): Report {
  return isStructuredReport(payload)
    ? outwardShape(renderStructuredReport(payload, locale))
    : payload;
}

/**
 * Did the story THIS request sent ride the served report verbatim?
 * Undefined when no story was sent — the field must never make an ordinary
 * story-less re-view look like a drop. On the stored branch a re-send of
 * the exact story the row was generated with counts as attached (the user
 * sees their words), while any other late story is the SPEC-0006 drop.
 */
function storyAttached(
  report: Report,
  sent: string | undefined,
): boolean | undefined {
  return sent === undefined ? undefined : report.playerStory === sent;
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
  locale: Locale,
): Promise<Report["focusProgress"]> {
  try {
    return await trackLatestFocus(deps, steamAccountId, {
      beforeMatchId: matchId,
      locale,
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
  /** Language of every rendered string (SPEC-0007); absent = "en". */
  locale?: Locale;
  /**
   * Fires when the lesson gate degraded the report (SPEC-0003). Production
   * only warns (a report never fails); the eval harness passes this to turn
   * the same degradation into a hard failure — a violating detector must
   * fail `pnpm eval`, not silently ship a quieter report.
   */
  onLessonGateViolations?: (violations: LessonGateViolation[]) => void;
  /**
   * Captured tier-3 playback (SPEC-0028), read from `match_playback` only —
   * never fetched here. Absent (the eval harness, every non-corpus match) ⇒
   * the report is byte-identical to the pre-playback pipeline.
   */
  playback?: MatchPlayback;
  /**
   * Our own parse of the replay (SPEC-0039), read from
   * `match_replay_derived` only — never parsed here. Absent (the eval
   * harness, every match without a replay) ⇒ the report is byte-identical to
   * the pre-parser pipeline.
   */
  parsedReplay?: ParsedReplay;
  /**
   * The player's story (SPEC-0018): presentation context only. The analyzer
   * and the narrator never see it — it is attached AFTER the narrative is
   * resolved (acknowledgment + `report.playerStory`). Absent ⇒
   * byte-identical pipeline.
   */
  playerStory?: string;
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
  const locale = input.locale ?? "en";
  const errors = REPORT_ERROR_MESSAGES[locale];

  if (match.isRanked === false) {
    throw new ReportRequestError("NOT_RANKED", errors.notRanked);
  }
  const player = match.players.find((p) => p.steamAccountId === steamAccountId);
  if (player === undefined) {
    throw new ReportRequestError(
      "PLAYER_NOT_IN_MATCH",
      errors.playerNotInMatch(steamAccountId, match.matchId),
    );
  }
  // An unresolved bracket is NOT a refusal (SPEC-0054): the report composes
  // without its comparison half. Both benchmark loaders already return
  // undefined for this match, so nothing bracket-keyed reaches the analyzer
  // and no neighbouring bracket is substituted anywhere.

  if (player.role === undefined) {
    throw new ReportRequestError("ROLE_UNRESOLVED", errors.roleUnresolved);
  }

  // The player's death episodes (SPEC-0070), from the SAME sources this
  // function already received — computed here so the live path and the eval/
  // measurement harness (both call composeReport) share one assembly, per the
  // SPEC-0039/0043 connectedness lesson. Absent sources ⇒ absent episodes ⇒
  // the analyzer's pre-episode pipeline, byte for byte.
  const episodes = playerEpisodes(
    episodesForMatch({
      match,
      ...(input.playback === undefined ? {} : { playback: input.playback }),
      ...(input.parsedReplay === undefined
        ? {}
        : { parsedReplay: input.parsedReplay }),
      activatableItems: ACTIVATABLE_ITEMS,
    }),
    player.heroId,
  );

  const analyzed = analyzeMatch({
    match,
    steamAccountId,
    bracket: match.bracket,
    role: player.role,
    benchmark,
    higherBenchmark,
    locale,
    playback: input.playback,
    parsedReplay: input.parsedReplay,
    ...(episodes === undefined ? {} : { episodes }),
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
  // Story LAST (SPEC-0018 D1/D2): the narrator phrased a story-free request,
  // so the story can neither be adopted nor verdicted; the acknowledgment
  // lands on whichever narrative (LLM or template) survived.
  const served = attachPlayerStory(
    await applyLlmNarrative(report, llm, warn),
    input.playerStory,
  );
  return engageStory(served, locale);
}

/**
 * SPEC-0032: the story is engaged HERE, at the presentation seam, and never
 * earlier — the analyzer must not see it (SPEC-0018 §Scope, and the reason is
 * measured: a model handed the story authored verdicts on 6 of 12 narratives).
 * Classification is deterministic, selection points at numbers the report
 * already computed, and an untagged story yields no block at all.
 *
 * It lives inside `composeReport` rather than in `generateReport` so the LIVE
 * path and every offline harness go through one implementation — the rule
 * SPEC-0043 §D settled after a divergence of exactly this shape. It was in
 * `generateReport` until wave E3, which made the eval acceptance for this spec
 * unwritable: the harness composes reports directly and would have had to
 * re-derive the seam to assert anything about it.
 */
function engageStory(report: Report, locale: Locale): Report {
  const claimTags = classifyStoryClaims(report.playerStory);
  if (claimTags.length === 0) return report;
  const selected = selectClaimEvidence({
    tags: claimTags,
    insights: report.insights,
    // C1's answer depends on the role: a support's creep score is not a
    // verdict on their lane, so the selector says which fact is missing rather
    // than reaching for the weakest number it can find.
    role: report.role,
    // Cap-independent facts from the analyzer, NOT the display list:
    // `report.insights` is trimmed to seven and would answer «did this
    // survive» instead of «what did we measure».
    measuredFacts: report.measuredFacts ?? {},
  });
  // Rendered for THIS request; `structureReport` strips the text again before
  // the row is stored, so the stored shape stays locale-free.
  const engagement = renderStoryEngagement(selected, locale);
  return engagement === undefined
    ? report
    : { ...report, storyEngagement: engagement };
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
    locale: report.locale,
    insights: narratableInsights(report.insights),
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

/**
 * Captured playback for the tier-3 detectors (SPEC-0028). Best-effort and
 * strictly read-only: no row, no store, or an unmappable payload all mean
 * `undefined` — the report then ships without tier-3 findings, never fails,
 * and never spends a vendor call.
 */
export async function loadPlayback(
  deps: ReportDeps,
  matchId: number,
): Promise<MatchPlayback | undefined> {
  if (deps.playback === undefined) return undefined;
  try {
    const raw = await deps.playback.getPlayback(matchId);
    return raw === undefined ? undefined : mapStratzPlayback(raw);
  } catch (error) {
    deps.warn?.(
      `playback unavailable for match ${matchId} (${(error as Error).message}) — report ships without tier-3 findings`,
    );
    return undefined;
  }
}

/**
 * Our own parse of this replay (SPEC-0039), for the streams no vendor
 * carries — denies, and the unit Valve's own combat log names.
 *
 * Same best-effort contract as `loadPlayback` and for the same reason: no
 * row, no store, or an unreadable payload all mean `undefined`, the report
 * then ships without the duel finding, never fails, and spends no vendor
 * call. A row whose parse WITHHELD the creep stream
 * (`creepDeathsUnavailable`) reads as absent here — which is exactly true:
 * this source does not carry it for that match.
 *
 * Deliberately NOT wired into `loadPlayback`: which source wins where a match
 * has both is an ADR-sized question worth 23 matches, and pointing a
 * production path at `mapReplayDerived` would walk into the fabricated-zeros
 * hazard `replayDerived.ts` documents for `findSpaceCreationRuns`. The parse
 * enters as its own input instead.
 */
export async function loadParsedReplay(
  deps: ReportDeps,
  match: Match,
): Promise<ParsedReplay | undefined> {
  if (deps.replays === undefined) return undefined;
  try {
    const raw = await deps.replays.getDerived(match.matchId);
    if (raw === undefined) return undefined;
    // The narrowing and the absence rules live in ONE shared function
    // (SPEC-0043 §D): the measurement harness reads the same rows through the
    // same door, so the two can no longer disagree about what a row carries.
    return readParsedReplay(raw, match);
  } catch (error) {
    deps.warn?.(
      `parsed replay unavailable for match ${match.matchId} ` +
        `(${(error as Error).message}) — report ships without it`,
    );
    return undefined;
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
  return loadBenchmark(deps, player.heroId, match.bracket, player.role);
}

/**
 * One bracket pair up for the §3 comparison lesson (SPEC-0005). Same
 * cache-first path as the own-pair benchmark (keyed by the pair-up bracket),
 * loaded sequentially AFTER it — never burst-parallel against the free API.
 * Absent for top-pair players (bracketPairUp → undefined) and on any vendor
 * failure: the lesson source then stays silent.
 *
 * Resolved against the SAME role as the own-pair benchmark: §3 compares two
 * populations and they have to be the same kind of population (SPEC-0009 §E).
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
  return loadBenchmark(deps, player.heroId, higher, player.role);
}

/**
 * Cache-first, then vendor. `role` selects which series the CACHED payload is
 * read as (SPEC-0009) — it is not part of the cache key, because one payload
 * carries every position plus the pooled series. So a role change costs no
 * extra call, and the cache stays keyed by (hero, bracket).
 */
async function loadBenchmark(
  deps: ReportDeps,
  heroId: number,
  bracket: Bracket,
  role: Role | undefined,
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
    return mapStratzHeroBenchmark(raw, heroId, bracket, role);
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
