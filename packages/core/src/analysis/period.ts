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
import type { Locale } from "../i18n/locale";
import { periodMessages, type PeriodMessages } from "../i18n/period";
import { LANING_END_SECONDS } from "./phases";
import {
  GATE_SHUFFLES,
  percentile,
  scanWindows,
  shuffledGaps,
} from "./periodNull";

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
  /** Language of every rendered string (SPEC-0007). Defaults to "en". */
  locale?: Locale;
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
  /**
   * Human-readable gap note (goes to dataCoverage). Usually the reason the
   * whole factor was dropped, but a factor that still has something honest to
   * say may report a partial gap alongside its result.
   */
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

function heroPool(
  best: MatchFacts[],
  worst: MatchFacts[],
  m: PeriodMessages,
): FactorOutcome {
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
      label: m.heroPoolLabel(counts.size, pct(topShare)),
      sample: facts.length,
    };
  };
  const b = describe(best);
  const w = describe(worst);
  const direction =
    b.distinct === w.distinct
      ? m.heroPoolDirectionEqual(pct(b.topShare), pct(w.topShare))
      : b.distinct < w.distinct
        ? m.heroPoolDirectionNarrower
        : m.heroPoolDirectionWider;
  return {
    result: {
      finding: {
        factor: "hero-pool",
        title: m.heroPoolTitle,
        best: { label: b.label, sample: b.sample },
        worst: { label: w.label, sample: w.sample },
        insight: m.correlationInsight(direction),
      },
      strength: Math.max(
        Math.abs(b.topShare - w.topShare),
        Math.abs(b.distinct - w.distinct) / best.length,
      ),
      focus: m.heroPoolFocus(b.distinct),
    },
  };
}

function roleStability(
  best: MatchFacts[],
  worst: MatchFacts[],
  m: PeriodMessages,
): FactorOutcome {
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
    return { dropped: m.droppedRoles };
  }
  return {
    result: {
      finding: {
        factor: "role-stability",
        title: m.roleStabilityTitle,
        best: {
          label: m.roleStabilityLabel(pct(b.share), b.primary),
          sample: b.sample,
        },
        worst: {
          label: m.roleStabilityLabel(pct(w.share), w.primary),
          sample: w.sample,
        },
        insight:
          b.share >= w.share
            ? m.roleStabilityInsightBetter
            : m.roleStabilityInsightWorse,
      },
      strength: Math.abs(b.share - w.share),
      focus: m.roleStabilityFocus(b.primary, pct(b.share)),
    },
  };
}

function sessionCadence(
  best: MatchFacts[],
  worst: MatchFacts[],
  offsetMinutes: number,
  m: PeriodMessages,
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
      requeue !== undefined ? m.cadenceLabelRequeue(pct(requeue)) : undefined,
      m.cadenceLabelNight(pct(night)),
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
        title: m.cadenceTitle,
        best: { label: b.label, sample: b.sample },
        worst: { label: w.label, sample: w.sample },
        insight: m.cadenceInsight,
      },
      strength: Math.max(requeueDelta, Math.abs(b.night - w.night)),
      focus:
        requeueDelta >= Math.abs(b.night - w.night)
          ? m.cadenceFocusRequeue
          : m.cadenceFocusNight,
    },
  };
}

function partyShare(
  best: MatchFacts[],
  worst: MatchFacts[],
  m: PeriodMessages,
): FactorOutcome {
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
    return { dropped: m.droppedParty };
  }
  return {
    result: {
      finding: {
        factor: "party-share",
        title: m.partyTitle,
        best: { label: m.partyLabel(pct(b.share)), sample: b.sample },
        worst: { label: m.partyLabel(pct(w.share)), sample: w.sample },
        insight: m.partyInsight,
      },
      strength: Math.abs(b.share - w.share),
      focus: m.partyFocus(b.share >= 0.5),
    },
  };
}

interface MetricSpec {
  key: "goldPerMinute" | "deaths" | "lastHitsAtTen" | "killParticipation";
  format: (v: number) => string;
}

