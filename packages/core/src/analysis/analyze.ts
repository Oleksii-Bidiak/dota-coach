import type { Match, PlayerPerformance } from "../domain/match";
import type { MatchPlayback } from "../domain/playback";
import { DUEL_BENCHMARKS } from "../domain/duelBenchmarkTable";
import { ITEM_BENCHMARKS } from "../domain/itemBenchmarkTable";
import {
  bracketPairKey,
  bracketPairUp,
  isCoreRole,
  type Bracket,
  type Role,
} from "../domain/player";
import type {
  CoachInsight,
  GameFocus,
  MeasuredFacts,
  MeasuredLaneCs,
  Report,
  ReportEpisode,
} from "../domain/report";
import type { EpisodeFacts } from "../domain/episodeFacts";
import { fireEpisodeRules, type EpisodeVerdict } from "./lessons/episodeRules";
import { EPISODE_RULES } from "./lessons/episode-rules";
import type { ParsedReplay } from "../domain/replayDerived";
import { analyzeMessages } from "../i18n/analyze";
import type { Locale } from "../i18n/locale";
import {
  benchmarkAtMinute,
  compareToBenchmark,
  type HeroBenchmark,
} from "./benchmark";
import {
  CONTEXT_INSIGHT_IDS,
  DETECTORS,
  LANING_MINUTE,
  dropRedundantFarmFinding,
  dropRedundantLaneCsFinding,
  dropRedundantRotationFinding,
  type DetectorContext,
  type Finding,
} from "./detectors";
import { findDeadMapDeaths } from "./deadMapDeath";
import { findLaneCreepDuel, type LaneCreepDuel } from "./laneCreepDuel";
import { findNonHeroDeaths } from "./nonHeroDeaths";
import {
  coarseRoleOf,
  findTpZero,
  TP_ZERO_WITHDRAWN,
  type TpZeroFinding,
} from "./tpDiscipline";
import { concatRendered, refRenderer, type Rendered } from "./render";
import { findRotationDeaths } from "./rotationDeath";
import { findSpaceCreationRuns } from "./spaceCreation";
import { findGiftedSpaceWindows, toGiftedSpaceDeaths } from "./giftedSpace";
import { findNetworthSwing, type NetworthSwing } from "./networthSwing";
import {
  attributeDeaths,
  isLaneCore,
  laneOf,
} from "./lessons/deathAttribution";
import { rotationKills } from "./rotations";
import { formatMatchClock, phaseOf } from "./phases";

export interface AnalyzeMatchInput {
  match: Match;
  /** The player the report is for — must be one of the match's ten players. */
  steamAccountId: number;
  /**
   * Absent for an uncalibrated player (SPEC-0054) — `bracketFromRankTier`
   * returns `undefined` for a real player whose rank is not on record, and the
   * report then composes WITHOUT its comparison half rather than not at all.
   * Every bracket-keyed input (both benchmarks, the duel and TP standings) is
   * absent with it; no neighbouring bracket is ever substituted.
   */
  bracket?: Bracket;
  role: Role;
  /** Bracket-scoped hero averages; omit when unavailable — comparisons degrade, nothing is invented. */
  benchmark?: HeroBenchmark;
  /**
   * Averages for one bracket pair up (SPEC-0005 §3 comparison lessons);
   * omit when unavailable or the player is already in the top pair.
   */
  higherBenchmark?: HeroBenchmark;
  /**
   * Language of every rendered string (SPEC-0007). Defaults to "en" so the
   * catalog extraction stayed a zero-behavior change; the API supplies the
   * product default ("uk") explicitly.
   */
  locale?: Locale;
  /**
   * Captured tier-3 playback for this match (SPEC-0028). Optional by design:
   * absent for every match without a `match_playback` row, and the report is
   * then byte-identical to the pre-playback pipeline — tier-3 detectors stay
   * silent, nothing degrades.
   */
  playback?: MatchPlayback;
  /**
   * Our own parse of the replay (SPEC-0039) — the streams the vendor has no
   * equivalent of, chiefly denies and Valve's own name for the unit that
   * died. Absent for every match without a `match_replay_derived` row, and
   * the report is then byte-identical to the pre-parser pipeline.
   *
   * Separate from `playback` on purpose: that one is the vendor's capture,
   * this one is ours, and nothing here silently substitutes one for the
   * other.
   */
  parsedReplay?: ParsedReplay;
  /**
   * The VIEWED player's death episodes (SPEC-0068/0070), computed by the api
   * from the same sources as `playback`/`parsedReplay` and filtered to the
   * player before it reaches here. Absent ⇒ no episodes block, no verdict
   * insights, and the report is byte-identical to the pre-episode pipeline.
   */
  episodes?: readonly EpisodeFacts[];
}

