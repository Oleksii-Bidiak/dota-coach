import type { PlayerPerformance } from "../domain/match";
import { bracketPairLabel, type Bracket, type Role } from "../domain/player";
import type { CoachInsight, GameFocus } from "../domain/report";
import { detectorMessages } from "../i18n/detectors";
import type { Locale } from "../i18n/locale";
import {
  benchmarkAtMinute,
  compareToBenchmark,
  comparisonMinute,
  type HeroBenchmark,
} from "./benchmark";
import { bracketComparisonLesson } from "./lessons/bracketComparison";
import {
  deathAttributionLesson,
  laningKillersSummary,
  type AttributedDeath,
} from "./lessons/deathAttribution";
import { formatMatchClock, phaseOf } from "./phases";

/** Everything a detector may look at besides the player's own numbers. */
export interface DetectorContext {
  durationSeconds: number;
  bracket: Bracket;
  role: Role;
  /** Language every emitted string renders in (SPEC-0007); absent = "en". */
  locale?: Locale;
  benchmark?: HeroBenchmark;
  /** Total kills by the player's team, for kill participation. */
  teamKills: number;
  /** The player's deaths traced to killers (SPEC-0005 §1); absent = no killer data. */
  attributedDeaths?: AttributedDeath[];
  /**
   * Hero ids of the opposing draft — a §2 matchup card only attaches when its
   * hero actually played in this match (attachment rule (a)).
   */
  enemyHeroIds?: readonly number[];
  /** One bracket pair up, for §3 comparison lessons; absent = top pair or unavailable. */
  higherBenchmark?: HeroBenchmark;
}

/**
 * A focus candidate: GameFocus minus insightId — the analyzer completes it
 * from the finding's own insight. Targets always come from real numbers
 * (benchmark, role threshold, or the player's achieved standard).
 */
export type FocusCandidate = Omit<GameFocus, "insightId">;

/** A detector verdict: the insight plus an optional next-game focus candidate. */
export interface Finding {
  insight: CoachInsight;
  /** Measurable goal candidate; the analyzer picks at most one across all findings. */
  focus?: FocusCandidate;
}

/**
 * A detector inspects one aspect of the performance and either returns a
 * grounded finding or stays silent. Silence means "no data" or "unremarkable"
 * — never guess (spec 0001).
 *
 * SPEC-0003: every v1a detector emits `kind: "observation"` — facts and
 * numbers, zero advice. A detector may only emit `kind: "coaching"` when it
 * can fill a complete Lesson (why + action + source); the teaching sources
 * arrive with SPEC-0005.
 */
export type Detector = (
  player: PlayerPerformance,
  ctx: DetectorContext,
) => Finding | undefined;

const isCore = (role: Role): role is "pos1" | "pos2" | "pos3" =>
  role === "pos1" || role === "pos2" || role === "pos3";

/** Deaths before 10:00, with timestamps — the classic "lane died to rotations". */
export const laningDeaths: Detector = (player, ctx) => {
  const m = detectorMessages[ctx.locale ?? "en"];
  const times = player.deathTimes;
  if (times === undefined) return undefined;
  const laning = times.filter((t) => phaseOf(t) === "laning");
  if (laning.length === 0) {
    return {
      insight: {
        id: "laning.deaths",
        phase: "laning",
        severity: "strength",
        kind: "observation",
        title: m.deathlessLaningTitle,
        evidence: m.deathlessLaningEvidence,
        timestamps: [],
      },
      // Hold-the-standard focus: the target is the player's own achieved 0.
      focus: {
        text: m.deathlessLaningFocus,
        metricId: "laningDeaths",
        comparator: "<=",
        target: 0,
      },
    };
  }
  if (laning.length < 2) return undefined; // one early death is unremarkable
  const clocks = laning.map(formatMatchClock).join(", ");

  // SPEC-0005 §1/§2: the lesson fires only on an unambiguous repeated-killer
  // pattern, and only when a source can explain it (the rotation rule, or a
  // matchup card for this enemy); otherwise the killer facts land in evidence
  // and the insight stays an observation.
  const lesson =
    ctx.attributedDeaths === undefined
      ? undefined
      : deathAttributionLesson(ctx.attributedDeaths, ctx.locale, {
          enemyHeroIds: ctx.enemyHeroIds ?? [],
          role: ctx.role,
        });
  const killers =
    ctx.attributedDeaths === undefined
      ? undefined
      : laningKillersSummary(ctx.attributedDeaths, ctx.locale);
  const evidence = m.laningDeathsEvidence(laning.length, clocks);

  return {
    insight: {
      id: "laning.deaths",
      phase: "laning",
      severity: laning.length >= 3 ? "major" : "minor",
      kind: lesson === undefined ? "observation" : "coaching",
      title:
        laning.length >= 3
          ? m.laningDeathsTitleMajor
          : m.laningDeathsTitleMinor,
      evidence:
        lesson === undefined && killers !== undefined
          ? `${evidence} ${killers}`
          : evidence,
      lesson,
      timestamps: laning,
    },
    focus: {
      text: m.laningDeathsFocus,
      metricId: "laningDeaths",
      comparator: "<=",
      target: 1,
    },
  };
};