const PERFORMANCE_METRICS: MetricSpec[] = [
  { key: "goldPerMinute", format: (v) => `${Math.round(v)}` },
  { key: "deaths", format: (v) => v.toFixed(1) },
  { key: "lastHitsAtTen", format: (v) => v.toFixed(0) },
  { key: "killParticipation", format: (v) => pct(v) },
];

function performanceMedian(
  best: MatchFacts[],
  worst: MatchFacts[],
  all: MatchFacts[],
  m: PeriodMessages,
): FactorOutcome {
  const values = (facts: MatchFacts[], key: MetricSpec["key"]): number[] =>
    facts.map((f) => f[key]).filter((v): v is number => v !== undefined);

  // The games this factor claims a baseline over that are NOT one of the two
  // windows. Deep-payload metrics are enriched for window matches only
  // (SPEC-0002), so without this the "history median" of cs@10 or KP is the
  // median of the two most EXTREME stretches by construction — a number the
  // player cannot reproduce from their own history. Empty when the windows
  // already cover the whole history, and then the windows ARE the history.
  const windowMatchIds = new Set([...best, ...worst].map((f) => f.matchId));
  const between = all.filter((f) => !windowMatchIds.has(f.matchId));

  const parts: {
    spec: MetricSpec;
    b: number;
    w: number;
    history: number;
    historySample: number;
  }[] = [];
  /** Measurable in both windows but with no history to compare against. */
  const noBaseline: MetricSpec[] = [];
  for (const spec of PERFORMANCE_METRICS) {
    const bVals = values(best, spec.key);
    const wVals = values(worst, spec.key);
    // Require the metric on at least half of each window — else omit it.
    if (bVals.length * 2 < best.length || wVals.length * 2 < worst.length) {
      continue;
    }
    const b = median(bVals);
    const w = median(wVals);
    if (b === undefined || w === undefined) continue;
    // Same bar on the history between the windows: this factor is "vs your own
    // median", so a metric that has no median outside the windows has nothing
    // to be "vs".
    if (values(between, spec.key).length * 2 < between.length) {
      noBaseline.push(spec);
      continue;
    }
    const historyValues = values(all, spec.key);
    const history = median(historyValues);
    if (history === undefined) continue;
    parts.push({ spec, b, w, history, historySample: historyValues.length });
  }
  const shorts = (specs: MetricSpec[]): string =>
    specs.map((s) => m.performanceShorts[s.key]).join(", ");
  if (parts.length === 0) {
    return { dropped: m.droppedPerformance };
  }
  const dropped =
    noBaseline.length > 0
      ? m.droppedPerformanceBaseline(shorts(noBaseline))
      : undefined;

  const label = (pick: (p: (typeof parts)[number]) => number) =>
    parts
      .map(
        (p) => `${m.performanceShorts[p.spec.key]} ${p.spec.format(pick(p))}`,
      )
      .join(" · ");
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
    dropped,
    result: {
      finding: {
        factor: "performance-median",
        title: m.performanceTitle,
        best: { label: label((p) => p.b), sample: best.length },
        worst: { label: label((p) => p.w), sample: worst.length },
        insight: m.performanceInsight(
          m.performanceShorts[top.spec.key],
          top.spec.format(top.history),
          top.historySample,
        ),
      },
      strength: Math.min(strength, 1),
      focus:
        deathsPart !== undefined
          ? m.performanceFocusDeaths(deathsPart.spec.format(deathsPart.b))
          : m.performanceFocusHold(
              m.performanceShorts[top.spec.key],
              top.spec.format(top.b),
            ),
    },
  };
}

/**
 * Gap that ends a session. Measured on the founder's 1606 cached summaries
 * (2026-08-03): the inter-game gap histogram is bimodal — 714 gaps fall in
 * 10–30 min (in-session requeues) and 623 above 8 h (true breaks), with the
 * whole 30 min–8 h valley holding only 193. 3600 sits in that valley; the
 * rejected 1800 adds 90 borderline 30–60 min pauses as "new sessions" (a
 * long pause becomes a fresh sit-down), and 14400 merges 87 multi-hour
 * breaks into one session (dinner and back is "the same session"). Between
 * those, the opener/rest split barely moves: opener winrate 51.1–52.0% vs
 * rest 48.3–48.8% across all four candidates.
 */
