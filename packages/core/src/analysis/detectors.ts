import { heroName } from "../domain/heroNames";
import type { PlayerPerformance } from "../domain/match";
import {
  bracketPairLabel,
  isCoreRole,
  type Bracket,
  type Role,
} from "../domain/player";
import type { CoachInsight, GameFocus } from "../domain/report";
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
import type { DeadMapDeath } from "./deadMapDeath";
import type { LaneCreepDuel } from "./laneCreepDuel";
import type { NonHeroDeath } from "./nonHeroDeaths";
import type { TpZeroFinding } from "./tpDiscipline";
import { formatMatchClock, phaseOf } from "./phases";
import {
  ROTATION_DWELL_MIN_SECONDS,
  ROTATION_TRAVEL_MAX_SECONDS,
  type RotationDeath,
} from "./rotationDeath";
import type { RotationKill } from "./rotations";
import {
  SPACE_PUSHING_MIN_ENEMY_HALF_SHARE,
  type SpaceCreationAlliedFarm,
  type SpaceCreationRun,
} from "./spaceCreation";
import type { GiftedSpaceWindow } from "./giftedSpace";
import type { AlliedFarmCopy } from "../i18n/detectors";
import { concatRendered, refRenderer, type Rendered } from "./render";
import type { LessonSource } from "../domain/report";

/**
 * A lesson whose strings still carry their refs (SPEC-0031 emission shape —
 * lesson SOURCES return this; `insightWith` flattens it into the outward
 * `Lesson` plus the stored refs).
 */
export interface RenderedLesson {
  why: Rendered;
  action: Rendered;
  source: LessonSource;
}

/** Builds an insight from Rendered strings — text and refs in one motion. */
function insightWith(
  base: Omit<CoachInsight, "title" | "evidence" | "lesson" | "refs">,
  title: Rendered,
  evidence: Rendered,
  lesson?: RenderedLesson,
): CoachInsight {
  return {
    ...base,
    title: title.text,
    evidence: evidence.text,
    ...(lesson === undefined
      ? {}
      : {
          lesson: {
            why: lesson.why.text,
            action: lesson.action.text,
            source: lesson.source,
          },
        }),
    refs: {
      title: title.ref,
      evidence: evidence.ref,
      ...(lesson === undefined
        ? {}
        : { lessonWhy: lesson.why.ref, lessonAction: lesson.action.ref }),
    },
  };
}

/** A focus candidate from a Rendered goal text. */
function focusWith(
  text: Rendered,
  goal: Omit<FocusCandidate, "text" | "textRef">,
): FocusCandidate {
  return { text: text.text, textRef: text.ref, ...goal };
}