/**
 * Fallback thresholds for cs@10, used only when the bracket has no minute-10
 * bucket to compare against. Role-aware heuristics, deliberately forgiving
 * below Ancient. Kept so the detector is exactly as it was before SPEC-0009
 * whenever the benchmark is missing — the change adds a better reference, it
 * does not remove the old one.
 */
const CS_AT_TEN = {
  pos1: { major: 35, minor: 45, strength: 55 },
  pos2: { major: 35, minor: 45, strength: 55 },
  pos3: { major: 25, minor: 35, strength: 45 },
} as const;

/** The minute cs@10 is, by definition, measured at. */
const LANING_MINUTE = 10;

export const laningLastHits: Detector = (player, ctx) => {
  const m = detectorMessages[ctx.locale ?? "en"];
  if (!isCore(ctx.role)) return undefined;
  const cs = player.lastHitsAtTen;
  if (cs === undefined) return undefined;

  const bucket = benchmarkAtMinute(ctx.benchmark, LANING_MINUTE);
  const delta = compareToBenchmark(cs, bucket?.lastHits);

  let severity: CoachInsight["severity"];
  let title: string;
  let evidence: string;
  let target: number;

  if (delta !== undefined && bucket !== undefined) {
    // Bracket-relative: a player at their bracket's average gets no insight,
    // which is the point — the product compares like with like (ADR-0005).
    if (delta.deltaPct <= -20) severity = "major";
    else if (delta.deltaPct <= -10) severity = "minor";
    else if (delta.deltaPct >= 15) severity = "strength";
    else return undefined;
    target = Math.round(delta.benchmark);
    title =
      severity === "major"
        ? m.lastHitsTitleMajor
        : severity === "minor"
          ? m.lastHitsTitleMinor
          : m.lastHitsTitleStrength;
    evidence = m.lastHitsBenchmarkEvidence(
      cs,
      target,
      bracketPairLabel(ctx.bracket),
      ctx.benchmark?.role,
      bucket.matchCount,
      delta.deltaPct,
    );
  } else {
    const t = CS_AT_TEN[ctx.role];
    if (cs < t.major) {
      severity = "major";
      title = m.lastHitsTitleMajor;
    } else if (cs < t.minor) {
      severity = "minor";
      title = m.lastHitsTitleMinor;
    } else if (cs >= t.strength) {
      severity = "strength";
      title = m.lastHitsTitleStrength;
    } else {
      return undefined;
    }
    target = t.strength;
    evidence = m.lastHitsEvidence(cs, ctx.role);
  }

  return {
    insight: {
      id: "laning.last-hits",
      phase: "laning",
      severity,
      kind: "observation",
      title,
      evidence,
      timestamps: [],
    },
    focus:
      severity === "strength"
        ? undefined
        : {
            text: m.lastHitsFocus(target),
            metricId: "csAtTen",
            comparator: ">=",
            target,
          },
  };
};

/** Games shorter than this make a farm comparison noise, not a signal. */
const MIN_FARM_MINUTE = 15;

/**
 * Last hits vs the bracket average at the same match minute (cores only).
 *
 * Replaces the GPM comparison, which could never fire: STRATZ returns
 * `goldPerMinute: null` on its aggregates, so `metrics.gpm` was always
 * undefined and this detector had been silent since it shipped (SPEC-0009).
 *
 * No focus: "reach N last hits" depends on how long the game runs, so it is not
 * a fair goal to hold a player to. The cs@10 focus stays the trackable one.
 */