/** Typed failure the API maps to its error envelope. */
export class AnalysisError extends Error {
  constructor(
    readonly code: "PLAYER_NOT_IN_MATCH" | "BENCHMARK_MISMATCH",
    message: string,
  ) {
    super(message);
    this.name = "AnalysisError";
  }
}

/** Keep reports actionable: schema says 4–7 insights, strengths capped so fixes lead. */
const MAX_INSIGHTS = 7;
/**
 * Below this, the analyzer judges the report short enough to owe the reader a
 * coverage note.
 *
 * **Exported because the SCREEN reads the same number** (SPEC-0061): a report
 * that draws the short composition is exactly a report this function already
 * judged short, so the two agree by construction rather than by coincidence.
 * Any second definition of «thin» could disagree with this one, and the
 * disagreement would be invisible.
 */
export const MIN_INSIGHTS = 4;
const MAX_STRENGTHS = 2;
/** The episode block's cap (SPEC-0070) — an output cap like
 * `MAX_SOURCES_PER_HERO`, owing no fire rate. */
const MAX_REPORT_EPISODES = 4;

/**
 * The deterministic heart of the product (ADR-0004): pure data in, grounded
 * `Report` out. Every insight cites real numbers from this match; the LLM
 * layer only rephrases what this function found.
 */
