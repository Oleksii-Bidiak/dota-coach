import type { Match } from "../domain/match";
import {
  PERIOD_FACTORS,
  type MatchFacts,
  type PeriodFactorId,
  type PeriodFinding,
  type PeriodReport,
  type PeriodWindow,
  type WindowFactorValue,
} from "../domain/period";
import { bracketFromRankTier, type Role } from "../domain/player";
import { LANING_END_SECONDS } from "./phases";

/**
 * Period analysis (SPEC-0002): find the player's best and worst stretch of
 * ranked games and compare a pre-registered factor list between them. Every
 * output is phrased as a correlation to test — selection bias, regression to
 * the mean and matchmaking pull make causal claims dishonest (see
 * .claude/rules/analysis-quality.md).
 */

export const MIN_HISTORY_GAMES = 30;
export const SHORT_HISTORY_GAMES = 60;
export const WINDOW_TARGET = 20;
export const WINDOW_MIN = 15;
/** Below this best-vs-worst winrate gap there is no honest signal. */
export const MIN_WINRATE_GAP = 0.15;
export const MAX_FINDINGS = 6;

export type PeriodAnalysisErrorCode =
  "NO_HISTORY" | "WINDOWS_INDISTINGUISHABLE";

/** Typed failure the API maps to a 422 with an actionable message. */
export class PeriodAnalysisError extends Error {
  readonly code: PeriodAnalysisErrorCode;

  constructor(code: PeriodAnalysisErrorCode, message: string) {
    super(message);
    this.name = "PeriodAnalysisError";
    this.code = code;
  }
}

export interface PeriodAnalysisOptions {
  /**
   * Minutes to add to UTC to get the player's wall clock (the web app sends
   * the browser's offset). Without it the night-games split falls back to UTC.
   */
  timezoneOffsetMinutes?: number;
}

interface FactorResult {
  finding: PeriodFinding;
  /** Comparable signal size in [0..~1]; findings are sorted by it. */
  strength: number;
  /** Checkable next-games behaviour, used when this factor is the strongest. */
  focus: string;
}

interface FactorOutcome {
  result?: FactorResult;
  /** Human-readable reason the factor was dropped (goes to dataCoverage). */
  dropped?: string;
}

const pct = (x: number): string => `${Math.round(x * 100)}%`;

function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** 0..23 on the player's wall clock, computed without Date for determinism. */
function localHour(unixSeconds: number, offsetMinutes: number): number {
  const seconds =
    (((unixSeconds + offsetMinutes * 60) % 86400) + 86400) % 86400;
  return Math.floor(seconds / 3600);
}

function toWindow(
  kind: PeriodWindow["kind"],
  facts: MatchFacts[],
): PeriodWindow {
  const wins = facts.filter((f) => f.won).length;
  const ranks = facts
    .map((f) => f.lobbyAverageRank)
    .filter((r): r is number => r !== undefined);
  // A bracket needs at least half the window to carry rank data.
  const rankMedian =
    ranks.length * 2 >= facts.length ? median(ranks) : undefined;
  return {
    kind,
    startDateTime: facts[0]!.startDateTime,
    endDateTime: facts[facts.length - 1]!.startDateTime,
    games: facts.length,
    wins,
    winrate: wins / facts.length,
    bracket:
      rankMedian === undefined
        ? undefined
        : bracketFromRankTier(Math.round(rankMedian)),
  };
}

// ---------------------------------------------------------------------------
// Factors (the pre-registered list — see PERIOD_FACTORS and SPEC-0002)
// ---------------------------------------------------------------------------

function heroPool(best: MatchFacts[], worst: MatchFacts[]): FactorOutcome {
  const describe = (
    facts: MatchFacts[],
  ): WindowFactorValue & {
    distinct: number;
    topShare: number;
  } => {
    const counts = new Map<number, number>();
    for (const f of facts)
      counts.set(f.heroId, (counts.get(f.heroId) ?? 0) + 1);
    const topShare = Math.max(...counts.values()) / facts.length;
    return {
      distinct: counts.size,
      topShare,
      label: `${counts.size} heroes (top hero ${pct(topShare)} of games)`,
      sample: facts.length,
    };
  };
  const b = describe(best);
  const w = describe(worst);
  const direction =
    b.distinct === w.distinct
      ? `top-hero focus was ${pct(b.topShare)} vs ${pct(w.topShare)}`
      : b.distinct < w.distinct
        ? "the winning stretch ran on a narrower hero pool"
        : "the winning stretch actually used more heroes";
  return {
    result: {
      finding: {
        factor: "hero-pool",
        title: "Hero pool",
        best: { label: b.label, sample: b.sample },
        worst: { label: w.label, sample: w.sample },
        insight: `${direction} — a correlation to test, not a proven cause.`,
      },
      strength: Math.max(
        Math.abs(b.topShare - w.topShare),
        Math.abs(b.distinct - w.distinct) / best.length,
      ),
      focus: `Next 10 ranked games: stick to at most ${b.distinct} heroes — the pool your best stretch ran on.`,
    },
  };
}

