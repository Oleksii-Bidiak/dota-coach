import type { Match, PlayerPerformance } from "../../domain/match";
import { heroName } from "../../domain/heroNames";
import type { Role } from "../../domain/player";
import { lessonMessages } from "../../i18n/lessons";
import type { Locale } from "../../i18n/locale";
import type { RenderedLesson } from "../detectors";
import { formatMatchClock, phaseOf } from "../phases";
import {
  cardRendered,
  concatRendered,
  refRenderer,
  type Rendered,
} from "../render";
import {
  findMatchupCard,
  type ContextTag,
  type MatchupCard,
  type MatchupContext,
} from "./matchupCards";

/**
 * One death traced to its killer (SPEC-0005 §1). `killerHeroId` absent ⇒
 * this death contributes nothing; `fromRotation` set ONLY under the
 * conservative rule below — anything ambiguous leaves it unset.
 */
export interface AttributedDeath {
  timeSeconds: number;
  killerHeroId?: number;
  /** true only under the conservative rotation rule (see attributeDeaths). */
  fromRotation?: boolean;
  /**
   * The killer's position, when the match data resolved it (SPEC-0005 §4
   * modal-killer-role patterns). Absent on shallow payloads — never guessed.
   */
  killerRole?: Role;
}

/**
 * Rotation rule cutoff: rotations are an early-game pattern (SPEC-0005 §1).
 * Exported because §4 must use the SAME window as its denominator — a share
 * of rotations measured against late-game deaths would be misleading.
 */
export const ROTATION_CUTOFF_SECONDS = 900;

/**
 * Physical lane a role lays claim to at the start of a game. Radiant safe
 * lane is bottom, Dire safe lane is top; supports lane with their cores.
 * Derived from position + side — no vendor lane field needed. Undefined when
 * the role is unresolved (never guess).
 *
 * Exported for SPEC-0024's lane-opponent comparison, which must pair players by
 * the SAME rule the rotation flag uses. A second copy of this table is how the
 * two silently disagree about who was in which lane.
 *
 * **Still the direct source for `attributeDeaths` and `rotationKills`, and
 * that is deliberate** (SPEC-0040 / ADR-0017). Lane PAIRING moved to `laneOf`,
 * which prefers the vendor's observed lane; those two did not, because their
 * thresholds were calibrated against this rule and a field that agrees 99.8%
 * of the time is not a reason to silently re-base a shipped calibration.
 * Moving them is its own wave, with its own measurement.
 */
export function assignedLane(
  role: Role | undefined,
  isRadiant: boolean,
): "top" | "mid" | "bottom" | undefined {
  switch (role) {
    case "pos2":
      return "mid";
    case "pos1":
    case "pos5":
      return isRadiant ? "bottom" : "top";
    case "pos3":
    case "pos4":
      return isRadiant ? "top" : "bottom";
    default:
      return undefined;
  }
}

/**
 * The lane a player was actually in, preferring the vendor's OBSERVED field
 * and falling back to the role-derived one (SPEC-0040, founder decision
 * 2026-08-06).
 *
 * This reverses SPEC-0029's deliberate deferral of the vendor `lane` field —
 * it kept `assignedLane` the single source so two rules could not silently
 * disagree about who was in which lane. That reason still stands, which is why
 * this function exists: it is the ONE seam, and nobody reads `player.lane`
 * directly.
 *
 * What changed is the measurement. `position`, which `assignedLane` needs,
 * fills 82.8% of the founder's player-slots and **1%** of the public rank-band
 * cohorts' — so a bracket benchmark built on it can only ever describe the
 * founder's own brackets. The vendor's lane fills 86.1% and **89.5%**. And
 * where both exist they agree on **99.8% of 4,970 slots**, so adopting it
 * moves almost nothing that already worked while unlocking everything that
 * did not.
 */
export function laneOf(
  player: Pick<PlayerPerformance, "lane" | "role" | "isRadiant">,
): "top" | "mid" | "bottom" | undefined {
  switch (player.lane) {
    case "mid":
      return "mid";
    case "safe":
      return player.isRadiant ? "bottom" : "top";
    case "off":
      return player.isRadiant ? "top" : "bottom";
    default:
      return assignedLane(player.role, player.isRadiant);
  }
}

/**
 * Whether this player held a lane as a CORE — the only question lane pairing
 * asks. Prefers the vendor's coarse role for the same reason `laneOf` prefers
 * its lane: it survives where `position` does not.
 */