export function analyzeMatch(input: AnalyzeMatchInput): Report {
  const { match, steamAccountId, bracket, role, benchmark, higherBenchmark } =
    input;
  const locale = input.locale ?? "en";

  // The api's report service resolves the player too — this deliberately
  // repeats the check because core is a public pure function that can't
  // trust its callers (don't "simplify" either side away).
  const player = match.players.find((p) => p.steamAccountId === steamAccountId);
  if (player === undefined) {
    throw new AnalysisError(
      "PLAYER_NOT_IN_MATCH",
      `Player ${steamAccountId} did not play in match ${match.matchId}`,
    );
  }
  if (
    benchmark !== undefined &&
    (benchmark.bracket !== bracket || benchmark.heroId !== player.heroId)
  ) {
    throw new AnalysisError(
      "BENCHMARK_MISMATCH",
      `Benchmark is for ${benchmark.bracket}/hero ${benchmark.heroId}, ` +
        `but the player is ${bracket ?? "no rank on record"}/hero ` +
        `${player.heroId} — a report must compare like with like (ADR-0005)`,
    );
  }
  // Both guards double as SPEC-0054's structural pin: with no bracket there is
  // no pair-up either, so ANY benchmark handed in fails here. That is what
  // makes "no neighbouring bracket as a proxy" impossible to reach by accident
  // rather than merely forbidden in prose.
  const pairUp = bracket === undefined ? undefined : bracketPairUp(bracket);
  if (
    higherBenchmark !== undefined &&
    (higherBenchmark.bracket !== pairUp ||
      higherBenchmark.heroId !== player.heroId)
  ) {
    throw new AnalysisError(
      "BENCHMARK_MISMATCH",
      `Higher benchmark is for ${higherBenchmark.bracket}/hero ` +
        `${higherBenchmark.heroId}, but the player's pair-up is ` +
        `${pairUp ?? "none (top pair or no rank on record)"}/hero ` +
        `${player.heroId} — a comparison lesson must point one pair up ` +
        `(SPEC-0005 §3)`,
    );
  }

  const teamObserverTimes = teamObserverTimesOf(player, match);
  // Tier-3 context exists only where playback was captured. Dead-map first:
  // its deaths are excluded from the rotation finder (SPEC-0029 D2 — the
  // stronger mechanism wins; one death, one lesson).
  const deadMapDeaths =
    input.playback === undefined
      ? undefined
      : findDeadMapDeaths({
          playback: input.playback,
          viewer: { steamAccountId },
          deathEvents: player.deathEvents ?? [],
          teamObserverTimes,
        });
  const ctx: DetectorContext = {
    durationSeconds: match.durationSeconds,
    bracket,
    role,
    locale,
    benchmark,
    teamKills: match.players
      .filter((p) => p.isRadiant === player.isRadiant)
      .reduce((sum, p) => sum + p.kills, 0),
    attributedDeaths: attributeDeaths(match, steamAccountId),
    enemyHeroIds: match.players
      .filter((p) => p.isRadiant !== player.isRadiant)
      .map((p) => p.heroId),
    higherBenchmark,
    laneOpponent: laneOpponentOf(player, match),
    teamObserverTimes,
    deadMapDeaths,
    rotationDeaths:
      input.playback === undefined
        ? undefined
        : findRotationDeaths({
            playback: input.playback,
            viewer: { steamAccountId },
            deathEvents: player.deathEvents ?? [],
            excludeTimes: (deadMapDeaths ?? []).map((d) => d.timeSeconds),
          }),
    rotationKills: rotationKills(match, steamAccountId),
    spaceCreationRuns:
      input.playback === undefined
        ? undefined
        : findSpaceCreationRuns({
            playback: input.playback,
            viewer: { steamAccountId },
            playerDeaths: match.players.map((p) => {
              const deathTimes =
                p.deathTimes ?? p.deathEvents?.map((d) => d.timeSeconds);
              return {
                heroId: p.heroId,
                ...(deathTimes === undefined ? {} : { deathTimes }),
              };
            }),
          }),
    giftedSpaceWindows:
      input.playback === undefined
        ? undefined
        : findGiftedSpaceWindows({
            playback: input.playback,
            viewer: { steamAccountId },
            playerDeaths: toGiftedSpaceDeaths(match.players),
          }),
    laneCreepDuel: laneCreepDuelOf(input, player, match, role),
    tpDiscipline: tpDisciplineOf(input, player, match),
    // Every role, unlike the duel: dying to a dominated ancient is not a core's
    // problem, and the support who walked into one is exactly the player the
    // existing silence failed.
    nonHeroDeaths: findNonHeroDeaths(
      input.parsedReplay?.heroDeaths,
      player.heroId,
    ),
  };

  let findings = dropRedundantRotationFinding(
    dropRedundantLaneCsFinding(
      dropRedundantFarmFinding(
        DETECTORS.map((detect) => detect(player, ctx)).filter(
          (f): f is Finding => f !== undefined,
        ),
      ),
    ),
    ctx.rotationKills,
    ctx.rotationDeaths,
  );

  // The knowledge base fires on the player's episodes (SPEC-0070). One
  // verdict insight per FIRED RULE, aggregated over the episodes it matched —
  // the first consumer of the episode queue, and the first LessonSource that
  // can move the mechanism-rate since 2026-08-11.
  const verdicts = fireVerdicts(
    input.episodes,
    player.heroId,
    player.isRadiant,
    role,
  );
  if (verdicts.size > 0) {
    // Coherence rule #1 (ADR-0020, the 2026-08-15 AM report): praise for
    // fight participation may not stand beside a death-pattern verdict —
    // «я молодець, бо файтився, але погано, бо файтився» is the exact
    // contradiction this composition exists to kill.
    findings = findings.filter(
      (f) =>
        !(
          f.insight.id === "macro.kill-participation" &&
          f.insight.severity === "strength"
        ),
    );
    findings.push(...verdictFindings(verdicts, locale));
  }

  // The fallback strength (`macro.victory`/`macro.persistence`) died with
  // SPEC-0070 — «похвала має заробити місце» (ADR-0020 §7): a report may now
  // honestly carry no strength at all. The two catalog keys survive as
  // tombstones for persisted reports (the SPEC-0051 rule).

  // The 4–7 floor is judged on the FINAL selection (the strength cap trims
  // findings). When it still falls short the report says why (coverage note)
  // and stays short — padding it with invented insights is the one thing this
  // function must never do (spec 0001).
  let insights = selectInsights(findings);
  // Judged on substance only: a match-context finding filling the fourth slot
  // would silence the coverage note that explains WHY the report is short,
  // which is padding by another route (SPEC-0019 §B).
  const substantive = (list: CoachInsight[]): number =>
    list.filter((i) => !CONTEXT_INSIGHT_IDS.includes(i.id)).length;
  if (substantive(insights) < MIN_INSIGHTS) {
    findings.push(coverageNote(player, role, bracket, benchmark, locale));
    insights = selectInsights(findings);
  }
  const focus = pickFocus(findings, insights);
  const measured = measuredFactsOf(
    player,
    ctx,
    findNetworthSwing({ match, viewer: { steamAccountId } }),
  );

  const episodes =
    input.episodes === undefined
      ? undefined
      : reportEpisodesOf(input.episodes, verdicts);

  return {
    matchId: match.matchId,
    role,
    bracket,
    locale,
    narrative: buildNarrative(insights, focus, locale),
    // The api swaps in the LLM phrasing when the groundedness gate passes.
    narrativeSource: "template",
    insights,
    focus,
    ...(episodes === undefined ? {} : { episodes }),
    ...(measured === undefined ? {} : { measuredFacts: measured }),
  };
}

