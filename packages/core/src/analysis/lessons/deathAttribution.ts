import type { Match, PlayerPerformance } from "../../domain/match";
import { heroName } from "../../domain/heroNames";
import type { Role } from "../../domain/player";
import type { Lesson } from "../../domain/report";
import { lessonMessages } from "../../i18n/lessons";
import type { Locale } from "../../i18n/locale";
import { formatMatchClock, phaseOf } from "../phases";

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
}

/** Rotation rule cutoff: rotations are an early-game pattern (SPEC-0005 §1). */
const ROTATION_CUTOFF_SECONDS = 900;

/**
 * Physical lane a role lays claim to at the start of a game. Radiant safe
 * lane is bottom, Dire safe lane is top; supports lane with their cores.
 * Derived from position + side — no vendor lane field needed. Undefined when
 * the role is unresolved (never guess).
 */
function assignedLane(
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
    const killerLane =
      killer === undefined
        ? undefined
        : assignedLane(killer.role, killer.isRadiant);
    const killerRotates = killer?.role === "pos2" || killer?.role === "pos3";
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

/**
 * Synthesizes the death-attribution lesson for the laning-deaths finding.
 * Fires only on the unambiguous pattern (founder decision 2026-07-13): at
 * least 2 laning-phase deaths attributed to a ROTATION by the SAME hero.
 * Anything weaker returns undefined — the insight stays an observation
 * (attribution alone never invents an action).
 */
export function deathAttributionLesson(
  attributed: AttributedDeath[],
  locale: Locale = "en",
): Lesson | undefined {
  // Deliberately narrower than the 15:00 fromRotation window: the lesson is
  // about the laning stage (<10:00); the wider flag stays for future §2/§4
  // consumers.
  const laningDeaths = attributed.filter(
    (d) => phaseOf(d.timeSeconds) === "laning",
  );
  const rotations = laningDeaths.filter(
    (d) => d.fromRotation === true && d.killerHeroId !== undefined,
  );
  const byKiller = new Map<number, AttributedDeath[]>();
  for (const death of rotations) {
    const killer = death.killerHeroId!;
    byKiller.set(killer, [...(byKiller.get(killer) ?? []), death]);
  }
  const repeat = [...byKiller.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .find(([, deaths]) => deaths.length >= 2);
  if (repeat === undefined) return undefined;

  const [killerHeroId, deaths] = repeat;
  const clocks = deaths.map((d) => formatMatchClock(d.timeSeconds)).join(", ");
  const m = lessonMessages[locale];
  return {
    why: m.deathAttributionWhy(
      deaths.length,
      laningDeaths.length,
      heroName(killerHeroId),
      clocks,
    ),
    action: m.visionVsRoamerAction,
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
): string | undefined {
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
  return lessonMessages[locale].killedBy(parts.join(", "));
}