function roleStability(best: MatchFacts[], worst: MatchFacts[]): FactorOutcome {
  const describe = (facts: MatchFacts[]) => {
    const withRole = facts.filter(
      (f): f is MatchFacts & { role: Role } => f.role !== undefined,
    );
    if (withRole.length * 2 < facts.length) return undefined;
    const counts = new Map<Role, number>();
    for (const f of withRole) counts.set(f.role, (counts.get(f.role) ?? 0) + 1);
    let primary: Role = withRole[0]!.role;
    for (const [role, count] of counts) {
      if (count > (counts.get(primary) ?? 0)) primary = role;
    }
    const share = (counts.get(primary) ?? 0) / withRole.length;
    return { primary, share, sample: withRole.length };
  };
  const b = describe(best);
  const w = describe(worst);
  if (b === undefined || w === undefined) {
    return { dropped: "player roles unresolved in too many games" };
  }
  return {
    result: {
      finding: {
        factor: "role-stability",
        title: "Role stability",
        best: { label: `${pct(b.share)} on ${b.primary}`, sample: b.sample },
        worst: { label: `${pct(w.share)} on ${w.primary}`, sample: w.sample },
        insight:
          b.share >= w.share
            ? "the better stretch stayed closer to one role — a correlation to test, not a proven cause."
            : "role focus was actually higher in the slump — role alone doesn't explain this history.",
      },
      strength: Math.abs(b.share - w.share),
      focus: `Next 10 games: queue only ${b.primary} — your best stretch was ${pct(b.share)} on it.`,
    },
  };
}

function sessionCadence(
  best: MatchFacts[],
  worst: MatchFacts[],
  offsetMinutes: number,
): FactorOutcome {
  const describe = (facts: MatchFacts[]) => {
    let lossesFollowed = 0;
    let instantRequeues = 0;
    for (let i = 1; i < facts.length; i += 1) {
      const prev = facts[i - 1]!;
      if (prev.won) continue;
      lossesFollowed += 1;
      const gap =
        facts[i]!.startDateTime - (prev.startDateTime + prev.durationSeconds);
      if (gap < 600) instantRequeues += 1;
    }
    const night =
      facts.filter((f) => localHour(f.startDateTime, offsetMinutes) < 6)
        .length / facts.length;
    const requeue =
      lossesFollowed > 0 ? instantRequeues / lossesFollowed : undefined;
    const parts = [
      requeue !== undefined
        ? `requeue <10min after a loss: ${pct(requeue)}`
        : undefined,
      `night games (00–06): ${pct(night)}`,
    ].filter((p): p is string => p !== undefined);
    return { requeue, night, label: parts.join(", "), sample: facts.length };
  };
  const b = describe(best);
  const w = describe(worst);
  const requeueDelta =
    b.requeue !== undefined && w.requeue !== undefined
      ? Math.abs(b.requeue - w.requeue)
      : 0;
  return {
    result: {
      finding: {
        factor: "session-cadence",
        title: "Session cadence",
        best: { label: b.label, sample: b.sample },
        worst: { label: w.label, sample: w.sample },
        insight:
          "queue habits differed between the stretches — a correlation to test, not a proven cause.",
      },
      strength: Math.max(requeueDelta, Math.abs(b.night - w.night)),
      focus:
        requeueDelta >= Math.abs(b.night - w.night)
          ? "For the next 2 weeks: after a loss, wait at least 10 minutes before queuing again."
          : "For the next 2 weeks: no ranked games between midnight and 6:00 — then compare winrates.",
    },
  };
}

function partyShare(best: MatchFacts[], worst: MatchFacts[]): FactorOutcome {
  const describe = (facts: MatchFacts[]) => {
    const known = facts.filter((f) => f.inParty !== undefined);
    // Same bar as the other factors: at least half the window must carry data.
    if (known.length * 2 < facts.length) return undefined;
    return {
      share: known.filter((f) => f.inParty === true).length / known.length,
      sample: known.length,
    };
  };
  const b = describe(best);
  const w = describe(worst);
  if (b === undefined || w === undefined) {
    return { dropped: "party/solo flag unavailable from the data source" };
  }
  const bestMode = b.share >= 0.5 ? "with a party" : "solo";
  return {
    result: {
      finding: {
        factor: "party-share",
        title: "Party vs solo",
        best: { label: `${pct(b.share)} in party`, sample: b.sample },
        worst: { label: `${pct(w.share)} in party`, sample: w.sample },
        insight:
          "queue mode differed between the stretches — a correlation to test, not a proven cause.",
      },
      strength: Math.abs(b.share - w.share),
      focus: `Next 10 games: queue ${bestMode}, like in your best stretch.`,
    },
  };
}