/**
 * Fires the SHIPPED rules over the player's episodes and groups the verdicts
 * by rule — the aggregation the verdict insight is built from (SPEC-0070:
 * one insight per rule, never per death).
 */
function fireVerdicts(
  episodes: readonly EpisodeFacts[] | undefined,
  heroId: number,
  isRadiant: boolean,
  role: Role,
): Map<string, EpisodeVerdict[]> {
  const byRule = new Map<string, EpisodeVerdict[]>();
  for (const episode of episodes ?? []) {
    for (const verdict of fireEpisodeRules(
      episode,
      { heroId, isRadiant, role },
      EPISODE_RULES,
    )) {
      const list = byRule.get(verdict.rule.id) ?? [];
      list.push(verdict);
      byRule.set(verdict.rule.id, list);
    }
  }
  return byRule;
}

/**
 * One coaching insight per fired rule (SPEC-0070). Severity is a stated
 * composition rule, not a calibrated threshold: ≥2 matched episodes = major,
 * one = minor. The lesson's why/action come from the rule's own bilingual
 * content through `{rule}` refs, so a locale switch re-renders and a shipped
 * rule is append-only forever (the SPEC-0051 tombstone rule).
 */
function verdictFindings(
  verdicts: Map<string, EpisodeVerdict[]>,
  locale: Locale,
): Finding[] {
  const a = refRenderer("analyze", locale);
  const findings: Finding[] = [];
  for (const [ruleId, matched] of verdicts) {
    const rule = matched[0]?.rule;
    if (rule === undefined) continue;
    const times = matched
      .map((v) => v.episode.timeSeconds)
      .sort((x, y) => x - y);
    const clocks = matched
      .map((v) => v.episode.clockSeconds)
      .sort((x, y) => x - y)
      // formatMatchClock handles the pre-horn sign itself — stripping it
      // here rendered a positive clock for a pre-horn death (review finding).
      .map((clock) => formatMatchClock(clock))
      .join(", ");
    const title = a("episodePatternTitle", matched.length);
    const evidence = a("episodePatternEvidence", matched.length, clocks);
    findings.push({
      insight: {
        id: ruleId,
        phase: "macro",
        severity: matched.length >= 2 ? "major" : "minor",
        kind: "coaching",
        title: title.text,
        evidence: evidence.text,
        lesson: {
          why: rule.why[locale],
          action: rule.action[locale],
          source: "episode-rule",
        },
        timestamps: times,
        refs: {
          title: title.ref,
          evidence: evidence.ref,
          lessonWhy: { rule: ruleId, field: "why" },
          lessonAction: { rule: ruleId, field: "action" },
        },
      },
    });
  }
  return findings;
}

/**
 * The report's episode block (SPEC-0070): rule-fired episodes first (most
 * expensive first within the group), then the rest by price, chronological
 * tie-break, capped at 4 — an output cap, owing no fire rate. The digest
 * mirrors the factors field for field; absence survives to the screen.
 */
function reportEpisodesOf(
  episodes: readonly EpisodeFacts[],
  verdicts: Map<string, EpisodeVerdict[]>,
): ReportEpisode[] {
  const firedOn = new Map<EpisodeFacts, string[]>();
  for (const [ruleId, matched] of verdicts) {
    for (const verdict of matched) {
      const list = firedOn.get(verdict.episode) ?? [];
      list.push(ruleId);
      firedOn.set(verdict.episode, list);
    }
  }
  const price = (episode: EpisodeFacts): number =>
    (episode.price?.goldLost ?? 0) + (episode.price?.unfarmedGoldEstimate ?? 0);
  const selected = [...episodes]
    .sort((a, b) => {
      const aFired = firedOn.has(a) ? 1 : 0;
      const bFired = firedOn.has(b) ? 1 : 0;
      if (aFired !== bFired) return bFired - aFired;
      const byPrice = price(b) - price(a);
      if (byPrice !== 0) return byPrice;
      return a.timeSeconds - b.timeSeconds;
    })
    .slice(0, MAX_REPORT_EPISODES);
  return selected.map((episode) => ({
    clockSeconds: episode.clockSeconds,
    preHorn: episode.preHorn,
    ...(episode.killer === undefined
      ? {}
      : {
          killer: {
            kind: episode.killer.kind,
            ...(episode.killer.heroId === undefined
              ? {}
              : { heroId: episode.killer.heroId }),
          },
        }),
    ...(episode.presence === undefined
      ? {}
      : {
          enemiesSameRegion: episode.presence.enemiesSameRegion,
          alliesSameRegion: episode.presence.alliesSameRegion,
        }),
    ...(episode.control === undefined
      ? {}
      : { unionDisabledSeconds: episode.control.unionDisabledSeconds }),
    ...(episode.surprise === undefined
      ? {}
      : { visibleToEnemy: episode.surprise.visibleToEnemy }),
    ...(episode.price?.goldLost === undefined
      ? {}
      : { goldLost: episode.price.goldLost }),
    ...(episode.price?.downtimeSeconds === undefined
      ? {}
      : { downtimeSeconds: episode.price.downtimeSeconds }),
    ...(episode.price?.unfarmedGoldEstimate === undefined
      ? {}
      : { unfarmedGoldEstimate: episode.price.unfarmedGoldEstimate }),
    firedRuleIds: firedOn.get(episode) ?? [],
    partial: episode.partial,
  }));
}