export function isLaneCore(
  player: Pick<PlayerPerformance, "laneRole" | "role">,
): boolean {
  if (player.laneRole !== undefined) return player.laneRole === "core";
  return (
    player.role === "pos1" || player.role === "pos2" || player.role === "pos3"
  );
}

/**
 * The roles the §1 rule accepts as rotators. pos4 qualifies per spec only when
 * the data marks them roaming — match payloads carry no roaming marker, so pos4
 * never qualifies for now.
 *
 * Exported for SPEC-0019, which must ask the SAME question about what a
 * rotation is. The warning on `assignedLane` applies here word for word: a
 * second copy is how two rules silently start disagreeing. Widening this to
 * pos4 widens death attribution too — deliberately, and in one place.
 */
export function isRotatorRole(role: Role | undefined): boolean {
  return role === "pos2" || role === "pos3";
}

/**
 * Attributes the player's deaths to their killers (SPEC-0005 §1).
 *
 * The rotation rule is conservative and falsifiable — `fromRotation` is set
 * only when ALL hold: death ≤ 15:00; the killer's assigned lane (derived
 * from position + side) differs from the victim's; the killer is pos2 or
 * pos3. pos4 qualifies per spec only when the data marks them roaming —
 * match payloads carry no roaming marker, so pos4 never qualifies for now
 * (recorded in the spec). Any missing piece (killer unknown, role
 * unresolved) leaves the flag unset.
 *
 * Returns undefined when the payload has no death events at all (pre-0005
 * cache or unparsed match) — the caller stays silent, never guesses.
 */
export function attributeDeaths(
  match: Match,
  steamAccountId: number,
): AttributedDeath[] | undefined {
  const victim = match.players.find((p) => p.steamAccountId === steamAccountId);
  const events = victim?.deathEvents;
  if (victim === undefined || events === undefined) return undefined;

  const heroById = new Map<number, PlayerPerformance>(
    match.players.map((p) => [p.heroId, p]),
  );
  const victimLane = assignedLane(victim.role, victim.isRadiant);

  return events.map((event) => {
    const attributed: AttributedDeath = { timeSeconds: event.timeSeconds };
    if (event.killerHeroId === undefined) return attributed;
    attributed.killerHeroId = event.killerHeroId;

    const killer = heroById.get(event.killerHeroId);
    if (killer?.role !== undefined) attributed.killerRole = killer.role;
    const killerLane =
      killer === undefined
        ? undefined
        : assignedLane(killer.role, killer.isRadiant);
    const killerRotates = isRotatorRole(killer?.role);
    if (
      event.timeSeconds <= ROTATION_CUTOFF_SECONDS &&
      killerRotates &&
      killerLane !== undefined &&
      victimLane !== undefined &&
      killerLane !== victimLane
    ) {
      attributed.fromRotation = true;
    }
    return attributed;
  });
}

/**
 * The explicit vision-vs-roamer rule (founder's canonical example, SPEC-0005
 * §1): the one action we can prescribe against repeated rotation deaths
 * without a matchup card. Carries a concrete time (SPEC-0003 rule 2).
 * English form kept as a named export for back-compat; per-locale forms live
 * in the i18n catalog.
 */
export const VISION_VS_ROAMER_ACTION = lessonMessages.en.visionVsRoamerAction;

/** A hero that killed the player at least twice during the laning stage. */
interface RepeatKiller {
  killerHeroId: number;
  deaths: AttributedDeath[];
}

/**
 * The hero with the most laning deaths against the player, requiring at least
 * two — one death is an accident, a repeat from one hero is a pattern
 * (founder decision 2026-07-13). `rotationsOnly` narrows the search to deaths
 * the conservative §1 rule flagged as rotations.
 */
