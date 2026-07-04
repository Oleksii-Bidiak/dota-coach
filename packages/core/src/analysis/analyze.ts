import type { Match, PlayerPerformance } from "../domain/match";
import type { Bracket, Role } from "../domain/player";
import type { CoachInsight, Report } from "../domain/report";
import type { HeroBenchmark } from "./benchmark";
import { DETECTORS, type DetectorContext, type Finding } from "./detectors";
import { formatMatchClock } from "./phases";

export interface AnalyzeMatchInput {
  match: Match;
  /** The player the report is for — must be one of the match's ten players. */
  steamAccountId: number;
  bracket: Bracket;
  role: Role;
  /** Bracket-scoped hero averages; omit when unavailable — comparisons degrade, nothing is invented. */
  benchmark?: HeroBenchmark;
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
const MIN_INSIGHTS = 4;
const MAX_STRENGTHS = 2;

/**
 * The deterministic heart of the product (ADR-0004): pure data in, grounded
 * `Report` out. Every insight cites real numbers from this match; the v1b LLM
 * will only rephrase what this function found.
 */
export function analyzeMatch(input: AnalyzeMatchInput): Report {
  const { match, steamAccountId, bracket, role, benchmark } = input;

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
        `but the player is ${bracket}/hero ${player.heroId} — a report must ` +
        `compare like with like (ADR-0005)`,
    );
  }

  const ctx: DetectorContext = {
    durationSeconds: match.durationSeconds,
    bracket,
    role,
    benchmark,
    teamKills: match.players
      .filter((p) => p.isRadiant === player.isRadiant)
      .reduce((sum, p) => sum + p.kills, 0),
  };

  const findings = DETECTORS.map((detect) => detect(player, ctx)).filter(
    (f): f is Finding => f !== undefined,
  );

  if (!findings.some((f) => f.insight.severity === "strength")) {
    findings.push(fallbackStrength(player, match));
  }

  // The 4–7 floor is judged on the FINAL selection (the strength cap trims
  // findings). When it still falls short the report says why (coverage note)
  // and stays short — padding it with invented insights is the one thing this
  // function must never do (spec 0001).
  let insights = selectInsights(findings);
  if (insights.length < MIN_INSIGHTS) {
    findings.push(coverageNote(player, benchmark));
    insights = selectInsights(findings);
  }
  const nextGameFocus = pickFocus(findings);

  return {
    matchId: match.matchId,
    role,
    bracket,
    narrative: buildNarrative(insights, nextGameFocus),
    // The api swaps in the LLM phrasing when the groundedness gate passes.
    narrativeSource: "template",
    insights,
    nextGameFocus,
  };
}

/**
 * Orders strengths → major → minor (report schema) and trims to the cap.
 * Strengths are capped so the fixes — the reason the user is here — keep
 * room; the cap relaxes when there aren't enough problems to reach the 4–7
 * floor (a clean game deserves its real strengths, not an empty report).
 */
function selectInsights(findings: Finding[]): CoachInsight[] {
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

  const strengths = of("strength");
  const majors = of("major").sort(byMagnitude);
  const minors = of("minor");
  const strengthBudget = Math.max(
    MAX_STRENGTHS,
    MIN_INSIGHTS - majors.length - minors.length,
  );
  return [...strengths.slice(0, strengthBudget), ...majors, ...minors].slice(
    0,
    MAX_INSIGHTS,
  );
}

/** Exactly one measurable goal: worst problem first, maintenance goal as last resort. */
function pickFocus(findings: Finding[]): string {
  for (const severity of ["major", "minor", "strength"] as const) {
    const candidate = findings.find(
      (f) => f.insight.severity === severity && f.focus !== undefined,
    );
    if (candidate?.focus !== undefined) return candidate.focus;
  }
  return "Play one more ranked game at this standard and re-run the report to compare.";
}

/**
 * Every report leads with something real that went well. When no detector
 * found a strength, fall back to a factual one — never an invented number.
 */
function fallbackStrength(player: PlayerPerformance, match: Match): Finding {
  const insight: CoachInsight = player.won
    ? {
        id: "macro.victory",
        phase: "macro",
        severity: "strength",
        title: "You closed it out",
        evidence: `Victory in ${formatMatchClock(match.durationSeconds)}.`,
        suggestion:
          "Wins where the numbers look ordinary are usually decision-making wins — worth rewatching for what you did right.",
        timestamps: [],
      }
    : {
        id: "macro.persistence",
        phase: "macro",
        severity: "strength",
        title: "You kept playing for the win",
        evidence: `${player.kills} kills and ${player.assists} assists over ${formatMatchClock(match.durationSeconds)}.`,
        suggestion:
          "Losses with sustained contribution are the fastest games to learn from — the gaps below are concrete.",
        timestamps: [],
      };
  return { insight };
}

/** Honest note when the vendor data was too thin for a full report (spec 0001 edge case). */
function coverageNote(
  player: PlayerPerformance,
  benchmark: HeroBenchmark | undefined,
): Finding {
  const gaps: string[] = [];
  if (player.deathTimes === undefined) gaps.push("death timings");
  if (player.lastHitsAtTen === undefined) gaps.push("last hits at 10:00");
  if (player.imp === undefined) gaps.push("IMP");
  if (benchmark === undefined) gaps.push("bracket benchmarks");
  return {
    insight: {
      id: "macro.data-coverage",
      phase: "macro",
      severity: "minor",
      title:
        gaps.length > 0
          ? "Limited data for this match"
          : "No standout gaps in this match",
      evidence:
        gaps.length > 0
          ? `Unavailable from the data source for this match: ${gaps.join(", ")}.`
          : "All tracked metrics sat inside the normal range for your bracket.",
      suggestion:
        gaps.length > 0
          ? "Pick a recent, fully parsed ranked match for a deeper report."
          : "Consistency at bracket average is a base to climb from — push one metric above it next game.",
      timestamps: [],
    },
  };
}

/** v1a narrative: a deterministic 3–5 sentence template. v1b replaces this with the LLM port. */
function buildNarrative(insights: CoachInsight[], focus: string): string {
  const strength = insights.find((i) => i.severity === "strength");
  const problem =
    insights.find((i) => i.severity === "major") ??
    insights.find((i) => i.severity === "minor");

  const sentences: string[] = [];
  if (strength !== undefined) {
    sentences.push(`${strength.title} — ${strength.evidence}`);
  }
  if (problem !== undefined) {
    sentences.push(
      `The biggest lever right now: ${problem.title.toLowerCase()}. ${problem.evidence}`,
    );
    sentences.push(problem.suggestion);
  } else {
    sentences.push(
      "No major gaps stood out from the data available for this match.",
    );
  }
  sentences.push(`Next game: ${focus}`);
  return sentences.join(" ");
}
