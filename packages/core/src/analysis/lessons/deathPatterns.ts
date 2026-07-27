import type { Role } from "../../domain/player";
import type { DeathPatterns } from "../../domain/progress";
import { DEATH_PATTERN_MIN_GAMES } from "../../domain/progress";
import { progressMessages } from "../../i18n/progress";
import type { Locale } from "../../i18n/locale";
import type { AttributedDeath } from "./deathAttribution";
import { ROTATION_CUTOFF_SECONDS } from "./deathAttribution";

/** One past match's attributed deaths — the §4 input, assembled by the API. */
export interface MatchDeaths {
  matchId: number;
  /** `attributeDeaths` output; an empty array means "parsed, no deaths". */
  deaths: AttributedDeath[];
}

/**
 * Cross-match death patterns (SPEC-0005 §4): what repeats across the player's
 * recent games, phrased as a correlate with its sample size — never a cause
 * (`.claude/rules/analysis-quality.md`; asserted by tests against
 * CAUSAL_CONNECTIVES).
 *
 * Every share carries its own denominator because they differ honestly:
 * rotations are only defined before 15:00, and killer roles only exist on
 * deaths whose killer the payload identified. Silent (undefined) below
 * `DEATH_PATTERN_MIN_GAMES` games or when no game carried killer identity —
 * matches cached before 2026-07-13 have no killer data and are never
 * re-fetched (ADR-0006), so thin coverage is expected and reported, not
 * papered over.
 */
export function analyzeDeathPatterns(
  matches: readonly MatchDeaths[],
  locale: Locale = "en",
): DeathPatterns | undefined {
  if (matches.length < DEATH_PATTERN_MIN_GAMES) return undefined;

  const withKillerData = matches.filter((m) =>
    m.deaths.some((d) => d.killerHeroId !== undefined),
  );
  if (withKillerData.length === 0) return undefined;

  const m = progressMessages[locale];
  const games = withKillerData.length;
  const patterns: DeathPatterns = {
    gamesConsidered: matches.length,
    gamesWithKillerData: games,
  };

  // Rotations: denominator is deaths inside the window where the §1 rule can
  // fire at all, not every death in the game.
  const earlyDeaths = withKillerData.flatMap((match) =>
    match.deaths.filter(
      (d) =>
        d.killerHeroId !== undefined &&
        d.timeSeconds <= ROTATION_CUTOFF_SECONDS,
    ),
  );
  const rotations = earlyDeaths.filter((d) => d.fromRotation === true).length;
  if (earlyDeaths.length > 0) {
    patterns.rotationShare = {
      count: rotations,
      total: earlyDeaths.length,
      games,
      text: m.rotationShareLine(rotations, earlyDeaths.length, games),
    };
  }

  const modal = modalKillerRole(withKillerData);
  if (modal !== undefined) {
    patterns.modalKillerRole = {
      role: modal.role,
      count: modal.count,
      total: modal.total,
      games,
      text: m.modalKillerRoleLine(modal.role, modal.count, modal.total, games),
    };
  }

  // First death: one data point per game, so the denominator is games, not
  // deaths — the founder's canonical phrasing ("у 7 з 10 ігор перша смерть…").
  // Its denominator is its own: games whose FIRST death was attributable are
  // fewer than games with killer data anywhere.
  const firstDeaths = withKillerData
    .map((match) => firstAttributedDeath(match.deaths))
    .filter((d): d is AttributedDeath => d !== undefined);
  if (firstDeaths.length > 0) {
    const fromRotation = firstDeaths.filter(
      (d) => d.fromRotation === true,
    ).length;
    patterns.firstDeathRotationShare = {
      count: fromRotation,
      total: firstDeaths.length,
      games: firstDeaths.length,
      text: m.firstDeathRotationLine(fromRotation, firstDeaths.length),
    };
  }

  return patterns;
}

/**
 * The game's FIRST death — and only when its killer is identified.
 *
 * A game whose earliest death was to a tower, neutral or Roshan contributes
 * nothing: promoting the next attributed death to "first" would state
 * something the player can verify as false in their own replay
 * (analysis-quality: a finding they can't verify is a bug).
 */
function firstAttributedDeath(
  deaths: readonly AttributedDeath[],
): AttributedDeath | undefined {
  const earliest = [...deaths].sort((a, b) => a.timeSeconds - b.timeSeconds)[0];
  return earliest?.killerHeroId === undefined ? undefined : earliest;
}

/**
 * The position that killed the player most often across the window. Ties are
 * broken by position order (pos1 → pos5) so the output is deterministic;
 * the printed counts show how thin a lead is, and no threshold hides it —
 * the reader judges the margin, the tool does not editorialize.
 */
function modalKillerRole(
  matches: readonly MatchDeaths[],
): { role: Role; count: number; total: number } | undefined {
  const counts = new Map<Role, number>();
  let total = 0;
  for (const match of matches) {
    for (const death of match.deaths) {
      if (death.killerRole === undefined) continue;
      counts.set(death.killerRole, (counts.get(death.killerRole) ?? 0) + 1);
      total += 1;
    }
  }
  if (total === 0) return undefined;
  const best = [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  )[0];
  return best === undefined
    ? undefined
    : { role: best[0], count: best[1], total };
}