/** Everything a detector may look at besides the player's own numbers. */
export interface DetectorContext {
  durationSeconds: number;
  /**
   * Absent for an uncalibrated player (SPEC-0054). Nothing here reads it as a
   * fallback: every bracket LABEL below comes off the benchmark that produced
   * the comparison, so «no benchmark» and «no bracket clause» cannot drift
   * apart.
   */
  bracket?: Bracket;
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
  /**
   * The enemy CORE sharing this player's lane (SPEC-0024 §B). Resolved by the
   * analyzer, which is the only place that sees the whole match — the same
   * pattern `attributedDeaths` and `enemyHeroIds` follow.
   *
   * Absent when the pairing is ambiguous: an unresolved role on either side, or
   * two enemy cores in one lane after a swap. Silence beats a guessed opponent.
   */
  laneOpponent?: PlayerPerformance;
  /**
   * Every kill in the match that met the rotation rule (SPEC-0019 §A).
   * Resolved by the analyzer, and absent when any of the ten players lacks
   * death events — an understated count is a wrong number, not a partial one.
   */
  rotationKills?: readonly RotationKill[];
  /**
   * Every observer placement by the player's five, ascending (SPEC-0025 §A).
   * Resolved by the analyzer — the same pattern `laneOpponent` and `teamKills`
   * follow — and absent when ANY teammate is missing ward data, because one
   * missing player could hold the placement that closes a gap.
   */
  teamObserverTimes?: readonly number[];
  /**
   * The player's dead-map deaths (SPEC-0028), resolved by the analyzer from
   * captured playback. Absent when there is no playback for the match (the
   * normal case for every non-corpus player today) or when darkness is
   * unknowable (missing ward data); empty = judged, none qualified.
   */
  deadMapDeaths?: readonly DeadMapDeath[];
  /**
   * The player's rotation deaths (SPEC-0029), resolved by the analyzer from
   * captured playback with dead-map's deaths excluded (D2: one death, one
   * lesson). Absent when there is no playback, or when there is and the
   * VIEWER's own position stream is null (the vendor nulls a whole player past
   * its window); empty = judged, none qualified. No ward data is needed, so
   * darkness is never the reason.
   */
  rotationDeaths?: readonly RotationDeath[];
  /**
   * The player's solo-lane pressure runs (SPEC-0030), resolved by the
   * analyzer from captured playback. Absent when there is no playback, or when
   * the finder read it and could not judge it — a lobby that is not ten
   * players, or any player missing positions, death data or the viewer's CS
   * stream. Empty = judged, none qualified. Measured 2026-08-11: 4 of 160
   * covered matches land in the second case.
   */
  spaceCreationRuns?: readonly SpaceCreationRun[];
  /** Unconverted mirror windows (SPEC-0034 Stage B); absent without playback. */
  giftedSpaceWindows?: readonly GiftedSpaceWindow[];
  /**
   * The lane ranged-creep duel (SPEC-0039), resolved by the analyzer from our
   * own parse. Absent when there is no parse, when the viewer is not a core,
   * when the lane opponent is ambiguous, or when the lane was too short to
   * judge — all four are «this cannot be answered», never «it was fine».
   */
  laneCreepDuel?: LaneCreepDuel;
  /**
   * The viewer's deaths to something that was not an enemy hero (SPEC-0041).
   * Empty when the parse carries none; ABSENT is impossible — the finder
   * returns `[]` for a match with no parse, so a detector cannot mistake
   * "no parse" for "no such death". That distinction is made by the finder,
   * which has the stream, not by the detector, which does not.
   */
  nonHeroDeaths?: NonHeroDeath[];
  /**
   * TP-scroll discipline (SPEC-0043): present ONLY when it fired. Every
   * silence — no purchase stream, unresolved coarse role, a game under
   * 30:00, any TP bought, or the role×pair cell absent from the generated
   * table (thin, or zero-buying too common there) — is one `undefined`,
   * resolved by the analyzer. The cell inside carries the standing the copy
   * quotes; no fallback constant exists on this path.
   */
  tpDiscipline?: TpZeroFinding;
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

export const LANING_DEATHS_INSIGHT_ID = "laning.deaths";
export const LANING_LAST_HITS_INSIGHT_ID = "laning.last-hits";

/** Deaths before 10:00, with timestamps — the classic "lane died to rotations". */
export const laningDeaths: Detector = (player, ctx) => {
  const r = refRenderer("detector", ctx.locale ?? "en");
  const times = player.deathTimes;
  if (times === undefined) return undefined;
  const laning = times.filter((t) => phaseOf(t) === "laning");
  if (laning.length === 0) {
    const focusText = r("deathlessLaningFocus");
    return {
      insight: insightWith(
        {
          id: LANING_DEATHS_INSIGHT_ID,
          phase: "laning",
          severity: "strength",
          kind: "observation",
          timestamps: [],
        },
        r("deathlessLaningTitle"),
        r("deathlessLaningEvidence"),
      ),
      // Hold-the-standard focus: the target is the player's own achieved 0.
      focus: {
        text: focusText.text,
        textRef: focusText.ref,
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
  const evidence = r("laningDeathsEvidence", laning.length, clocks);

  // No focus here (01-06, D-03/D-08): `target: 1` was a bare-count threshold
  // with no derivation behind it — no fire rate stated, no rejected value
  // stated (`.claude/rules/analysis-quality.md` category-3 obligation) — and
  // it actively taught a position-4 player not to trade. The player's own
  // history already offers this exact goal, calibrated per-player, via the
  // focus catalog (`focusOffersFor` in `focuses/catalog.ts`, SPEC-0017); a
  // second, uncalibrated version here would just contradict it.
  return {
    insight: insightWith(
      {
        id: LANING_DEATHS_INSIGHT_ID,
        phase: "laning",
        severity: laning.length >= 3 ? "major" : "minor",
        kind: lesson === undefined ? "observation" : "coaching",
        timestamps: laning,
      },
      laning.length >= 3
        ? r("laningDeathsTitleMajor")
        : r("laningDeathsTitleMinor"),
      lesson === undefined && killers !== undefined
        ? concatRendered(" ", [evidence, killers])
        : evidence,
      lesson,
    ),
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
export const LANING_MINUTE = 10;

export const laningLastHits: Detector = (player, ctx) => {
  const r = refRenderer("detector", ctx.locale ?? "en");
  if (!isCoreRole(ctx.role)) return undefined;
  const cs = player.lastHitsAtTen;
  if (cs === undefined) return undefined;

  const bucket = benchmarkAtMinute(ctx.benchmark, LANING_MINUTE);
  const delta = compareToBenchmark(cs, bucket?.lastHits);

  let severity: CoachInsight["severity"];
  let title: Rendered;
  let evidence: Rendered;
  let target: number;

  // `ctx.benchmark !== undefined` is implied by `bucket` (the bucket is read
  // OFF the benchmark) and is named only so the bracket label below can come
  // from the benchmark itself rather than from a context field that may be
  // absent (SPEC-0054). Behaviour is unchanged.
  if (
    delta !== undefined &&
    bucket !== undefined &&
    ctx.benchmark !== undefined
  ) {
    // Bracket-relative: a player at their bracket's average gets no insight,
    // which is the point — the product compares like with like (ADR-0005).
    if (delta.deltaPct <= -20) severity = "major";
    else if (delta.deltaPct <= -10) severity = "minor";
    else if (delta.deltaPct >= 15) severity = "strength";
    else return undefined;
    target = Math.round(delta.benchmark);
    title =
      severity === "major"
        ? r("lastHitsTitleMajor")
        : severity === "minor"
          ? r("lastHitsTitleMinor")
          : r("lastHitsTitleStrength");
    evidence = r(
      "lastHitsBenchmarkEvidence",
      cs,
      target,
      bracketPairLabel(ctx.benchmark.bracket),
      ctx.benchmark.role,
      bucket.matchCount,
      delta.deltaPct,
    );
  } else {
    const t = CS_AT_TEN[ctx.role];
    if (cs < t.major) {
      severity = "major";
      title = r("lastHitsTitleMajor");
    } else if (cs < t.minor) {
      severity = "minor";
      title = r("lastHitsTitleMinor");
    } else if (cs >= t.strength) {
      severity = "strength";
      title = r("lastHitsTitleStrength");
    } else {
      return undefined;
    }
    evidence = r("lastHitsEvidence", cs, ctx.role);
  }

  // No focus here (01.2-03, REPORT-01 — the THIRD hit of the trade-blindness
  // class, after laningDeaths' two: 2026-08-18's retitle and 945feda's
  // 2026-08-21 withdrawal). `docs/specs/0082-laning-trade-context.md`
  // pre-registered a laningKills trade-context predicate and measured it
  // against the corpus (`pnpm probe:laning-trade`, 2026-08-23): it FIRED on
  // two of four clauses — B1 (base rate) at 73.1% >= a 0.70 ceiling, and B3
  // (usefulness ceiling) at 69.0% > a 50.0% ceiling on `laningLastHits`'s
  // own firing population (docs/DATA-VERDICTS.md's `laningKills` row). A
  // target derived from the bracket average cannot separate a genuine farm
  // deficit from a lane spent trading kills for last hits when more than two
  // in three of the detector's own worst cases already scored a kill before
  // 10:00 — that is not a special case to route around, it is the median
  // shape of this data. The player's own history already offers this exact
  // cs@10 goal, calibrated per-player, via the focus catalog
  // (`focusOffersFor` in `focuses/catalog.ts`, SPEC-0017); a second,
  // uncalibrated one here would just contradict it.
  return {
    insight: insightWith(
      {
        id: LANING_LAST_HITS_INSIGHT_ID,
        phase: "laning",
        severity,
        kind: "observation",
        timestamps: [],
      },
      title,
      evidence,
    ),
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
  if (!isCoreRole(ctx.role)) return undefined;
  const minute = comparisonMinute(ctx.durationSeconds);
  if (minute < MIN_FARM_MINUTE) return undefined;
  const playerLastHits = player.lastHitsByMinute?.[minute];
  if (playerLastHits === undefined) return undefined;
  const bucket = benchmarkAtMinute(ctx.benchmark, minute);
  const delta = compareToBenchmark(playerLastHits, bucket?.lastHits);
  // `ctx.benchmark` is implied by `bucket`; naming it lets the bracket label
  // below come off the benchmark itself (SPEC-0054). Behaviour unchanged.
  if (
    delta === undefined ||
    bucket === undefined ||
    ctx.benchmark === undefined
  )
    return undefined;
  const r = refRenderer("detector", ctx.locale ?? "en");
  let severity: CoachInsight["severity"];
  if (delta.deltaPct <= -20) severity = "major";
  else if (delta.deltaPct <= -10) severity = "minor";
  // Stricter than the deficit thresholds on purpose: false praise costs more
  // trust than a missed compliment (analysis-quality).
  else if (delta.deltaPct >= 15) severity = "strength";
  else return undefined;
  const bench = Math.round(delta.benchmark);
  return {
    insight: insightWith(
      {
        id: FARM_INSIGHT_ID,
        phase: "mid",
        severity,
        kind: "observation",
        metric: { value: playerLastHits, benchmark: bench, unit: "cs" },
        timestamps: [],
      },
      severity === "strength" ? r("farmTitleStrength") : r("farmTitleDeficit"),
      r(
        "farmEvidence",
        playerLastHits,
        formatMatchClock(minute * 60),
        bench,
        bracketPairLabel(ctx.benchmark.bracket),
        ctx.benchmark.role,
        bucket.matchCount,
        delta.deltaPct,
      ),
    ),
  };
};

/** Insight ids the suppression rule below matches on — literals drift, this does not. */
export const FARM_INSIGHT_ID = "mid.farm";
export const FARM_FLATLINE_INSIGHT_ID = "mid.farm-flatline";

/** A stall shorter than this is one lost fight, not a farming problem. */
const MIN_FLATLINE_MINUTES = 4;
/** Below this the bracket isn't farming either, so "behind" measures nothing. */
const MIN_BRACKET_RATE = 3;
/** Player gain as a share of the bracket's over the same window. */
const FLATLINE_SHARE = 0.35;
const FLATLINE_MAJOR_SHARE = 0.15;
/** Deaths are named only when they plausibly account for the window. */
const FLATLINE_DEATH_SHARE = 0.25;

interface FlatlineWindow {
  fromMinute: number;
  toMinute: number;
  playerGain: number;
  bracketGain: number;
}

/**
 * The longest window where the player's CS accrual fell far behind the
 * bracket's over the SAME minutes (SPEC-0024 §A).
 *
 * Relative, not absolute, and that is the whole design: "CS stopped for four
 * minutes" fires during every teamfight and permanently for supports. Measuring
 * both sides across one window makes the trigger falsifiable, and the
 * bracket-rate floor drops windows where nobody was farming.
 *
 * Picks the DEEPEST window (lowest share of the bracket's gain), with length as
 * the tie-break. SPEC-0024 said longest-first; that is wrong and the spec
 * records the correction. A player who stalls 12:00–16:00 and then farms at
 * exactly the bracket rate still passes the threshold at 12:00–18:00, so
 * longest-first reports a stall lasting two minutes longer than it did. Depth
 * first reports 12:00–16:00, and a genuine eight-minute stall still wins on the
 * tie-break because every sub-window shares its depth.
 *
 * Both edges must exist on both series — `benchmarkAtMinute` gives the exact
 * minute or nothing, never the nearest.
 */
function worstFlatline(
  series: readonly number[],
  benchmark: HeroBenchmark | undefined,
  lastMinute: number,
): FlatlineWindow | undefined {
  const csAt = (minute: number): number | undefined => series[minute];
  const benchAt = (minute: number): number | undefined =>
    benchmarkAtMinute(benchmark, minute)?.lastHits;

  let best: FlatlineWindow | undefined;
  for (let from = 0; from + MIN_FLATLINE_MINUTES <= lastMinute; from += 1) {
    const playerFrom = csAt(from);
    const benchFrom = benchAt(from);
    if (playerFrom === undefined || benchFrom === undefined) continue;

    for (let to = from + MIN_FLATLINE_MINUTES; to <= lastMinute; to += 1) {
      const playerTo = csAt(to);
      const benchTo = benchAt(to);
      if (playerTo === undefined || benchTo === undefined) continue;

      const span = to - from;
      const bracketGain = benchTo - benchFrom;
      if (bracketGain / span < MIN_BRACKET_RATE) continue;
      const playerGain = playerTo - playerFrom;
      if (playerGain > bracketGain * FLATLINE_SHARE) continue;

      // Strict `<`, so on an exact tie in both depth AND length the earlier
      // window wins — the stall the player hit first.
      const share = playerGain / bracketGain;
      const bestShare =
        best === undefined ? Infinity : best.playerGain / best.bracketGain;
      const bestSpan = best === undefined ? 0 : best.toMinute - best.fromMinute;
      if (share < bestShare || (share === bestShare && span > bestSpan)) {
        best = { fromMinute: from, toMinute: to, playerGain, bracketGain };
      }
    }
  }
  return best;
}

/**
 * Localizes a farm deficit in time — the thing tier-2 data exists for and the
 * pipeline was not doing (SPEC-0024 §A).
 *
 * Observation, never coaching: knowing WHEN farm stalled does not explain why,
 * and "farm better" is the banned generic. Deaths inside the window are named
 * when they are frequent enough to plausibly account for it, because that is a
 * fact from the same payload the player can check — but naming them is still
 * not a prescription.
 */
export const farmFlatline: Detector = (player, ctx) => {
  if (!isCoreRole(ctx.role)) return undefined;
  const series = player.lastHitsByMinute;
  if (series === undefined) return undefined;

  const lastMinute = Math.min(
    comparisonMinute(ctx.durationSeconds),
    series.length - 1,
  );
  const window = worstFlatline(series, ctx.benchmark, lastMinute);
  if (window === undefined) return undefined;

  const share = window.playerGain / window.bracketGain;
  const r = refRenderer("detector", ctx.locale ?? "en");
  const fromSeconds = window.fromMinute * 60;
  const toSeconds = window.toMinute * 60;

  // Deaths, not dead TIME: `timeDead` exists in the STRATZ schema but we have
  // never fetched it, and estimating a respawn timer would be fabrication.
  const deathsInWindow = (player.deathTimes ?? []).filter(
    (t) => t >= fromSeconds && t <= toSeconds,
  );
  const span = window.toMinute - window.fromMinute;
  const namesDeaths = deathsInWindow.length / span >= FLATLINE_DEATH_SHARE;

  return {
    insight: insightWith(
      {
        id: FARM_FLATLINE_INSIGHT_ID,
        phase: "mid",
        severity: share <= FLATLINE_MAJOR_SHARE ? "major" : "minor",
        kind: "observation",
        metric: {
          value: window.playerGain,
          benchmark: Math.round(window.bracketGain),
          unit: "cs",
        },
        timestamps: namesDeaths ? deathsInWindow : [],
      },
      r("farmFlatlineTitle"),
      r(
        "farmFlatlineEvidence",
        formatMatchClock(fromSeconds),
        formatMatchClock(toSeconds),
        window.playerGain,
        Math.round(window.bracketGain),
        namesDeaths
          ? deathsInWindow.map((t) => formatMatchClock(t))
          : undefined,
      ),
    ),
  };
};

export const LANE_CS_DIFF_INSIGHT_ID = "laning.lane-cs-diff";

/** Below this a lane difference is noise; both directions use the same bar. */
const MIN_LANE_CS_GAP = 15;
const MAJOR_LANE_CS_GAP = 30;

/**
 * Last hits at 10:00 against the player's actual lane opponent (SPEC-0024 §B).
 *
 * A stronger reference than a bracket average — same game, same patch, same
 * draft — and free, since every player's series is already mapped and only the
 * report player's was read. The pairing is resolved by the analyzer and absent
 * when ambiguous; this detector never guesses who was in the lane.
 */
export const laneCsDiff: Detector = (player, ctx) => {
  if (!isCoreRole(ctx.role)) return undefined;
  const opponent = ctx.laneOpponent;
  const mine = player.lastHitsAtTen;
  const theirs = opponent?.lastHitsAtTen;
  if (opponent === undefined || mine === undefined || theirs === undefined) {
    return undefined;
  }

  const gap = mine - theirs;
  if (Math.abs(gap) < MIN_LANE_CS_GAP) return undefined;

  const r = refRenderer("detector", ctx.locale ?? "en");
  let severity: CoachInsight["severity"];
  if (gap > 0) severity = "strength";
  else severity = gap <= -MAJOR_LANE_CS_GAP ? "major" : "minor";

  return {
    insight: insightWith(
      {
        id: LANE_CS_DIFF_INSIGHT_ID,
        phase: "laning",
        severity,
        kind: "observation",
        metric: { value: mine, benchmark: theirs, unit: "cs" },
        timestamps: [],
      },
      gap > 0 ? r("laneCsDiffTitleAhead") : r("laneCsDiffTitleBehind"),
      r("laneCsDiffEvidence", mine, theirs, heroName(opponent.heroId)),
    ),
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
  // `ctx.benchmark` is implied by `delta`; naming it lets the bracket in the
  // evidence come off the benchmark that produced the comparison (SPEC-0054).
  if (delta === undefined || ctx.benchmark === undefined) return undefined;
  const r = refRenderer("detector", ctx.locale ?? "en");
  // A deficit inside the window stands whatever came later — 10 deaths by
  // 35:00 is already 10. Praise does not: a game whose losing fight happened
  // at 41:00 must never be called clean because the first 35 minutes were.
  // Praise only what the window can see in full.
  const canPraise = deaths === player.deaths;
  let severity: CoachInsight["severity"];
  if (delta.deltaPct >= 40) severity = "major";
  else if (delta.deltaPct >= 20) severity = "minor";
  else if (delta.deltaPct <= -25 && deaths <= 6 && canPraise)
    severity = "strength";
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
          ctx.benchmark.bracket,
          ctx.benchmark,
          ctx.higherBenchmark,
          ctx.locale,
        );
  return {
    insight: insightWith(
      {
        id: "macro.deaths",
        phase: "macro",
        severity,
        kind: lesson === undefined ? "observation" : "coaching",
        metric: { value: deaths, benchmark: bench, unit: "deaths" },
        // Only the deaths the evidence actually counted.
        timestamps: (player.deathTimes ?? []).filter(
          (time) => time <= minute * 60,
        ),
      },
      severity === "strength"
        ? r("deathsTitleStrength")
        : r("deathsTitleDeficit"),
      r(
        "deathsEvidence",
        deaths,
        bench,
        ctx.benchmark.bracket,
        clock,
        player.deaths,
      ),
      lesson,
    ),
    focus:
      severity === "strength"
        ? undefined
        : focusWith(r("deathsFocus", bench, clock), {
            metricId: "deaths",
            comparator: "<=",
            target: bench,
          }),
  };
};

/** Share of the team's kills the player was part of. */
export const killParticipation: Detector = (player, ctx) => {
  const r = refRenderer("detector", ctx.locale ?? "en");
  if (ctx.teamKills < 10) return undefined; // low-kill games make the ratio noise
  const involved = player.kills + player.assists;
  const share = involved / ctx.teamKills;
  const sharePct = Math.round(share * 100);
  let severity: CoachInsight["severity"];
  if (share >= 0.7) severity = "strength";
  else if (share < 0.4) severity = "major";
  else if (share < 0.5) severity = "minor";
  else return undefined;
  return {
    insight: insightWith(
      {
        id: "macro.kill-participation",
        phase: "macro",
        severity,
        kind: "observation",
        // Deliberately NO `.metric` (CR-02, 01.2 code review, corrected).
        // Unlike macro.deaths/laneCsDiff/farmSpeed above, this detector never
        // reads ctx.benchmark, because `HeroBenchmark`
        // (analysis/benchmark.ts) carries no per-bracket kill/assist data at
        // all — there is no real benchmark to compare `share` against, ever.
        // A first attempt at this fix attached the detector's own calibrated
        // 50% cutoff as `metric.benchmark` so ReportView.tsx's stat cell
        // could render; it broke `reportUncalibrated.test.ts`'s
        // proxy-prohibition check (SPEC-0054: no insight may carry `.metric`
        // on an unresolved-bracket report) — the real signal that a flat
        // threshold standing in for `metric.benchmark` (documented on
        // `MetricComparison` as "the bracket+role benchmark") is exactly the
        // fabricated comparison `.claude/rules/analysis-quality.md` bars.
        // The share is still stated in plain text via `killParticipationEvidence`
        // below; it just cannot honestly become a `StatCell` today.
        timestamps: [],
      },
      severity === "strength"
        ? r("killParticipationTitleStrength")
        : r("killParticipationTitleDeficit"),
      r("killParticipationEvidence", involved, ctx.teamKills, sharePct),
    ),
    focus:
      severity === "strength"
        ? undefined
        : focusWith(r("killParticipationFocus"), {
            metricId: "killParticipation",
            comparator: ">=",
            target: 0.5,
          }),
  };
};

/**
 * Observer wards per 10 minutes for supports.
 *
 * The RATE stays observer-only (SPEC-0025 §B): observers are vision, sentries
 * are counter-vision, and folding both into one number would quietly loosen a
 * shipped threshold. The evidence names sentries because leaving them out
 * described 29% of the player's warding and read like broken data.
 */
export const supportVision: Detector = (player, ctx) => {
  const r = refRenderer("detector", ctx.locale ?? "en");
  if (isCoreRole(ctx.role)) return undefined;
  if (player.wardEvents === undefined || ctx.durationSeconds <= 0) {
    return undefined;
  }
  const wards = player.wardEvents.filter((w) => w.kind === "observer").length;
  const sentries = player.wardEvents.length - wards;
  const per10 = wards / (ctx.durationSeconds / 600);
  let severity: CoachInsight["severity"];
  if (per10 < 0.8) severity = "major";
  else if (per10 < 1.3) severity = "minor";
  else if (per10 >= 1.8) severity = "strength";
  else return undefined;
  return {
    insight: insightWith(
      {
        id: "macro.vision",
        phase: "macro",
        severity,
        kind: "observation",
        timestamps: [],
      },
      severity === "strength"
        ? r("visionTitleStrength")
        : r("visionTitleDeficit"),
      r(
        "visionEvidence",
        wards,
        sentries,
        formatMatchClock(ctx.durationSeconds),
        per10.toFixed(1),
        ctx.role,
      ),
    ),
    focus:
      severity === "strength"
        ? undefined
        : focusWith(r("visionFocus"), {
            metricId: "wardsPer10",
            comparator: ">=",
            target: 2,
          }),
  };
};

/**
 * An observer ward's lifetime. The constant that turns a gap into darkness.
 * Category-2 game constant (checked on patch 7.36); exported since SPEC-0028
 * so the dead-map finder judges "alive" by the same number.
 */
export const OBSERVER_LIFETIME_SECONDS = 360;
/**
 * Half an observer cycle with nothing at all. Calibrated, not guessed: over the
 * dev corpus this fires on 7.4% of the support games that have ward data, where
 * 120 s would fire on 17.1% — and two minutes without a ward is an ordinary
 * game, not a finding.
 */
const MIN_DARK_SECONDS = 180;
/** A full cycle with the map unlit. */
const MAJOR_DARK_SECONDS = 360;

interface DarkWindow {
  fromSeconds: number;
  toSeconds: number;
  /** The placement that expired into this window; absent for the pre-first-ward one. */
  previousPlacement?: number;
}

/**
 * The longest stretch with no observer alive anywhere, for one team
 * (SPEC-0025 §A).
 *
 * Placements are boundaries, with a virtual one at `-lifetime` so the stretch
 * before the team's first ward counts. Every number here is a LOWER bound on
 * the real darkness: a ward destroyed early only shortens its life, and
 * overlapping wards cannot extend the window because it is measured from the
 * last placement in the run.
 *
 * The final window — the one closed by the match ending — is deliberately not a
 * candidate. It was ended by the match, not by a choice, and measured over the
 * corpus it was 11 of the 20 windows over 240 s: a team that stops warding at
 * 29:00 in a game that ends at 39:00 is not blind, it is winning or dead.
 * (29:00 because the window is `next - (previous + lifetime)`: a ward placed at
 * 35:00 is still lit at the 39:00 horn.)
 */
function darkestVisionWindow(
  observerTimes: readonly number[],
  durationSeconds: number,
): DarkWindow | undefined {
  const boundaries = [
    -OBSERVER_LIFETIME_SECONDS,
    ...[...observerTimes].sort((a, b) => a - b),
    durationSeconds,
  ];
  let best: DarkWindow | undefined;
  let bestDark = 0;
  // Stops one pair early: the last pair closes at `durationSeconds`, which is
  // the match-end window this detector never reports.
  for (let i = 0; i + 2 < boundaries.length; i += 1) {
    const previous = boundaries[i] ?? 0;
    const next = boundaries[i + 1] ?? 0;
    const from = previous + OBSERVER_LIFETIME_SECONDS;
    if (next - from <= bestDark) continue;
    bestDark = next - from;
    best = {
      fromSeconds: from,
      toSeconds: next,
      ...(i === 0 ? {} : { previousPlacement: previous }),
    };
  }
  return best !== undefined && bestDark >= MIN_DARK_SECONDS ? best : undefined;
}

/**
 * A stretch where the team had no observer vision at all (SPEC-0025 §A).
 *
 * Supports only — the same guard `supportVision` uses. A pos1's report opening
 * with the team's warding would spend one of seven slots on someone else's job.
 *
 * Observation, never coaching: the window says WHEN the map was dark, not why
 * nobody lit it, and «ward more» is banned filler by name. The evidence carries
 * the player's own share of the team's observers so the finding is checkable
 * against their replay and reads as a fact about the game rather than an
 * accusation.
 */
export const visionGap: Detector = (player, ctx) => {
  if (isCoreRole(ctx.role)) return undefined;
  const observerTimes = ctx.teamObserverTimes;
  if (observerTimes === undefined || ctx.durationSeconds <= 0) return undefined;
  const window = darkestVisionWindow(observerTimes, ctx.durationSeconds);
  if (window === undefined) return undefined;

  const r = refRenderer("detector", ctx.locale ?? "en");
  const dark = window.toSeconds - window.fromSeconds;
  const mine = (player.wardEvents ?? []).filter(
    (w) => w.kind === "observer",
  ).length;

  return {
    insight: insightWith(
      {
        id: "macro.vision-gap",
        phase: "macro",
        severity: dark >= MAJOR_DARK_SECONDS ? "major" : "minor",
        kind: "observation",
        // The bracketing placements: real events, not the derived window edges.
        timestamps:
          window.previousPlacement === undefined
            ? [window.toSeconds]
            : [window.previousPlacement, window.toSeconds],
      },
      r("visionGapTitle"),
      r(
        "visionGapEvidence",
        formatMatchClock(window.fromSeconds),
        formatMatchClock(window.toSeconds),
        formatMatchClock(dark),
        window.previousPlacement === undefined
          ? undefined
          : formatMatchClock(window.previousPlacement),
        mine,
        observerTimes.length,
      ),
    ),
  };
};

/** Evidence lists at most this many dead-map deaths; severity counts them all. */
export const DEAD_MAP_MAX_LISTED = 3;

/**
 * Deaths on a dark map (SPEC-0028) — the first assertive tier-3 detector.
 *
 * The mechanism is fully in the data, which is what licenses `coaching`
 * («урок або мовчання»): the team had zero observers alive AND the named
 * killer covered ≥ a quarter of the map in the last minute. Both halves carry
 * timestamps the player can check against the replay. The finder (and every
 * silence rule) lives in `deadMapDeath.ts`; the analyzer resolves
 * `ctx.deadMapDeaths` only when the match has captured playback.
 *
 * Severity: minor for one such death, major for ≥2 — measured over the
 * playback-covered corpus, ≥2 happens in 4.7% of matches (6/127), rare
 * enough to hold the "biggest fix" slot honestly.
 */
export const deadMapDeath: Detector = (player, ctx) => {
  const deaths = ctx.deadMapDeaths;
  if (deaths === undefined || deaths.length === 0) return undefined;
  const r = refRenderer("detector", ctx.locale ?? "en");

  const listed = deaths.slice(0, DEAD_MAP_MAX_LISTED);
  const lines = listed.map((death) =>
    r(
      "deadMapDeathLine",
      formatMatchClock(death.timeSeconds),
      heroName(death.killerHeroId),
      death.fromRegion,
      player.isRadiant,
      Math.round(death.approachMapShare * 100),
      death.darkSinceSeconds === undefined
        ? undefined
        : formatMatchClock(death.darkSinceSeconds),
    ),
  );
  const first = listed[0]!;

  return {
    insight: insightWith(
      {
        id: "macro.dead-map-death",
        phase: "macro",
        severity: deaths.length >= 2 ? "major" : "minor",
        kind: "coaching",
        timestamps: listed.map((death) => death.timeSeconds),
      },
      r("deadMapTitle", deaths.length),
      concatRendered(" ", lines),
      {
        why: r("deadMapWhy", deaths.length),
        action: r(
          "deadMapAction",
          formatMatchClock(OBSERVER_LIFETIME_SECONDS),
          first.darkSinceSeconds === undefined
            ? undefined
            : formatMatchClock(first.darkSinceSeconds),
        ),
        source: "explicit-rule",
      },
    ),
  };
};

export const ROTATION_DEATH_INSIGHT_ID = "macro.rotation-death";

/** Evidence lists at most this many rotation deaths; severity counts them all. */
export const ROTATION_DEATH_MAX_LISTED = 3;

/**
 * Deaths to rotations (SPEC-0029) — the second assertive tier-3 detector,
 * and the one place «ротація» is allowed in product copy: the killer's lane
 * dwell, departure and arrival are all measured positions, not a role
 * inference.
 *
 * `coaching` is licensed by the mechanism being fully in the data («урок або
 * мовчання»): the killer was VISIBLY in a named lane for ≥30 s and absent
 * from it for a stated number of seconds before the kill — the disappearance
 * is the minimap-observable trigger the lesson teaches. Every silence rule
 * lives in `rotationDeath.ts`; the analyzer resolves `ctx.rotationDeaths`
 * only when the match has captured playback, with dead-map's deaths already
 * excluded (D2 precedence).
 *
 * Severity: minor for one, major for ≥2 — measured over the playback-covered
 * corpus, ≥2 happens in 10.2% of matches (13/127).
 */
export const rotationDeath: Detector = (player, ctx) => {
  const deaths = ctx.rotationDeaths;
  if (deaths === undefined || deaths.length === 0) return undefined;
  const r = refRenderer("detector", ctx.locale ?? "en");

  const listed = deaths.slice(0, ROTATION_DEATH_MAX_LISTED);
  const lines = listed.map((death) =>
    r(
      "rotationDeathLine",
      formatMatchClock(death.timeSeconds),
      heroName(death.killerHeroId),
      death.sourceRegion,
      formatMatchClock(death.dwellFromSeconds),
      death.absenceSeconds,
      death.killRegion,
      player.isRadiant,
      death.nearestAllyMapShare === undefined
        ? undefined
        : Math.round(death.nearestAllyMapShare * 100),
    ),
  );

  return {
    insight: insightWith(
      {
        id: ROTATION_DEATH_INSIGHT_ID,
        phase: "macro",
        severity: deaths.length >= 2 ? "major" : "minor",
        kind: "coaching",
        timestamps: listed.map((death) => death.timeSeconds),
      },
      r("rotationDeathTitle", deaths.length),
      concatRendered(" ", lines),
      {
        why: r("rotationDeathWhy", deaths.length, ROTATION_DWELL_MIN_SECONDS),
        action: r(
          "rotationDeathAction",
          ROTATION_DWELL_MIN_SECONDS,
          ROTATION_TRAVEL_MAX_SECONDS,
        ),
        source: "explicit-rule",
      },
    ),
  };
};

export const SPACE_CREATION_INSIGHT_ID = "macro.space-creation";

/** Evidence lists at most this many pressure runs; the title counts them all. */
export const SPACE_CREATION_MAX_LISTED = 2;

/** Gold is stated to the nearest hundred — the run's exact sum is false precision. */
const ALLIED_GOLD_ROUNDING = 100;

/**
 * Shapes the allied-farm group for the copy, and it is where the two absence
 * rules become visible text (founder decision 2026-08-10):
 *
 * - no group at all ⇒ an ally's source carries no CS stream, so the clause is
 *   dropped rather than printed as a zero;
 * - a lower-bound sum rounds DOWN and is phrased «≥», because rounding a lower
 *   bound to the NEAREST hundred can state more than we know;
 * - a lower bound under one rounding step has no honest rounded form («≥0»
 *   says nothing), so the gold half is dropped and the creep count stays.
 */
const alliedFarmCopy = (
  farm: SpaceCreationAlliedFarm | undefined,
): AlliedFarmCopy | undefined => {
  if (farm === undefined) return undefined;
  const rounded = farm.goldIsLowerBound
    ? Math.floor(farm.gold / ALLIED_GOLD_ROUNDING) * ALLIED_GOLD_ROUNDING
    : Math.round(farm.gold / ALLIED_GOLD_ROUNDING) * ALLIED_GOLD_ROUNDING;
  return {
    creeps: farm.csCount,
    ...(farm.goldIsLowerBound && rounded === 0
      ? {}
      : { gold: { rounded, atLeast: farm.goldIsLowerBound } }),
  };
};

/**
 * Space creation (SPEC-0030) — the first positional STRENGTH source: after
 * the laning stage the player alone occupied a lane while living enemies
 * spent ≥45 s in it with them and the team was elsewhere. Observation by
 * design — it asserts no mistake, so it never touches the coaching-rate;
 * its job is the contribution no bracket stat can see (the founder's WK
 * case), taking exactly the strength slot a positive IMP may no longer
 * fill.
 *
 * Every silence rule lives in `spaceCreation.ts`; the analyzer resolves
 * `ctx.spaceCreationRuns` only when the match has captured playback. D1:
 * runs the player died in are already excluded by the finder — a died run
 * is no strength, and the death belongs to dead-map/rotation-death.
 */
export const spaceCreation: Detector = (player, ctx) => {
  const runs = ctx.spaceCreationRuns;
  if (runs === undefined || runs.length === 0) return undefined;
  const r = refRenderer("detector", ctx.locale ?? "en");

  // Top runs by attention held, shown in match order.
  const listed = [...runs]
    .sort((a, b) => b.enemySeconds - a.enemySeconds)
    .slice(0, SPACE_CREATION_MAX_LISTED)
    .sort((a, b) => a.startSeconds - b.startSeconds);
  const lines = listed.map((run) =>
    r(
      "spaceCreationLine",
      formatMatchClock(run.startSeconds),
      formatMatchClock(run.endSeconds),
      run.region,
      run.enemyHalfShare >= SPACE_PUSHING_MIN_ENEMY_HALF_SHARE,
      run.dwellSeconds,
      run.enemySeconds,
      run.responders.map((responder) => ({
        name: heroName(responder.heroId),
        seconds: responder.seconds,
        arrived: responder.arrived,
      })),
      run.selfCsCount,
      alliedFarmCopy(run.alliedFarm),
      run.alliesInOtherLanes,
    ),
  );

  return {
    insight: insightWith(
      {
        id: SPACE_CREATION_INSIGHT_ID,
        phase: "macro",
        severity: "strength",
        kind: "observation",
        timestamps: listed.map((run) => run.startSeconds),
      },
      r("spaceCreationTitle", runs.length),
      concatRendered(" ", lines),
    ),
  };
};

export const GIFTED_SPACE_INSIGHT_ID = "macro.gifted-space";

/**
 * «Подарований простір» (SPEC-0034 Stage B) — the mirror of the strength
 * above: an enemy held a lane alone, two or more of ours (including the
 * player) spent real time there, and no exchange happened.
 *
 * `severity: "minor"` always and `kind: "observation"` always — a pattern to
 * notice, never a verdict, and it counts toward nothing. The spec forbids a
 * coaching form outright: saying what the right play WAS needs a
 * fight/objective timeline this product does not have, and a confident
 * counterfactual is the failure `analysis-quality.md` calls worse than
 * silence. Only the single longest window is reported (the SPEC-0030
 * `MAX_LISTED` restraint, at one).
 */
export const giftedSpace: Detector = (player, ctx) => {
  const windows = ctx.giftedSpaceWindows;
  if (windows === undefined || windows.length === 0) return undefined;
  const r = refRenderer("detector", ctx.locale ?? "en");
  const longest = [...windows].sort(
    (a, b) => b.dwellSeconds - a.dwellSeconds,
  )[0]!;

  return {
    insight: insightWith(
      {
        id: GIFTED_SPACE_INSIGHT_ID,
        phase: "macro",
        severity: "minor",
        kind: "observation",
        timestamps: [longest.startSeconds],
      },
      r("giftedSpaceTitle"),
      r(
        "giftedSpaceLine",
        formatMatchClock(longest.startSeconds),
        formatMatchClock(longest.endSeconds),
        heroName(longest.holderHeroId),
        longest.region,
        longest.dwellSeconds,
        longest.attenders.map((attender) => ({
          name: heroName(attender.heroId),
          seconds: attender.seconds,
        })),
      ),
    ),
  };
};

export const ROTATIONS_INSIGHT_ID = "macro.rotations";

/**
 * Kills from enemy rotations in the player's own lane before the finding fires
 * (SPEC-0019 §B). Two, because one is an accident and two is the map paying
 * attention to your lane — the same "one is noise, a repeat is a pattern" line
 * the §1 repeat-killer rule draws.
 */
const ROTATION_KILLS_IN_LANE = 2;

/**
 * What the map did around the player in the first 15:00 (SPEC-0019).
 *
 * Observation, always — and the reason is not modesty. This is the one finding
 * built from OTHER people's games, so it is the one that can be read as an
 * excuse ("their mid was everywhere, that's why I lost"). Two things hold that
 * line: it fires on the player's own lane rather than on map activity in
 * general, and it never advances past facts. A prescription here would need
 * tier-3 data the ladder says we do not have.
 *
 * It emits no focus, which is also what keeps this detector safe to develop
 * beside SPEC-0017 — the two never contend for `pickFocus`.
 */
export const rotations: Detector = (_player, ctx) => {
  const r = refRenderer("detector", ctx.locale ?? "en");
  const kills = ctx.rotationKills;
  if (kills === undefined) return undefined;

  const intoMyLane = kills.filter((k) => !k.byPlayerTeam && k.inPlayerLane);
  if (intoMyLane.length < ROTATION_KILLS_IN_LANE) return undefined;

  const byRotator = new Map<number, number>();
  for (const kill of intoMyLane) {
    byRotator.set(
      kill.killerHeroId,
      (byRotator.get(kill.killerHeroId) ?? 0) + 1,
    );
  }
  const dominant = [...byRotator.entries()]
    .sort((a, b) => b[1] - a[1])
    .find(([, count]) => count >= 2);

  const timestamps = intoMyLane.map((k) => k.timeSeconds);
  return {
    insight: insightWith(
      {
        id: ROTATIONS_INSIGHT_ID,
        phase: "macro",
        severity: "minor",
        kind: "observation",
        timestamps,
      },
      r("rotationsTitle"),
      r(
        "rotationsEvidence",
        intoMyLane.length,
        timestamps.map(formatMatchClock).join(", "),
        dominant === undefined ? undefined : heroName(dominant[0]),
        dominant?.[1] ?? 0,
        kills.filter((k) => !k.byPlayerTeam).length,
        kills.filter((k) => k.byPlayerTeam).length,
      ),
    ),
  };
};

/** All detectors, in report priority order (earlier ⇒ preferred when trimming). */
export const LANE_CREEP_DUEL_INSIGHT_ID = "laning.ranged-creep-duel";

/** Evidence lists at most this many of the opponent's ranged last hits. */
export const LANE_DUEL_MAX_TIMESTAMPS = 4;

/**
 * The lane ranged-creep duel (SPEC-0039) — the first finding fed by our own
 * replay parser instead of a vendor.
 *
 * `coaching` is licensed by a mechanism that is fully in the data: of the
 * ranged creeps the lane opponent took, we know how many the player was
 * STANDING in that lane for. That splits «you were not there» from «you were
 * there and did not take it», which is the difference between a positioning
 * lesson and a mechanical one — and neither is «farm better».
 *
 * When no such event can be placed (`located === 0`) the mechanism is
 * missing, so the insight degrades to a fact-only `observation` rather than
 * prescribing without a why («урок або мовчання»).
 *
 * Severity: `major` when BOTH halves were lost — measured over the corpus
 * that is 6.7% of judged core duels, against 22.2% for either half, so the
 * stronger slot stays rare enough to mean something.
 */
export const laneCreepDuel: Detector = (player, ctx) => {
  const duel = ctx.laneCreepDuel;
  if (duel === undefined) return undefined;
  if (!duel.lostOnLastHits && !duel.lostOnDenies) return undefined;
  const opponent = ctx.laneOpponent;
  if (opponent === undefined) return undefined;
  const r = refRenderer("detector", ctx.locale ?? "en");

  const counts = r(
    "laneDuelEvidence",
    duel.contested,
    duel.viewerLastHits,
    duel.opponentLastHits,
    heroName(opponent.heroId),
    duel.denyChances,
    duel.viewerDenies,
  );
  // The bracket clause is appended only when the verdict really used one. A
  // report that claimed a rank comparison it fell back out of would be worse
  // than the constant it replaced.
  const evidence =
    duel.reference === undefined
      ? counts
      : concatRendered(" ", [
          counts,
          r(
            "laneDuelBracket",
            bracketPairLabel(duel.reference.bracket),
            duel.reference.sampleSize,
            duel.reference.standing === "twentieth",
          ),
        ]);
  const both = duel.lostOnLastHits && duel.lostOnDenies;
  const meta = {
    id: LANE_CREEP_DUEL_INSIGHT_ID,
    phase: "laning" as const,
    severity: (both ? "major" : "minor") as CoachInsight["severity"],
    timestamps: duel.opponentTimes.slice(0, LANE_DUEL_MAX_TIMESTAMPS),
  };

  // No placeable event ⇒ no mechanism ⇒ no prescription. The counts are still
  // true and still worth stating, so this reports them and stops.
  if (duel.located === 0) {
    return {
      insight: insightWith(
        { ...meta, kind: "observation" },
        r("laneDuelTitle", both),
        evidence,
      ),
    };
  }

  return {
    insight: insightWith(
      { ...meta, kind: "coaching" },
      r("laneDuelTitle", both),
      evidence,
      {
        why: r("laneDuelWhy", duel.stoodThere, duel.located),
        action: r(
          "laneDuelAction",
          duel.stoodThere * 2 >= duel.located,
          duel.stoodThere,
          duel.located - duel.stoodThere,
          // Every ranged creep the opponent last-hit was one of the viewer's
          // own that nobody denied — the same number under the name that says
          // what it means. (`denyChances - viewerDenies` is algebraically
          // identical and reads as if it were a third measurement.)
          duel.opponentLastHits,
        ),
        source: "explicit-rule",
      },
    ),
  };
};

/**
 * One lane pair, one lesson.
 *
 * `laning.lane-cs-diff` (SPEC-0024 §B) compares the same two players over the
 * same ten minutes and says strictly less: it is an `observation` about
 * totals, while the duel names the contested creep, the denies and where the
 * player stood. Measured, the two are not independent — the duel's last-hit
 * gap tracks the cs@10 gap at r = 0.801 over 732 corpus core duels — so
 * shipping both would spend two of the report's slots on one fact.
 *
 * The ahead case survives: the duel only ever fires on a loss, so a
 * `strength` cs-diff is saying something the duel never says.
 */
export function dropRedundantLaneCsFinding(findings: Finding[]): Finding[] {
  if (!findings.some((f) => f.insight.id === LANE_CREEP_DUEL_INSIGHT_ID)) {
    return findings;
  }
  return findings.filter(
    (f) =>
      f.insight.id !== LANE_CS_DIFF_INSIGHT_ID ||
      f.insight.severity === "strength",
  );
}

/**
 * Deaths to something that was not an enemy hero (SPEC-0041).
 *
 * An `observation`, deliberately and for now. Per «урок або мовчання» a
 * prescription must carry its mechanism, and knowing THAT a dominated ancient
 * killed you is a fact — the lesson needs where you were standing and what
 * else was on the map, which is the follow-up this spec named as out of scope.
 * Stating the fact is still the whole point: today the report says nothing at
 * all, because `killerHeroId` is absent and «killed by the jungle» is
 * indistinguishable from «killer unknown».
 */
export const nonHeroDeath: Detector = (_player, ctx) => {
  const deaths = ctx.nonHeroDeaths;
  if (deaths === undefined || deaths.length === 0) return undefined;
  const r = refRenderer("detector", ctx.locale ?? "en");
  const first = deaths[0]!;
  return {
    insight: insightWith(
      {
        id: "deaths.non-hero-killer",
        phase: phaseOf(first.timeSeconds),
        severity: "minor",
        kind: "observation",
        timestamps: deaths.map((death) => death.timeSeconds),
      },
      r("nonHeroDeathTitle", deaths.length),
      r(
        "nonHeroDeathEvidence",
        deaths.map((death) => ({
          clock: formatMatchClock(death.timeSeconds),
          unit: death.unit,
          kind: death.kind,
          owner:
            death.ownerHeroId === undefined
              ? undefined
              : heroName(death.ownerHeroId),
        })),
      ),
    ),
  };
};

export const TP_DISCIPLINE_INSIGHT_ID = "items.tp-discipline";

/**
 * SPEC-0043 — the first item detector, and an OBSERVATION by design: no
 * intent source for purchases exists (§A.4), so the finding states the fact
 * with the pool's standing and prescribes nothing. Copy rules it must keep:
 * never "percentile", never "at your rank" (SPEC-0040); and «купив», never
 * «використав» — purchases are all the stream knows, and the probe's
 * negative r(deaths) is deliberately unexplained (ADR-0015 keeps unverified
 * mechanics out of copy). Timestamps are empty because an absence has no
 * clock to point at; the evidence carries the game length instead.
 */
export const tpDiscipline: Detector = (_player, ctx) => {
  const finding = ctx.tpDiscipline;
  if (finding === undefined) return undefined;
  const r = refRenderer("detector", ctx.locale ?? "en");
  // «один із N» — the reciprocal the copy quotes; the cap (≤ 0.25) keeps it
  // at 4 or more, so the standing can never degenerate into «one in two».
  const oneInN = Math.round(1 / finding.cell.zeroShare);
  return {
    insight: insightWith(
      {
        id: TP_DISCIPLINE_INSIGHT_ID,
        phase: "macro",
        severity: "minor",
        kind: "observation",
        timestamps: [],
      },
      r("tpZeroTitle"),
      r(
        "tpZeroEvidence",
        Math.round(finding.durationSeconds / 60),
        bracketPairLabel(finding.bracketPair),
        finding.role,
        oneInN,
        (100 * finding.cell.zeroShare).toFixed(1),
        finding.cell.sampleSize,
        finding.cell.ratePer30P50.toFixed(1),
      ),
    ),
  };
};

export const DETECTORS: readonly Detector[] = [
  // First on purpose (founder decision 2026-08-01): order only matters when
  // the strength budget trims, and the positional strength must survive the
  // cut before any bench strength — a stat Dotabuff shows for free never
  // outranks the contribution only positions can see. Measured: 8 of 131
  // covered reports had the run trimmed by earlier bench strengths.
  spaceCreation,
  laningDeaths,
  laningLastHits,
  laneCsDiff,
  laneCreepDuel,
  nonHeroDeath,
  farmSpeed,
  farmFlatline,
  deathsTotal,
  deadMapDeath,
  rotationDeath,
  killParticipation,
  supportVision,
  visionGap,
  // Late on purpose (SPEC-0043): a minor observation about an absence must
  // not displace a strength or an assertive finding when the report trims.
  tpDiscipline,
  // Last, though the ordering is not what protects the report — see
  // CONTEXT_INSIGHT_IDS and `selectInsights`.
  rotations,
  giftedSpace,
];

/**
 * Findings that describe the MATCH rather than the player (SPEC-0019).
 *
 * They are selected after everything else and never count toward the report's
 * floor, because they are not evidence that the report has enough to say.
 * Without that rule a context finding silently shrinks the strength budget in
 * `selectInsights` — measured, not theorised: it cost a clean won game its "73%
 * kill participation" strength, and the corpus fire-rate counters did not see
 * it because they track only some detectors. The golden set did (SPEC-0019).
 */
// Order matters when the 7-insight cap leaves room for only ONE of them:
// `selectInsights` appends context findings in DETECTORS order, so `rotations`
// wins. Deterministic, and stated here because a reader would otherwise have
// to trace `selectInsights` to discover it.
export const CONTEXT_INSIGHT_IDS: readonly string[] = [
  ROTATIONS_INSIGHT_ID,
  // SPEC-0034 names this precedent by hand: handing a model the enemy's
  // holding pattern invites the causal excuse the ladder bans, and the finding
  // is about a fight that did not happen rather than about the player.
  GIFTED_SPACE_INSIGHT_ID,
];

/**
 * Findings whose `timestamps` ARE the seconds the player died — as opposed to
 * seconds that merely mean something happened then.
 *
 * The distinction has one consumer and it is a correctness one (SPEC-0061): the
 * timeline may name who dealt the damage at a moment, but only from the
 * report episode (SPEC-0072; the freeze-frame payload until then), which carries a death second and its killer together.
 * Matching on the SECOND alone is not enough — `mid.farm-flatline` marks the
 * start of a window that a death very plausibly caused, so a frame at that same
 * second would print «джерело шкоди: X» beside «Фарм зупинився» and assert a
 * link nothing in the payload makes. Inventing an association is the same
 * defect class as inventing a number.
 *
 * The list lives here, beside the detectors that fill those timestamps, rather
 * than in the view: which findings are about deaths is analysis knowledge, and
 * a screen that carried it would drift the first time a death detector is added.
 */
export const DEATH_INSIGHT_IDS: readonly string[] = [
  LANING_DEATHS_INSIGHT_ID,
  "macro.deaths",
  "macro.dead-map-death",
  ROTATION_DEATH_INSIGHT_ID,
];

/**
 * `farmSpeed` and `farmFlatline` describe the same DEFICIT; the flatline just
 * knows when. Shipping both says it twice, so the more specific one wins — the
 * rule §2 matchup cards already use over the generic §1 action.
 *
 * A `strength` is never dropped, and that exception is the whole subtlety. The
 * two detectors measure different things: `farmSpeed` is a snapshot at the
 * comparison minute, `farmFlatline` is the deepest window anywhere before it. A
 * player can stall for four minutes and still finish ahead of the bracket, and
 * suppressing that would trade a specific, verifiable fact the player did
 * well ("19% above your bracket at 35:00") for silence — a strength is never
 * redundant with a fix, and since SPEC-0070 killed the fallback it may be
 * the report's ONLY earned praise.
 */
/**
 * `laning.deaths` already prints the clocks of the player's own rotation deaths
 * — and, when it teaches, explains them. If the rotation finding has nothing to
 * add beyond those same deaths, it is the same paragraph without the lesson, so
 * it goes (SPEC-0019 §C).
 *
 * A teammate among the victims saves it: "your lane was where the map went" is
 * a fact about the game the player could not have read themselves, which is the
 * entire reason the detector exists. That is why the test is who died, not how
 * many times.
 *
 * The two windows are NOT the same and the difference decides cases:
 * `laning.deaths` reports the laning phase (<10:00) while a rotation kill
 * counts to 15:00, so a death at 12:00 was never in the list the player read
 * and cannot be a repeat of it. Without that check the finding was dropped as
 * "already said" when it had not been said at all.
 *
 * Since SPEC-0029 there is a second redundancy route: `macro.rotation-death`
 * teaches the player's own rotation deaths with positions. The observation
 * goes when that insight fired AND every in-lane rotation kill is one of the
 * deaths it judged — here the windows DO match (both cut at 15:00), so the
 * check is per-death coverage, not phase.
 */
export function dropRedundantRotationFinding(
  findings: Finding[],
  kills: readonly RotationKill[] | undefined,
  rotationDeaths?: readonly RotationDeath[],
): Finding[] {
  if (kills === undefined) return findings;
  const intoMyLane = kills.filter((k) => !k.byPlayerTeam && k.inPlayerLane);

  const laningTaught = findings.some(
    (f) =>
      f.insight.id === LANING_DEATHS_INSIGHT_ID &&
      f.insight.kind === "coaching",
  );
  const laningRedundant =
    laningTaught &&
    intoMyLane.every(
      (kill) => kill.victimIsPlayer && phaseOf(kill.timeSeconds) === "laning",
    );

  const rotationTaught = findings.some(
    (f) => f.insight.id === ROTATION_DEATH_INSIGHT_ID,
  );
  const taughtTimes = new Set(
    (rotationDeaths ?? []).map((death) => death.timeSeconds),
  );
  const rotationRedundant =
    rotationTaught &&
    intoMyLane.every(
      (kill) => kill.victimIsPlayer && taughtTimes.has(kill.timeSeconds),
    );

  if (!laningRedundant && !rotationRedundant) return findings;
  return findings.filter((f) => f.insight.id !== ROTATIONS_INSIGHT_ID);
}

export function dropRedundantFarmFinding(findings: Finding[]): Finding[] {
  if (!findings.some((f) => f.insight.id === FARM_FLATLINE_INSIGHT_ID)) {
    return findings;
  }
  return findings.filter(
    (f) =>
      f.insight.id !== FARM_INSIGHT_ID || f.insight.severity === "strength",
  );
}
