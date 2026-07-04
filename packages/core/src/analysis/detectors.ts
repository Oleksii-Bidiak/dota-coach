import type { PlayerPerformance } from "../domain/match";
import type { Bracket, Role } from "../domain/player";
import type { CoachInsight } from "../domain/report";
import { compareToBenchmark, type HeroBenchmark } from "./benchmark";
import { formatMatchClock, phaseOf } from "./phases";

/** Everything a detector may look at besides the player's own numbers. */
export interface DetectorContext {
  durationSeconds: number;
  bracket: Bracket;
  role: Role;
  benchmark?: HeroBenchmark;
  /** Total kills by the player's team, for kill participation. */
  teamKills: number;
}

/** A detector verdict: the insight plus an optional next-game focus candidate. */
export interface Finding {
  insight: CoachInsight;
  /** Measurable goal candidate; the analyzer picks exactly one across all findings. */
  focus?: string;
}

/**
 * A detector inspects one aspect of the performance and either returns a
 * grounded finding or stays silent. Silence means "no data" or "unremarkable"
 * — never guess (spec 0001).
 */
export type Detector = (
  player: PlayerPerformance,
  ctx: DetectorContext,
) => Finding | undefined;

const isCore = (role: Role): role is "pos1" | "pos2" | "pos3" =>
  role === "pos1" || role === "pos2" || role === "pos3";

/** Deaths before 10:00, with timestamps — the classic "lane died to rotations". */
export const laningDeaths: Detector = (player) => {
  const times = player.deathTimes;
  if (times === undefined) return undefined;
  const laning = times.filter((t) => phaseOf(t) === "laning");
  if (laning.length === 0) {
    return {
      insight: {
        id: "laning.deaths",
        phase: "laning",
        severity: "strength",
        title: "Deathless laning phase",
        evidence: "No deaths before 10:00.",
        suggestion:
          "Convert that safety into pressure: use the HP lead to win trades and secure every ranged creep.",
        timestamps: [],
      },
      focus: "Keep the laning phase deathless again next game.",
    };
  }
  if (laning.length < 2) return undefined; // one early death is unremarkable
  const clocks = laning.map(formatMatchClock).join(", ");
  return {
    insight: {
      id: "laning.deaths",
      phase: "laning",
      severity: laning.length >= 3 ? "major" : "minor",
      title:
        laning.length >= 3
          ? "The lane was lost at the respawn timer"
          : "Early deaths cost lane momentum",
      evidence: `Died ${laning.length}× before 10:00 (at ${clocks}).`,
      suggestion:
        "Before committing to a trade or a deep last hit, check the minimap for missing enemies — and a 75g observer on the lane's flank pays for itself.",
      timestamps: laning,
    },
    focus: "Die at most once before the 10:00 mark next game.",
  };
};

/**
 * Last hits at 10:00 for cores. Thresholds are role-aware heuristics (the
 * benchmark source has no cs@10 aggregate yet), deliberately forgiving below
 * Ancient — tighten when a real bracket benchmark for cs@10 exists.
 */
const CS_AT_TEN = {
  pos1: { major: 35, minor: 45, strength: 55 },
  pos2: { major: 35, minor: 45, strength: 55 },
  pos3: { major: 25, minor: 35, strength: 45 },
} as const;

export const laningLastHits: Detector = (player, ctx) => {
  if (!isCore(ctx.role)) return undefined;
  const cs = player.lastHitsAtTen;
  if (cs === undefined) return undefined;
  const t = CS_AT_TEN[ctx.role];
  let severity: CoachInsight["severity"];
  let title: string;
  if (cs < t.major) {
    severity = "major";
    title = "Laning economy fell behind";
  } else if (cs < t.minor) {
    severity = "minor";
    title = "Last hits at 10:00 have room";
  } else if (cs >= t.strength) {
    severity = "strength";
    title = "Strong lane economy";
  } else {
    return undefined;
  }
  return {
    insight: {
      id: "laning.last-hits",
      phase: "laning",
      severity,
      title,
      evidence: `${cs} last hits by 10:00 as ${ctx.role}.`,
      suggestion:
        severity === "strength"
          ? "That economy is a weapon — spend it on timely item spikes, not just comfort farming."
          : "Practice one lane against bots until last-hitting under pressure is automatic; contest ranged creeps first, they carry the XP.",
      timestamps: [],
    },
    focus:
      severity === "strength"
        ? undefined
        : `Hit ${t.strength} last hits by 10:00 next game.`,
  };
};