export const farmSpeed: Detector = (player, ctx) => {
  if (!isCore(ctx.role)) return undefined;
  const minute = comparisonMinute(ctx.durationSeconds);
  if (minute < MIN_FARM_MINUTE) return undefined;
  const playerLastHits = player.lastHitsByMinute?.[minute];
  if (playerLastHits === undefined) return undefined;
  const bucket = benchmarkAtMinute(ctx.benchmark, minute);
  const delta = compareToBenchmark(playerLastHits, bucket?.lastHits);
  if (delta === undefined || bucket === undefined) return undefined;
  const m = detectorMessages[ctx.locale ?? "en"];
  let severity: CoachInsight["severity"];
  if (delta.deltaPct <= -20) severity = "major";
  else if (delta.deltaPct <= -10) severity = "minor";
  // Stricter than the deficit thresholds on purpose: false praise costs more
  // trust than a missed compliment (analysis-quality).
  else if (delta.deltaPct >= 15) severity = "strength";
  else return undefined;
  const bench = Math.round(delta.benchmark);
  return {
    insight: {
      id: "mid.farm",
      phase: "mid",
      severity,
      kind: "observation",
      title: severity === "strength" ? m.farmTitleStrength : m.farmTitleDeficit,
      evidence: m.farmEvidence(
        playerLastHits,
        formatMatchClock(minute * 60),
        bench,
        bracketPairLabel(ctx.bracket),
        ctx.benchmark?.role,
        bucket.matchCount,
        delta.deltaPct,
      ),
      metric: { value: playerLastHits, benchmark: bench, unit: "cs" },
      timestamps: [],
    },
  };
};

/**
 * XPM vs the bracket average. Deficits only — a farm strength is already
 * reported by farmSpeed and two near-identical strengths crowd the report.
 */
export const xpDevelopment: Detector = (player, ctx) => {
  if (!isCore(ctx.role)) return undefined;
  const delta = compareToBenchmark(
    player.experiencePerMinute,
    ctx.benchmark?.metrics.xpm,
  );
  if (delta === undefined || delta.deltaPct > -10) return undefined;
  const m = detectorMessages[ctx.locale ?? "en"];
  const bench = Math.round(delta.benchmark);
  return {
    insight: {
      id: "mid.xpm",
      phase: "mid",
      severity: delta.deltaPct <= -20 ? "major" : "minor",
      kind: "observation",
      title: m.xpTitle,
      evidence: m.xpEvidence(
        player.experiencePerMinute,
        bench,
        ctx.bracket,
        delta.deltaPct,
      ),
      metric: {
        value: player.experiencePerMinute,
        benchmark: bench,
        unit: "XPM",
      },
      timestamps: [],
    },
    focus: {
      text: m.xpFocus(bench),
      metricId: "xpm",
      comparator: ">=",
      target: bench,
    },
  };
};

/**
 * Deaths up to `minute`, or undefined when we cannot know them honestly.
 * Exact from `deathTimes`; without it the whole-game total is only usable when
 * the game ENDED inside the window — otherwise a 50-minute game's deaths would
 * be measured against a 35-minute benchmark (SPEC-0009 §B).
 */
function deathsUpToMinute(
  player: PlayerPerformance,
  minute: number,
  durationSeconds: number,
): number | undefined {
  if (player.deathTimes !== undefined) {
    return player.deathTimes.filter((time) => time <= minute * 60).length;
  }
  return durationSeconds <= (minute + 1) * 60 ? player.deaths : undefined;
}

/** Deaths vs the bracket average at the same match minute (fewer is better). */
export const deathsTotal: Detector = (player, ctx) => {
  const minute = comparisonMinute(ctx.durationSeconds);
  const deaths = deathsUpToMinute(player, minute, ctx.durationSeconds);
  if (deaths === undefined) return undefined;
  const delta = compareToBenchmark(
    deaths,
    benchmarkAtMinute(ctx.benchmark, minute)?.deaths,
  );
  if (delta === undefined) return undefined;
  const m = detectorMessages[ctx.locale ?? "en"];
  let severity: CoachInsight["severity"];
  if (delta.deltaPct >= 40) severity = "major";
  else if (delta.deltaPct >= 20) severity = "minor";
  else if (delta.deltaPct <= -25 && deaths <= 6) severity = "strength";
  else return undefined;
  const bench = Math.round(delta.benchmark);
  const clock = formatMatchClock(minute * 60);
  // SPEC-0005 §3: a deficit gains a higher-bracket comparison lesson when
  // both samples are big enough; strengths need no prescription (rule 5).
  const lesson =
    severity === "strength"
      ? undefined
      : bracketComparisonLesson(
          deaths,
          minute,
          ctx.bracket,
          ctx.benchmark,
          ctx.higherBenchmark,
          ctx.locale,
        );
  return {
    insight: {
      id: "macro.deaths",
      phase: "macro",
      severity,
      kind: lesson === undefined ? "observation" : "coaching",
      title:
        severity === "strength" ? m.deathsTitleStrength : m.deathsTitleDeficit,
      evidence: m.deathsEvidence(deaths, bench, ctx.bracket, clock),
      metric: { value: deaths, benchmark: bench, unit: "deaths" },
      lesson,
      // Only the deaths the evidence actually counted.
      timestamps: (player.deathTimes ?? []).filter(
        (time) => time <= minute * 60,
      ),
    },
    focus:
      severity === "strength"
        ? undefined
        : {
            text: m.deathsFocus(bench, clock),
            metricId: "deaths",
            comparator: "<=",
            target: bench,
          },
  };
};

