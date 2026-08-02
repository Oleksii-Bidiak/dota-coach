import type { Bracket, Role } from "./player";

/**
 * Derived per-match facts for one player — one row per match, extracted from
 * the cached vendor payloads (SPEC-0002). Required fields exist on every
 * match summary; optional fields depend on data depth and MUST degrade to
 * omission downstream (never guessed).
 */
export interface MatchFacts {
  matchId: number;
  heroId: number;
  won: boolean;
  /** Unix seconds of the match start. */
  startDateTime: number;
  durationSeconds: number;
  role?: Role;
  kills: number;
  deaths: number;
  assists: number;
  goldPerMinute?: number;
  /** STRATZ IMP — headline signal only. */
  imp?: number;
  /** Lobby average rank tier (e.g. 54) — a medal-at-match-time proxy. */
  lobbyAverageRank?: number;
  /** True when the vendor reported a party id; absent when unknown. */
  inParty?: boolean;
  /** Enriched from the deep match payload when available (window matches). */
  lastHitsAtTen?: number;
  /** (kills + assists) / team kills, 0..1 — enriched from the deep payload. */
  killParticipation?: number;
  /** Deaths before the 10:00 mark — enriched from the deep payload (SPEC-0006). */
  laningDeaths?: number;
}

/** One contiguous stretch of matches — the unit period analysis compares. */
export interface PeriodWindow {
  kind: "best" | "worst";
  /** Unix seconds of the first/last match start in the window. */
  startDateTime: number;
  endDateTime: number;
  games: number;
  wins: number;
  /** 0..1 */
  winrate: number;
  /** From the median lobby average rank in the window, when resolvable. */
  bracket?: Bracket;
}

/**
 * The pre-registered factor list (SPEC-0002). Adding a factor here is a spec
 * change in the same commit — the allowlist test pins this.
 */
export const PERIOD_FACTORS = [
  "hero-pool",
  "role-stability",
  "session-cadence",
  "party-share",
  "performance-median",
  "game-duration",
  "warm-up",
] as const;

export type PeriodFactorId = (typeof PERIOD_FACTORS)[number];

/** A factor's value inside one window, with the games that had the data. */
export interface WindowFactorValue {
  /** Human-readable formatted value, e.g. "6 heroes (top hero 40%)". */
  label: string;
  /** Sample size: games in the window that carried this factor's data. */
  sample: number;
}

/**
 * One habit-level finding: the same factor measured in both windows, phrased
 * as a correlation — never as a proven cause (see analysis-quality rule).
 */
export interface PeriodFinding {
  factor: PeriodFactorId;
  title: string;
  best: WindowFactorValue;
  worst: WindowFactorValue;
  /** Correlate-phrased one-liner tying the two values together. */
  insight: string;
}

/** The period-analysis result (SPEC-0002). */
export interface PeriodReport {
  steamAccountId: number;
  historyGames: number;
  /**
   * The gate that admitted this report: the real best-vs-worst winrate gap
   * against the p95 of the player's OWN reshuffled win/loss order
   * (SPEC-0002 amendment 2026-08-03). Surfaced so the report can show its
   * sample next to the comparison, per the statistical-hygiene rule.
   */
  noiseGate: {
    /** 0..1 — the admitted report's real gap. */
    realGap: number;
    /** 0..1 — p95 of the shuffled-null gaps the real gap had to beat. */
    shuffledP95: number;
    /** Reshuffles the null was computed over. */
    shuffles: number;
  };
  best: PeriodWindow;
  worst: PeriodWindow;
  /** 2–6 findings, strongest signal first. */
  findings: PeriodFinding[];
  /** Exactly one checkable behaviour for the next games. */
  developmentFocus: string;
  /** Present when data was thin or a factor had to be dropped. */
  dataCoverage?: string;
}