/** GPM vs the bracket average on this hero (cores only). */
export const farmSpeed: Detector = (player, ctx) => {
  if (!isCore(ctx.role)) return undefined;
  const delta = compareToBenchmark(
    player.goldPerMinute,
    ctx.benchmark?.metrics.gpm,
  );
  if (delta === undefined) return undefined;
  let severity: CoachInsight["severity"];
  if (delta.deltaPct <= -20) severity = "major";
  else if (delta.deltaPct <= -10) severity = "minor";
  else if (delta.deltaPct >= 10) severity = "strength";
  else return undefined;
  const bench = Math.round(delta.benchmark);
  return {
    insight: {
      id: "mid.gpm",
      phase: "mid",
      severity,
      title:
        severity === "strength"
          ? "Farm speed above your bracket"
          : "Farm speed below your bracket",
      evidence: `${player.goldPerMinute} GPM vs ~${bench} average for ${ctx.bracket} on this hero (${delta.deltaPct > 0 ? "+" : ""}${delta.deltaPct}%).`,
      metric: { value: player.goldPerMinute, benchmark: bench, unit: "GPM" },
      suggestion:
        severity === "strength"
          ? "Your farm wins games when it becomes objectives — trade the lead for towers and Roshan, not just net worth."
          : "Between fights, always be moving toward the next uncontested camp or wave; dead time between camps is where GPM leaks.",
      timestamps: [],
    },
    focus:
      severity === "strength"
        ? undefined
        : `Finish at or above ${bench} GPM next game.`,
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
  const bench = Math.round(delta.benchmark);
  return {
    insight: {
      id: "mid.xpm",
      phase: "mid",
      severity: delta.deltaPct <= -20 ? "major" : "minor",
      title: "Level curve fell behind",
      evidence: `${player.experiencePerMinute} XPM vs ~${bench} average for ${ctx.bracket} on this hero (${delta.deltaPct}%).`,
      metric: {
        value: player.experiencePerMinute,
        benchmark: bench,
        unit: "XPM",
      },
      suggestion:
        "XP comes from being near dying creeps — soak side waves after fights instead of idling mid, and don't share lanes you don't need to.",
      timestamps: [],
    },
    focus: `Finish at or above ${bench} XPM next game.`,
  };
};

/** Total deaths vs the bracket average (direction inverted: fewer is better). */
export const deathsTotal: Detector = (player, ctx) => {
  const delta = compareToBenchmark(
    player.deaths,
    ctx.benchmark?.metrics.deaths,
  );
  if (delta === undefined) return undefined;
  let severity: CoachInsight["severity"];
  if (delta.deltaPct >= 40) severity = "major";
  else if (delta.deltaPct >= 20) severity = "minor";
  else if (delta.deltaPct <= -25 && player.deaths <= 6) severity = "strength";
  else return undefined;
  const bench = Math.round(delta.benchmark);
  return {
    insight: {
      id: "macro.deaths",
      phase: "macro",
      severity,
      title:
        severity === "strength"
          ? "You gave the enemy very little"
          : "Deaths fed the enemy's tempo",
      evidence: `${player.deaths} deaths vs ~${bench} average for ${ctx.bracket} on this hero.`,
      metric: { value: player.deaths, benchmark: bench, unit: "deaths" },
      suggestion:
        severity === "strength"
          ? "Low deaths at this bracket usually means good map reading — keep punishing overextensions."
          : "Ask before every death: did I know where their playmakers were? If not, that's a vision/minimap habit, not a mechanics problem.",
      timestamps: player.deathTimes ?? [],
    },
    focus:
      severity === "strength"
        ? undefined
        : `Finish with at most ${bench} deaths next game.`,
  };
};

/** Share of the team's kills the player was part of. */
export const killParticipation: Detector = (player, ctx) => {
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
      title:
        severity === "strength"
          ? "You were in the fights that mattered"
          : "The map moved without you",
      evidence: `Part of ${involved} of the team's ${ctx.teamKills} kills (${Math.round(share * 100)}%).`,
      suggestion:
        severity === "strength"
          ? "High participation is the win condition at every bracket — protect it as you climb."
          : "When 3+ teammates group, the map is telling you where the next fight is — arrive before it starts or trade an objective elsewhere, but decide.",
      timestamps: [],
    },
    focus:
      severity === "strength"
        ? undefined
        : "Be part of at least half of your team's kills next game.",
  };
};

/** STRATZ IMP headline — impact vs the model's expectation. Pair with evidence, never alone. */
export const impHeadline: Detector = (player) => {
  const imp = player.imp;
  if (imp === undefined) return undefined;
  if (imp >= 10) {
    return {
      insight: {
        id: "macro.imp",
        phase: "macro",
        severity: "strength",
        title: "Above-expectation impact",
        evidence: `IMP +${imp} for this match (STRATZ contribution score, −100..100).`,
        suggestion:
          "The model saw you pulling more than your share — the insights above show where that came from.",
        timestamps: [],
      },
    };
  }
  if (imp <= -15) {
    return {
      insight: {
        id: "macro.imp",
        phase: "macro",
        severity: "minor",
        title: "Impact landed below expectation",
        evidence: `IMP ${imp} for this match (STRATZ contribution score, −100..100).`,
        suggestion:
          "Treat IMP as the headline, not the diagnosis — the phase insights above are the actual levers.",
        timestamps: [],
      },
    };
  }
  return undefined;
};

/** Observer wards per 10 minutes for supports. */
export const supportVision: Detector = (player, ctx) => {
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
      title:
        severity === "strength"
          ? "The map stayed lit"
          : "The team played blind",
      evidence: `${wards} observer wards in ${formatMatchClock(ctx.durationSeconds)} (~${per10.toFixed(1)} per 10 min) as ${ctx.role}.`,
      suggestion:
        severity === "strength"
          ? "Great ward economy — next level is timing them to objectives (Rosh, tormentor) rather than on cooldown."
          : "Tie warding to the game clock: fresh observers before each Roshan/tormentor window and ahead of your cores' farming routes.",
      timestamps: [],
    },
    focus:
      severity === "strength"
        ? undefined
        : "Place at least 2 observer wards every 10 minutes next game.",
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