/**
 * Cap-independent facts (SPEC-0032). `insights` is a DISPLAY list — it is
 * trimmed to MAX_INSIGHTS and a `minor` is cut first — so reading a count off
 * it answers «did this survive the cut», not «what did we measure». The story
 * block needs the second question, and asking the first is how it came to
 * render a zero that was not true.
 *
 * Story-independent by construction, so the analyzer still never sees the
 * story: these are facts about the match, published for whoever needs them.
 *
 * Every field is what was MEASURED, never what was worth SAYING — the display
 * thresholds live in the detectors (`laningDeaths` stays silent at exactly one
 * death, `laneCsDiff` under a 15-creep gap, `laningLastHits` inside the
 * benchmark band). None of those silences is a fact about the match.
 */
function measuredFactsOf(
  player: PlayerPerformance,
  ctx: DetectorContext,
  networthSwing: NetworthSwing | undefined,
): MeasuredFacts | undefined {
  // `deathTimes` exactly, because that is what the `laning.deaths` detector
  // reads: a wider source here would let the block state a count the detector
  // never saw.
  const laningDeaths = player.deathTimes?.filter(
    (t) => phaseOf(t) === "laning",
  ).length;

  const mine = player.lastHitsAtTen;
  const opponentLastHits = ctx.laneOpponent?.lastHitsAtTen;
  // Through `compareToBenchmark` rather than off the bucket, so a degenerate
  // benchmark is absent instead of becoming a zero the block would state.
  const bracket =
    mine === undefined
      ? undefined
      : compareToBenchmark(
          mine,
          benchmarkAtMinute(ctx.benchmark, LANING_MINUTE)?.lastHits,
        )?.benchmark;
  const laneCs: MeasuredLaneCs | undefined =
    mine === undefined
      ? undefined
      : {
          mine,
          ...(ctx.laneOpponent === undefined || opponentLastHits === undefined
            ? {}
            : {
                opponent: {
                  lastHits: opponentLastHits,
                  heroId: ctx.laneOpponent.heroId,
                },
              }),
          ...(bracket === undefined ? {} : { bracket }),
        };

  // `undefined` (no playback, or the finder read it and could not judge) and
  // `[]` (it judged and nothing qualified) are different facts and stay
  // different here — the same distinction the C3 count rests on. Both halves
  // of that are real only because the finder itself distinguishes them; while
  // it folded its five cannot-judge paths into `[]`, this line was a claim the
  // data did not support (found in review, 2026-08-11).
  const spacePressure =
    ctx.spaceCreationRuns === undefined
      ? undefined
      : {
          runCount: ctx.spaceCreationRuns.length,
          enemySeconds: ctx.spaceCreationRuns.reduce(
            (total, run) => total + run.enemySeconds,
            0,
          ),
        };

  const facts: MeasuredFacts = {
    ...(ctx.rotationDeaths === undefined
      ? {}
      : { rotationDeaths: ctx.rotationDeaths.length }),
    ...(spacePressure === undefined ? {} : { spacePressure }),
    ...(networthSwing === undefined ? {} : { networthSwing }),
    ...(laningDeaths === undefined ? {} : { laningDeaths }),
    ...(laneCs === undefined ? {} : { laneCs }),
  };
  return Object.keys(facts).length === 0 ? undefined : facts;
}

/**
 * The enemy core sharing this player's lane (SPEC-0024 §B).
 *
 * Pairs by the SAME lane assignment the §1 rotation rule uses, so the two can
 * never disagree about who stood where. Exactly one match qualifies or the
 * answer is nothing: zero means an unresolved role somewhere, two means a swap,
 * and both are the ambiguity SPEC-0005 chose silence over.
 */