export const SESSION_GAP_SECONDS = 3600;

/**
 * Match ids of games that START a session over a chronologically sorted
 * history: the gap since the previous game ENDED (same arithmetic as the
 * requeue check in {@link sessionCadence}) reaches `gapSeconds`. The
 * history's FIRST game is never included — whether it opened a session
 * depends on a game outside the fetched history, and unknown degrades to
 * omission, never a guess.
 */
export function sessionOpeners(
  sorted: readonly MatchFacts[],
  gapSeconds: number,
): Set<number> {
  const openers = new Set<number>();
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1]!;
    const gap =
      sorted[i]!.startDateTime - (prev.startDateTime + prev.durationSeconds);
    if (gap >= gapSeconds) openers.add(sorted[i]!.matchId);
  }
  return openers;
}

/**
 * Minimum session openers AND non-openers, per window / across the history.
 * The house "half the window" bar cannot apply here — a 20-game window holds
 * a median of 9 openers on the founder's history, and 0% of its 20-game
 * windows fall under 3 — so the bars exist for the opposite shape: marathon
 * sessions, where openers are scarce and a 2-opener "comparison" would be
 * noise wearing a split. On the founder's history (726 openers / 879 rest at
 * the 3600 gap) any history bar from 8 to 15 behaves identically — the value
 * only binds degenerate shapes: every-game-its-own-session (rest ≈ 0) and
 * one-long-sitting (openers ≈ 0). 10 is a judgment inside that indifferent
 * range, not a measurement: the smallest split where a double-digit winrate
 * difference outweighs a single flipped game (1/10 = 10 pp).
 */
const WARMUP_MIN_WINDOW_SPLIT = 3;
const WARMUP_MIN_HISTORY_SPLIT = 10;

function warmup(
  best: MatchFacts[],
  worst: MatchFacts[],
  all: MatchFacts[],
  m: PeriodMessages,
): FactorOutcome {
  const openers = sessionOpeners(all, SESSION_GAP_SECONDS);
  const firstId = all[0]!.matchId;
  const split = (facts: MatchFacts[]) => {
    const classified = facts.filter((f) => f.matchId !== firstId);
    const open = classified.filter((f) => openers.has(f.matchId));
    const rest = classified.filter((f) => !openers.has(f.matchId));
    return { open, rest };
  };
  const wins = (facts: MatchFacts[]) => facts.filter((f) => f.won).length;

  const history = split(all);
  if (
    history.open.length < WARMUP_MIN_HISTORY_SPLIT ||
    history.rest.length < WARMUP_MIN_HISTORY_SPLIT
  ) {
    return { dropped: m.droppedWarmup };
  }
  const b = split(best);
  const w = split(worst);
  for (const side of [b, w]) {
    if (
      side.open.length < WARMUP_MIN_WINDOW_SPLIT ||
      side.rest.length < WARMUP_MIN_WINDOW_SPLIT
    ) {
      return { dropped: m.droppedWarmup };
    }
  }

  const openWr = wins(history.open) / history.open.length;
  const restWr = wins(history.rest) / history.rest.length;
  const label = (side: { open: MatchFacts[]; rest: MatchFacts[] }) =>
    m.warmupLabel(
      wins(side.open),
      side.open.length,
      wins(side.rest),
      side.rest.length,
    );
  return {
    result: {
      finding: {
        factor: "warm-up",
        title: m.warmupTitle,
        // sample = the window's opener count: the scarce denominator of the
        // split, not the window size.
        best: { label: label(b), sample: b.open.length },
        worst: { label: label(w), sample: w.open.length },
        insight: m.warmupInsight(
          pct(openWr),
          history.open.length,
          pct(restWr),
          history.rest.length,
        ),
      },
      strength: Math.abs(openWr - restWr),
      focus: m.warmupFocus(openWr < restWr),
    },
  };
}