/** Share of the team's kills the player was part of. */
export const killParticipation: Detector = (player, ctx) => {
  const m = detectorMessages[ctx.locale ?? "en"];
  if (ctx.teamKills < 10) return undefined; // low-kill games make the ratio noise
  const involved = player.kills + player.assists;
  const share = involved / ctx.teamKills;
  let severity: CoachInsight["severity"];
  if (share >= 0.7) severity = "strength";
  else if (share < 0.4) severity = "major";
  else if (share < 0.5) severity = "minor";
  else return undefined;
  return {
    insight: {
      id: "macro.kill-participation",
      phase: "macro",
      severity,
      kind: "observation",
      title:
        severity === "strength"
          ? m.killParticipationTitleStrength
          : m.killParticipationTitleDeficit,
      evidence: m.killParticipationEvidence(
        involved,
        ctx.teamKills,
        Math.round(share * 100),
      ),
      timestamps: [],
    },
    focus:
      severity === "strength"
        ? undefined
        : {
            text: m.killParticipationFocus,
            metricId: "killParticipation",
            comparator: ">=",
            target: 0.5,
          },
  };
};

/**
 * Insight id of the STRATZ IMP headline. Exported because «IMP is a headline
 * signal only» (analysis-quality rule) is enforced in two other places that
 * must not drift from this detector: the narrative payload drops it, and the
 * report's strength requirement does not count it.
 */
export const IMP_INSIGHT_ID = "macro.imp";

/** STRATZ IMP headline — impact vs the model's expectation. Pair with evidence, never alone. */
export const impHeadline: Detector = (player, ctx) => {
  const m = detectorMessages[ctx.locale ?? "en"];
  const imp = player.imp;
  if (imp === undefined) return undefined;
  if (imp >= 10) {
    return {
      insight: {
        id: IMP_INSIGHT_ID,
        phase: "macro",
        severity: "strength",
        kind: "observation",
        title: m.impTitlePositive,
        evidence: m.impEvidence(imp),
        timestamps: [],
      },
    };
  }
  if (imp <= -15) {
    return {
      insight: {
        id: IMP_INSIGHT_ID,
        phase: "macro",
        severity: "minor",
        kind: "observation",
        title: m.impTitleNegative,
        evidence: m.impEvidence(imp),
        timestamps: [],
      },
    };
  }
  return undefined;
};

/** Observer wards per 10 minutes for supports. */
export const supportVision: Detector = (player, ctx) => {
  const m = detectorMessages[ctx.locale ?? "en"];
  if (isCore(ctx.role)) return undefined;
  const wards = player.observerWardsPlaced;
  if (wards === undefined || ctx.durationSeconds <= 0) return undefined;
  const per10 = wards / (ctx.durationSeconds / 600);
  let severity: CoachInsight["severity"];
  if (per10 < 0.8) severity = "major";
  else if (per10 < 1.3) severity = "minor";
  else if (per10 >= 1.8) severity = "strength";
  else return undefined;
  return {
    insight: {
      id: "macro.vision",
      phase: "macro",
      severity,
      kind: "observation",
      title:
        severity === "strength" ? m.visionTitleStrength : m.visionTitleDeficit,
      evidence: m.visionEvidence(
        wards,
        formatMatchClock(ctx.durationSeconds),
        per10.toFixed(1),
        ctx.role,
      ),
      timestamps: [],
    },
    focus:
      severity === "strength"
        ? undefined
        : {
            text: m.visionFocus,
            metricId: "wardsPer10",
            comparator: ">=",
            target: 2,
          },
  };
};

/** All detectors, in report priority order (earlier ⇒ preferred when trimming). */
export const DETECTORS: readonly Detector[] = [
  laningDeaths,
  laningLastHits,
  farmSpeed,
  xpDevelopment,
  deathsTotal,
  killParticipation,
  supportVision,
  impHeadline,
];