/**
 * The lane ranged-creep duel (SPEC-0039), or undefined when there is nothing
 * judgeable — no parse, no resolvable opponent, or too short a lane.
 *
 * **Core viewers only, and that is a correctness rule rather than a
 * preference.** `laneOpponentOf` pairs the viewer with an enemy CORE, so a
 * support viewer would be measured against a role whose job is to farm:
 * measured over the corpus, the median support takes 6.7% of the pair's
 * ranged last hits where the median core takes 50.0%. That is two
 * populations, and comparing them is what SPEC-0009 §E already refused for
 * benchmarks.
 */
function laneCreepDuelOf(
  input: AnalyzeMatchInput,
  player: PlayerPerformance,
  match: Match,
  role: Role,
): LaneCreepDuel | undefined {
  if (input.parsedReplay === undefined || !isCoreRole(role)) {
    return undefined;
  }
  const lane = laneOf(player);
  const opponent = laneOpponentOf(player, match);
  if (lane === undefined || opponent === undefined) return undefined;
  // The player's own bracket pair, when the corpus has enough duels for it
  // (SPEC-0040). A pair below the sample minimum is simply absent, which is
  // what makes the fallback happen rather than a thin comparison ship. An
  // uncalibrated player has no pair at all (SPEC-0054) and takes the SAME
  // road: the duel still judges, on its own calibrated constants, and its
  // copy names no bracket — nothing is borrowed from a neighbouring one.
  const pair =
    input.bracket === undefined ? undefined : bracketPairKey(input.bracket);
  const benchmark = pair === undefined ? undefined : DUEL_BENCHMARKS.get(pair);
  return findLaneCreepDuel({
    creepDeaths: input.parsedReplay.creepDeaths,
    playback: input.parsedReplay.playback,
    viewerHeroId: player.heroId,
    opponentHeroId: opponent.heroId,
    lane,
    ...(benchmark === undefined || pair === undefined
      ? {}
      : { benchmark, benchmarkBracket: pair }),
  });
}

/**
 * TP discipline (SPEC-0043), any role — but only where the purchase stream
 * exists (a row banked before SPEC-0042 has none, and absence must not read
 * as «nothing bought»), the coarse role resolves through the one seam
 * (`coarseRoleOf` — unresolved is EXCLUDED, never defaulted), and the
 * player's role×pair cell is in the generated table. There is deliberately
 * no fallback constant when the cell is absent (SPEC-0043 §B).
 */
function tpDisciplineOf(
  input: AnalyzeMatchInput,
  player: PlayerPerformance,
  match: Match,
): TpZeroFinding | undefined {
  // Withdrawn 2026-08-10 — the premise was measured and does not hold. The
  // gate sits HERE, at the one place the finding enters a report, so nothing
  // is computed, nothing reaches the context and nothing renders; the full
  // reasoning and the numbers live with `TP_ZERO_WITHDRAWN`.
  if (TP_ZERO_WITHDRAWN) return undefined;
  const purchases = input.parsedReplay?.itemPurchases;
  if (purchases === undefined) return undefined;
  const role = coarseRoleOf(player);
  if (role === undefined) return undefined;
  // No rank on record ⇒ no cell to read, and this path has no fallback
  // constant by design, so silence is its EXISTING missing-data rule rather
  // than a new one written for SPEC-0054.
  if (input.bracket === undefined) return undefined;
  const pair = bracketPairKey(input.bracket);
  return findTpZero({
    itemPurchases: purchases,
    viewerHeroId: player.heroId,
    durationSeconds: match.durationSeconds,
    role,
    bracketPair: pair,
    cell: ITEM_BENCHMARKS.get(pair)?.tpZero[role],
  });
}

/**
 * Reads the lane through `laneOf` and coreness through `isLaneCore`
 * (SPEC-0040), so the pairing survives the ~17% of player-slots where the
 * vendor resolved a lane but not a position — which on the public rank-band
 * cohorts is almost every slot.
 *
 * The `role` parameter is gone: the lane question no longer passes through the
 * position table at all.
 */