function gameDuration(
  best: MatchFacts[],
  worst: MatchFacts[],
  m: PeriodMessages,
): FactorOutcome {
  const describe = (facts: MatchFacts[]) => {
    const minutes = facts.map((f) => f.durationSeconds / 60);
    const med = median(minutes)!;
    const longShare =
      minutes.filter((mins) => mins > 45).length / minutes.length;
    return {
      med,
      longShare,
      label: m.durationLabel(med.toFixed(0), pct(longShare)),
      sample: facts.length,
    };
  };
  const b = describe(best);
  const w = describe(worst);
  return {
    result: {
      finding: {
        factor: "game-duration",
        title: m.durationTitle,
        best: { label: b.label, sample: b.sample },
        worst: { label: w.label, sample: w.sample },
        insight: m.durationInsight,
      },
      strength: Math.max(
        Math.abs(b.med - w.med) / 45,
        Math.abs(b.longShare - w.longShare),
      ),
      focus: m.durationFocus,
    },
  };
}

// ---------------------------------------------------------------------------

/**
 * Selects the best/worst windows over a chronologically ordered history and
 * compares the pre-registered factors between them.
 *
 * @throws PeriodAnalysisError NO_HISTORY (< {@link MIN_HISTORY_GAMES} games)
 * @throws PeriodAnalysisError WINDOWS_INDISTINGUISHABLE (the real gap does
 *   not beat the p95 of the player's own shuffled win/loss order — the
 *   stretches are indistinguishable from the player's own noise; no honest
 *   signal, never fabricated findings)
 */
export function analyzePeriod(
  steamAccountId: number,
  history: MatchFacts[],
  options: PeriodAnalysisOptions = {},
): PeriodReport {
  const m = periodMessages[options.locale ?? "en"];
  const facts = [...history].sort((a, b) => a.startDateTime - b.startDateTime);
  if (facts.length < MIN_HISTORY_GAMES) {
    throw new PeriodAnalysisError(
      "NO_HISTORY",
      m.errorNoHistory(MIN_HISTORY_GAMES, facts.length),
    );
  }

  const window =
    facts.length >= SHORT_HISTORY_GAMES ? WINDOW_TARGET : WINDOW_MIN;
  const won = facts.map((f) => f.won);
  const { bestStart, worstStart, gap } = scanWindows(won, window);

  // The gate (SPEC-0002, founder decision 2026-07-30): windows are shown only
  // when the real gap STRICTLY beats the p95 of the player's own reshuffled
  // win/loss order — ties fail, the conservative direction. The old fixed
  // 0.15 floor was measured meaningless (2026-07-29 sweep: shuffled histories
  // cleared it in 99–100% of runs at every size).
  const noiseP95 = percentile(shuffledGaps(won, window), 0.95)!;
  if (!(gap > noiseP95)) {
    throw new PeriodAnalysisError(
      "WINDOWS_INDISTINGUISHABLE",
      m.errorWindowsIndistinguishable(
        Math.round(gap * 100),
        Math.round(noiseP95 * 100),
        GATE_SHUFFLES,
      ),
    );
  }

  const bestFacts = facts.slice(bestStart, bestStart + window);
  const worstFacts = facts.slice(worstStart, worstStart + window);
  const best = toWindow("best", bestFacts);
  const worst = toWindow("worst", worstFacts);

  const coverage: string[] = [];
  if (facts.length < SHORT_HISTORY_GAMES) {
    coverage.push(m.coverageShortHistory(facts.length));
  }
  if (Math.abs(bestStart - worstStart) < window) {
    coverage.push(m.coverageWindowsOverlap);
  }

  const offset = options.timezoneOffsetMinutes ?? 0;
  const outcomes: FactorOutcome[] = [
    heroPool(bestFacts, worstFacts, m),
    roleStability(bestFacts, worstFacts, m),
    sessionCadence(bestFacts, worstFacts, offset, m),
    partyShare(bestFacts, worstFacts, m),
    performanceMedian(bestFacts, worstFacts, facts, m),
    gameDuration(bestFacts, worstFacts, m),
    warmup(bestFacts, worstFacts, facts, m),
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
    noiseGate: { realGap: gap, shuffledP95: noiseP95, shuffles: GATE_SHUFFLES },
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