interface MetricSpec {
  key: "goldPerMinute" | "deaths" | "lastHitsAtTen" | "killParticipation";
  short: string;
  format: (v: number) => string;
}

const PERFORMANCE_METRICS: MetricSpec[] = [
  { key: "goldPerMinute", short: "GPM", format: (v) => `${Math.round(v)}` },
  { key: "deaths", short: "deaths", format: (v) => v.toFixed(1) },
  { key: "lastHitsAtTen", short: "cs@10", format: (v) => v.toFixed(0) },
  { key: "killParticipation", short: "KP", format: (v) => pct(v) },
];

function performanceMedian(
  best: MatchFacts[],
  worst: MatchFacts[],
  all: MatchFacts[],
): FactorOutcome {
  const values = (facts: MatchFacts[], key: MetricSpec["key"]): number[] =>
    facts.map((f) => f[key]).filter((v): v is number => v !== undefined);

  const parts: { spec: MetricSpec; b: number; w: number; history: number }[] =
    [];
  for (const spec of PERFORMANCE_METRICS) {
    const bVals = values(best, spec.key);
    const wVals = values(worst, spec.key);
    // Require the metric on at least half of each window — else omit it.
    if (bVals.length * 2 < best.length || wVals.length * 2 < worst.length) {
      continue;
    }
    const b = median(bVals);
    const w = median(wVals);
    const history = median(values(all, spec.key));
    if (b === undefined || w === undefined || history === undefined) continue;
    parts.push({ spec, b, w, history });
  }
  if (parts.length === 0) {
    return { dropped: "no performance metric present on enough games" };
  }

  const label = (pick: (p: (typeof parts)[number]) => number) =>
    parts.map((p) => `${p.spec.short} ${p.spec.format(pick(p))}`).join(" · ");
  // The strongest relative deviation between windows decides the signal.
  let top = parts[0]!;
  let strength = 0;
  for (const p of parts) {
    const scale = Math.abs(p.history) > 1e-9 ? Math.abs(p.history) : 1;
    const deviation = Math.abs(p.b - p.w) / scale;
    if (deviation > strength) {
      strength = deviation;
      top = p;
    }
  }
  const deathsPart = parts.find((p) => p.spec.key === "deaths");
  return {
    result: {
      finding: {
        factor: "performance-median",
        title: "Performance vs your own median",
        best: { label: label((p) => p.b), sample: best.length },
        worst: { label: label((p) => p.w), sample: worst.length },
        insight: `${top.spec.short} moved the most between the stretches (your history median is ${top.spec.format(top.history)}) — a correlation to test, not a proven cause.`,
      },
      strength: Math.min(strength, 1),
      focus:
        deathsPart !== undefined
          ? `Next 10 games: keep deaths at or below ${deathsPart.spec.format(deathsPart.b)} — your best-stretch median.`
          : `Next 10 games: hold ${top.spec.short} at your best-stretch level (${top.spec.format(top.b)}).`,
    },
  };
}

function gameDuration(best: MatchFacts[], worst: MatchFacts[]): FactorOutcome {
  const describe = (facts: MatchFacts[]) => {
    const minutes = facts.map((f) => f.durationSeconds / 60);
    const med = median(minutes)!;
    const longShare = minutes.filter((m) => m > 45).length / minutes.length;
    return {
      med,
      longShare,
      label: `${med.toFixed(0)} min median (${pct(longShare)} over 45 min)`,
      sample: facts.length,
    };
  };
  const b = describe(best);
  const w = describe(worst);
  return {
    result: {
      finding: {
        factor: "game-duration",
        title: "Game length",
        best: { label: b.label, sample: b.sample },
        worst: { label: w.label, sample: w.sample },
        insight:
          "game length distribution differed between the stretches — a correlation to test, not a proven cause.",
      },
      strength: Math.max(
        Math.abs(b.med - w.med) / 45,
        Math.abs(b.longShare - w.longShare),
      ),
      focus:
        "Next 10 games: when you are ahead, look for a closing push before the 45-minute mark instead of letting the game drift.",
    },
  };
}

// ---------------------------------------------------------------------------

/**
 * Selects the best/worst windows over a chronologically ordered history and
 * compares the pre-registered factors between them.
 *
 * @throws PeriodAnalysisError NO_HISTORY (< {@link MIN_HISTORY_GAMES} games)
 * @throws PeriodAnalysisError WINDOWS_INDISTINGUISHABLE (winrate gap below
 *   {@link MIN_WINRATE_GAP} — no honest signal, never fabricated findings)
 */