function repeatLaningKiller(
  laningDeaths: AttributedDeath[],
  rotationsOnly: boolean,
): RepeatKiller | undefined {
  const byKiller = new Map<number, AttributedDeath[]>();
  for (const death of laningDeaths) {
    if (death.killerHeroId === undefined) continue;
    if (rotationsOnly && death.fromRotation !== true) continue;
    byKiller.set(death.killerHeroId, [
      ...(byKiller.get(death.killerHeroId) ?? []),
      death,
    ]);
  }
  const repeat = [...byKiller.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .find(([, deaths]) => deaths.length >= 2);
  return repeat === undefined
    ? undefined
    : { killerHeroId: repeat[0], deaths: repeat[1] };
}

/**
 * Synthesizes the lesson behind the laning-deaths finding from whichever
 * teaching source can explain it (SPEC-0005 §1 + §2).
 *
 * Two patterns are recognized, both requiring ≥2 laning deaths from the SAME
 * hero (founder decision 2026-07-13):
 * - a ROTATION pattern (the §1 conservative rule) — teachable on its own via
 *   the explicit vision-vs-roamer rule;
 * - a plain repeated-killer pattern — facts only, so it teaches ONLY when a
 *   §2 matchup card supplies the mechanism, else the insight stays an
 *   observation.
 *
 * A matching card always wins: it carries hero-specific knowledge the match
 * data cannot, so it replaces the generic action and its `why` is appended to
 * the attribution facts (source becomes `matchup-knowledge`).
 */
export function deathAttributionLesson(
  attributed: AttributedDeath[],
  locale: Locale = "en",
  matchup?: MatchupContext,
  cards?: readonly MatchupCard[],
): RenderedLesson | undefined {
  // Deliberately narrower than the 15:00 fromRotation window: the lesson is
  // about the laning stage (<10:00); the wider flag stays for §4 consumers.
  const laningDeaths = attributed.filter(
    (d) => phaseOf(d.timeSeconds) === "laning",
  );
  const rotationRepeat = repeatLaningKiller(laningDeaths, true);
  const repeat = rotationRepeat ?? repeatLaningKiller(laningDeaths, false);
  if (repeat === undefined) return undefined;

  const fromRotation = rotationRepeat !== undefined;
  const r = refRenderer("lesson", locale);
  const clocks = repeat.deaths
    .map((d) => formatMatchClock(d.timeSeconds))
    .join(", ");
  const attributionWhy = fromRotation
    ? r(
        "deathAttributionWhy",
        repeat.deaths.length,
        laningDeaths.length,
        heroName(repeat.killerHeroId),
        clocks,
      )
    : r(
        "repeatedKillerWhy",
        repeat.deaths.length,
        laningDeaths.length,
        heroName(repeat.killerHeroId),
        clocks,
      );

  // A mixed repeat — the same hero killed you once from a rotation and once
  // standing in your lane — still deserves the rotation card if one exists:
  // the hero demonstrably rotates, and that card's trigger ("he left the
  // minimap") is the more specific thing to teach. The `why` stays the
  // neutral repeated-killer wording, since the rotation claim only holds for
  // part of the pattern.
  const anyRotation = repeat.deaths.some((d) => d.fromRotation === true);
  const contextTags: ContextTag[] = anyRotation
    ? ["deaths-from-rotation", "deaths-in-lane"]
    : ["deaths-in-lane"];
  const card =
    matchup === undefined
      ? undefined
      : findMatchupCard(repeat.killerHeroId, contextTags, matchup, cards);
  if (card !== undefined) {
    return {
      why: concatRendered(" ", [
        attributionWhy,
        cardRendered(card, "why", locale),
      ]),
      action: cardRendered(card, "action", locale),
      source: "matchup-knowledge",
    };
  }

  // No card: only the rotation pattern carries its own explicit rule. A plain
  // repeated killer is a fact without a mechanism — silence over guessing.
  if (!fromRotation) return undefined;
  return {
    why: attributionWhy,
    action: r("visionVsRoamerAction"),
    source: "death-attribution",
  };
}

/**
 * Fact-only killer summary for the observation path (SPEC-0005 §1: "the
 * insight stays an observation with the attribution facts in evidence").
 * Names and counts, zero advice. Undefined when no laning death has a known
 * killer.
 */
export function laningKillersSummary(
  attributed: AttributedDeath[],
  locale: Locale = "en",
): Rendered | undefined {
  const counts = new Map<number, number>();
  for (const death of attributed) {
    if (phaseOf(death.timeSeconds) !== "laning") continue;
    if (death.killerHeroId === undefined) continue;
    counts.set(death.killerHeroId, (counts.get(death.killerHeroId) ?? 0) + 1);
  }
  if (counts.size === 0) return undefined;
  const parts = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([hero, count]) =>
      count > 1 ? `${heroName(hero)} ×${count}` : heroName(hero),
    );
  return refRenderer("lesson", locale)("killedBy", parts.join(", "));
}