function laneOpponentOf(
  player: PlayerPerformance,
  match: Match,
): PlayerPerformance | undefined {
  const lane = laneOf(player);
  if (lane === undefined) return undefined;

  const candidates = match.players.filter(
    (other) =>
      other.isRadiant !== player.isRadiant &&
      isLaneCore(other) &&
      laneOf(other) === lane,
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}

/**
 * Every observer the player's team placed, ascending (SPEC-0025 §A).
 *
 * All five or nothing: a single teammate without ward data could be holding the
 * placement that closes a gap, and a detector that names a blackout which never
 * happened is worse than one that stays quiet. The strictness is cheap —
 * measured over the 1549-match corpus, ward data is missing for the whole team
 * (269 complete, 101 absent) and never for part of it, so this guard has never
 * cost a report that could have had the finding.
 */
function teamObserverTimesOf(
  player: PlayerPerformance,
  match: Match,
): number[] | undefined {
  const team = match.players.filter((p) => p.isRadiant === player.isRadiant);
  if (team.some((p) => p.wardEvents === undefined)) return undefined;
  return team
    .flatMap((p) => p.wardEvents ?? [])
    .filter((w) => w.kind === "observer")
    .map((w) => w.timeSeconds)
    .sort((a, b) => a - b);
}

/**
 * Orders strengths → major → minor (report schema) and trims to the cap.
 * Strengths are capped so the fixes — the reason the user is here — keep
 * room; the cap relaxes when there aren't enough problems to reach the 4–7
 * floor (a clean game deserves its real strengths, not an empty report).
 */
function selectInsights(findings: Finding[]): CoachInsight[] {
  // Context is chosen last and never influences the choice before it: it must
  // not shrink the strength budget below, and it must not push a real finding
  // out. It appears only if the report has room left over (SPEC-0019 §B).
  const context = findings.filter((f) =>
    CONTEXT_INSIGHT_IDS.includes(f.insight.id),
  );
  findings = findings.filter(
    (f) => !CONTEXT_INSIGHT_IDS.includes(f.insight.id),
  );

  const byMagnitude = (a: CoachInsight, b: CoachInsight): number => {
    const gap = (i: CoachInsight): number =>
      i.metric === undefined
        ? 0
        : Math.abs(i.metric.value - i.metric.benchmark) / i.metric.benchmark;
    return gap(b) - gap(a);
  };
  const of = (severity: CoachInsight["severity"]): CoachInsight[] =>
    findings
      .filter((f) => f.insight.severity === severity)
      .map((f) => f.insight);

  // Episode verdicts lead their severity group (SPEC-0070/ADR-0020: the
  // verdict is the report's lead finding); the rest keep the magnitude order.
  // Their metric-less gap() of 0 would otherwise bury them last.
  // The typed discriminant, not the id prefix: LessonSource is enforced by
  // the compiler, an id convention is not (review finding).
  const isVerdict = (i: CoachInsight): boolean =>
    i.kind === "coaching" && i.lesson?.source === "episode-rule";
  const verdictsFirst = (list: CoachInsight[]): CoachInsight[] => [
    ...list.filter(isVerdict),
    ...list.filter((i) => !isVerdict(i)),
  ];
  const strengths = of("strength");
  const majors = verdictsFirst(of("major").sort(byMagnitude));
  const minors = verdictsFirst(of("minor"));
  const strengthBudget = Math.max(
    MAX_STRENGTHS,
    MIN_INSIGHTS - majors.length - minors.length,
  );
  const selected = [
    ...strengths.slice(0, strengthBudget),
    ...majors,
    ...minors,
  ].slice(0, MAX_INSIGHTS);
  return [...selected, ...context.map((f) => f.insight)].slice(0, MAX_INSIGHTS);
}

/**
 * At most one measurable goal — the honest-focus ladder (SPEC-0003 rule 6,
 * founder decision 2026-07-12): worst problem first (major → minor), then a
 * hold-the-standard goal from a strength's real numbers, else NO focus at
 * all — silence beats an unmeasurable goal. Walks the SELECTED insights in
 * their report order, so the focus comes from the same insight the report
 * itself ranks as the biggest problem (not from detector declaration order),
 * and focus.insightId always resolves.
 */
function pickFocus(
  findings: Finding[],
  selected: CoachInsight[],
): GameFocus | undefined {
  const focusById = new Map(
    findings
      .filter((f) => f.focus !== undefined)
      .map((f) => [f.insight.id, f.focus]),
  );
  for (const severity of ["major", "minor", "strength"] as const) {
    for (const insight of selected) {
      if (insight.severity !== severity) continue;
      const candidate = focusById.get(insight.id);
      if (candidate !== undefined) {
        return { ...candidate, insightId: insight.id };
      }
    }
  }
  return undefined;
}

/** Honest note when the vendor data was too thin for a full report (spec 0001 edge case). */
function coverageNote(
  player: PlayerPerformance,
  role: Role,
  bracket: Bracket | undefined,
  benchmark: HeroBenchmark | undefined,
  locale: Locale,
): Finding {
  const a = refRenderer("analyze", locale);
  // Gap NAMES stay refs (SPEC-0031): the joined list must re-localize when
  // a stored report is rendered in the other locale.
  const gaps: Rendered[] = [];
  if (player.deathTimes === undefined) gaps.push(a("gapDeathTimings"));
  if (player.lastHitsAtTen === undefined) gaps.push(a("gapLastHitsAtTen"));
  // Supports only: for a core, absent ward data costs their report nothing, and
  // listing a gap that changed no finding is noise dressed as honesty. 104 of
  // the founder's 373 support games are in this state, so it is not theoretical.
  if (!isCoreRole(role) && player.wardEvents === undefined) {
    gaps.push(a("gapWardEvents"));
  }
  // Two different truths, one line each, never both (SPEC-0054, founder
  // decision 2026-08-12): «no rank on record» is WHY the benchmarks are
  // missing, so printing both would be the same noise-dressed-as-honesty the
  // ward gap above already refuses.
  if (bracket === undefined) gaps.push(a("gapNoRankOnRecord"));
  else if (benchmark === undefined) gaps.push(a("gapBracketBenchmarks"));
  const title = gaps.length > 0 ? a("limitedDataTitle") : a("noGapsTitle");
  const evidence =
    gaps.length > 0
      ? a("limitedDataEvidence", concatRendered(", ", gaps))
      : a("noGapsEvidence");
  return {
    insight: {
      id: "macro.data-coverage",
      phase: "macro",
      severity: "minor",
      kind: "observation",
      title: title.text,
      evidence: evidence.text,
      timestamps: [],
      refs: { title: title.ref, evidence: evidence.ref },
    },
  };
}

/**
 * Deterministic 3–5 sentence template. Observations are stated, never turned
 * into advice; a coaching insight's lesson is phrased as why → action
 * (SPEC-0003 — lessons arrive with SPEC-0005). The LLM path replaces the
 * wording, never the substance (ADR-0004). Exported so
 * `sanitizeReportLessons` can rebuild the narrative from sanitized insights —
 * stripped lesson text must never survive in the shipped prose.
 */
export function buildNarrative(
  insights: CoachInsight[],
  focus: GameFocus | undefined,
  locale: Locale = "en",
): string {
  const m = analyzeMessages[locale];
  // Match context is not the player's problem, and in a game with no majors it
  // would otherwise be picked as one (SPEC-0019). It stays in the insight list
  // the player reads; it just never becomes the narrative's subject.
  const own = insights.filter((i) => !CONTEXT_INSIGHT_IDS.includes(i.id));
  // The verdict leads (SPEC-0070): when a knowledge-base rule fired, the
  // narrative opens with the pattern and its lesson instead of a strength —
  // the match thesis synthesized from episodes (ADR-0020 §2), v1 of it.
  const isVerdict = (i: CoachInsight): boolean =>
    i.kind === "coaching" && i.lesson?.source === "episode-rule";
  const verdict = own.find(isVerdict);
  const strength = own.find((i) => i.severity === "strength");
  // ALL verdicts are excluded, not just the leading one: a second fired rule
  // must not be relabeled «the biggest observation» and lose its lesson to
  // the dedup guard below (review finding).
  const problem =
    own.find((i) => i.severity === "major" && !isVerdict(i)) ??
    own.find((i) => i.severity === "minor" && !isVerdict(i));

  const sentences: string[] = [];
  if (verdict !== undefined) {
    sentences.push(`${verdict.title} — ${verdict.evidence}`);
    if (verdict.lesson !== undefined) {
      sentences.push(`${verdict.lesson.why} ${verdict.lesson.action}`);
    }
  }
  if (strength !== undefined) {
    sentences.push(`${strength.title} — ${strength.evidence}`);
  }
  if (problem !== undefined) {
    sentences.push(
      m.biggestObservation(problem.title.toLowerCase(), problem.evidence),
    );
    // The verdict's lesson already leads; a second why+action pair would
    // crowd the 3–5 sentence budget, so the problem keeps its lesson only
    // when no verdict spoke.
    if (
      verdict === undefined &&
      problem.kind === "coaching" &&
      problem.lesson !== undefined
    ) {
      sentences.push(`${problem.lesson.why} ${problem.lesson.action}`);
    }
  } else if (verdict === undefined) {
    sentences.push(m.noMajorGaps);
  }
  if (focus !== undefined) {
    sentences.push(m.nextGame(focus.text));
  }
  return sentences.join(" ");
}