export function analyzePeriod(
  steamAccountId: number,
  history: MatchFacts[],
  options: PeriodAnalysisOptions = {},
): PeriodReport {
  const facts = [...history].sort((a, b) => a.startDateTime - b.startDateTime);
  if (facts.length < MIN_HISTORY_GAMES) {
    throw new PeriodAnalysisError(
      "NO_HISTORY",
      `Period analysis needs at least ${MIN_HISTORY_GAMES} ranked matches; this account has ${facts.length}. Play more ranked games and try again.`,
    );
  }

  const window =
    facts.length >= SHORT_HISTORY_GAMES ? WINDOW_TARGET : WINDOW_MIN;
  let bestStart = 0;
  let worstStart = 0;
  let bestWins = -1;
  let worstWins = window + 1;
  let wins = 0;
  for (let i = 0; i < facts.length; i += 1) {
    if (facts[i]!.won) wins += 1;
    if (i < window - 1) continue;
    if (i >= window && facts[i - window]!.won) wins -= 1;
    const start = i - window + 1;
    // Ties resolve to the most recent stretch — recent habits matter more.
    if (wins >= bestWins) {
      bestWins = wins;
      bestStart = start;
    }
    if (wins <= worstWins) {
      worstWins = wins;
      worstStart = start;
    }
  }

  if ((bestWins - worstWins) / window < MIN_WINRATE_GAP) {
    throw new PeriodAnalysisError(
      "WINDOWS_INDISTINGUISHABLE",
      "Winrate is steady across this history — no best/worst stretch stands out yet, so there is nothing honest to compare. Check back after more ranked games.",
    );
  }

  const bestFacts = facts.slice(bestStart, bestStart + window);
  const worstFacts = facts.slice(worstStart, worstStart + window);
  const best = toWindow("best", bestFacts);
  const worst = toWindow("worst", worstFacts);

  const coverage: string[] = [];
  if (facts.length < SHORT_HISTORY_GAMES) {
    coverage.push(
      `short history (${facts.length} games) — windows are noisier than usual`,
    );
  }
  if (Math.abs(bestStart - worstStart) < window) {
    coverage.push("best and worst windows overlap");
  }

  const offset = options.timezoneOffsetMinutes ?? 0;
  const outcomes: FactorOutcome[] = [
    heroPool(bestFacts, worstFacts),
    roleStability(bestFacts, worstFacts),
    sessionCadence(bestFacts, worstFacts, offset),
    partyShare(bestFacts, worstFacts),
    performanceMedian(bestFacts, worstFacts, facts),
    gameDuration(bestFacts, worstFacts),
  ];
  for (const outcome of outcomes) {
    if (outcome.dropped !== undefined) coverage.push(outcome.dropped);
  }

  const ranked = outcomes
    .map((o) => o.result)
    .filter((r): r is FactorResult => r !== undefined)
    .sort((a, b) => b.strength - a.strength)
    .slice(0, MAX_FINDINGS);

  // hero-pool / performance / duration always compute, so ≥3 findings exist
  // structurally — the 2-minimum in the spec never needs padding.
  return {
    steamAccountId,
    historyGames: facts.length,
    best,
    worst,
    findings: ranked.map((r) => r.finding),
    developmentFocus: ranked[0]!.focus,
    dataCoverage: coverage.length > 0 ? coverage.join("; ") : undefined,
  };
}

/** Compile-time pin: every finding factor comes from the registered list. */
export const REGISTERED_PERIOD_FACTORS: readonly PeriodFactorId[] =
  PERIOD_FACTORS;

/**
 * Deep-payload enrichment for window matches (SPEC-0002) and for the games a
 * focus is tracked over (SPEC-0006): cs@10, kill participation and laning
 * deaths come from the full match, not the summary row. Returns only what the
 * payload actually carries — absent data stays absent.
 */
export function matchFactsEnrichment(
  match: Match,
  steamAccountId: number,
): Pick<MatchFacts, "lastHitsAtTen" | "killParticipation" | "laningDeaths"> {
  const self = match.players.find((p) => p.steamAccountId === steamAccountId);
  if (self === undefined) return {};
  const teamKills = match.players
    .filter((p) => p.isRadiant === self.isRadiant)
    .reduce((sum, p) => sum + p.kills, 0);
  return {
    lastHitsAtTen: self.lastHitsAtTen,
    killParticipation:
      teamKills > 0
        ? Math.min(1, (self.kills + self.assists) / teamKills)
        : undefined,
    // The laning phase ends at 10:00 (dota-domain); an unparsed match carries
    // no death times at all, and the metric then stays absent.
    laningDeaths:
      self.deathTimes === undefined
        ? undefined
        : self.deathTimes.filter((time) => time < LANING_END_SECONDS).length,
  };
}
