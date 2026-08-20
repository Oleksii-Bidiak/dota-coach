import {
  formatMatchClock,
  heroName,
  SWING_NOISE_FLOOR_GOLD,
  type RoomFight,
  type RoomTeamLayer,
} from "@dotacoach/core";
import type { AxisMoment } from "@dotacoach/ui";

import type { UiStrings } from "../i18n";
import { HeroPortrait } from "./HeroPortrait";

/**
 * The team chronology's axis moments (SPEC-0073/0075/0077), shared by its two
 * homes: the room's full chronology (fights folded in, singleton deaths as
 * before) and the match page's compact fights-only strip. One module so the
 * two homes cannot drift in how a fight reads.
 */

/**
 * Outcome tone (SPEC-0075 rule: colour means severity, never team): positive
 * when the swing favours the viewer's side beyond the noise floor, attention
 * when against, neutral between — and neutral whenever there is no viewer to
 * sign for or no measured swing, never a guess.
 */
export function fightTone(
  networthSwing: number | undefined,
  oursIsRadiant: boolean | undefined,
): AxisMoment["tone"] {
  if (networthSwing === undefined || oursIsRadiant === undefined)
    return "neutral";
  const viewerSigned = oursIsRadiant ? networthSwing : -networthSwing;
  if (viewerSigned > SWING_NOISE_FLOOR_GOLD) return "positive";
  if (viewerSigned < -SWING_NOISE_FLOOR_GOLD) return "attention";
  return "neutral";
}

/** Radiant-positive lead → the game's own side names, never ours. */
function swingSide(swing: number): string {
  return swing >= 0 ? "Radiant" : "Dire";
}

function fightTitle(
  fight: RoomFight,
  oursIsRadiant: boolean | undefined,
  t: UiStrings,
): string {
  // Viewer-first counts when the viewer's side is known, radiant-first
  // otherwise — same convention as the swing sign below.
  const counts =
    oursIsRadiant === false
      ? t.roomFightDeaths(fight.direDeaths, fight.radiantDeaths)
      : t.roomFightDeaths(fight.radiantDeaths, fight.direDeaths);
  if (fight.networthSwing === undefined) return counts;
  const magnitude = Math.abs(fight.networthSwing).toLocaleString();
  if (oursIsRadiant === undefined) {
    return `${counts} · ${t.roomFightSwingNeutral(swingSide(fight.networthSwing), magnitude)}`;
  }
  const viewerSigned = oursIsRadiant
    ? fight.networthSwing
    : -fight.networthSwing;
  return `${counts} · ${t.roomFightSwingViewer(`${viewerSigned >= 0 ? "+" : "−"}${magnitude}`)}`;
}

/** The member deaths, portraits as the singleton rows carry them. */
function fightDetail(
  layer: RoomTeamLayer,
  fight: RoomFight,
  t: UiStrings,
): AxisMoment["detail"] {
  return (
    <span className="flex flex-col gap-1">
      {layer.deaths
        .slice(fight.startIndex, fight.endIndex + 1)
        .map((death, offset) => (
          <span
            key={`${death.timeSeconds}-${death.victimHeroId}-${offset}`}
            className="flex items-center gap-2"
          >
            <HeroPortrait heroId={death.victimHeroId} />
            <span className="font-mono tabular-nums">
              {formatMatchClock(death.timeSeconds)}
            </span>
            <span>
              {heroName(death.victimHeroId)}
              {death.killerHeroId !== undefined &&
                ` — ${t.roomKilledBy(heroName(death.killerHeroId))}`}
            </span>
          </span>
        ))}
    </span>
  );
}

function fightMoment(
  layer: RoomTeamLayer,
  fight: RoomFight,
  oursIsRadiant: boolean | undefined,
  t: UiStrings,
): AxisMoment {
  return {
    key: `fight-${fight.startIndex}`,
    seconds: fight.startSeconds,
    clock: formatMatchClock(fight.startSeconds),
    endClock: formatMatchClock(fight.endSeconds),
    tone: fightTone(fight.networthSwing, oursIsRadiant),
    level: "headline",
    title: fightTitle(fight, oursIsRadiant, t),
    detail: fightDetail(layer, fight, t),
  };
}

function singleDeathMoment(
  layer: RoomTeamLayer,
  index: number,
  oursIsRadiant: boolean | undefined,
  sideOf: ReadonlyMap<number, boolean>,
  t: UiStrings,
): AxisMoment {
  const death = layer.deaths[index]!;
  const victimRadiant = sideOf.get(death.victimHeroId);
  const ours =
    oursIsRadiant === undefined || victimRadiant === undefined
      ? undefined
      : victimRadiant === oursIsRadiant;
  return {
    key: `${death.timeSeconds}-${death.victimHeroId}-${index}`,
    seconds: death.timeSeconds,
    clock: formatMatchClock(death.timeSeconds),
    // A single death stays NEUTRAL on purpose: a per-death tone would be a
    // pure function of team, which the design system forbids. Tones live on
    // fights, where they mean outcome (SPEC-0077).
    tone: "neutral",
    level: "supporting",
    title: heroName(death.victimHeroId),
    ...(death.killerHeroId === undefined
      ? {}
      : { detail: t.roomKilledBy(heroName(death.killerHeroId)) }),
    ...(ours === undefined
      ? {}
      : { side: ours ? ("ours" as const) : ("theirs" as const) }),
    leading: <HeroPortrait heroId={death.victimHeroId} />,
  };
}

/**
 * The room home: the full chronology with fights folded in — a fight is ONE
 * interval moment carrying its member deaths in `detail`; deaths outside any
 * fight render exactly as before (SPEC-0077). Fights are contiguous runs of
 * the sorted `deaths`, so a single index walk covers everything once.
 */
export function teamChronologyMoments(
  layer: RoomTeamLayer,
  oursIsRadiant: boolean | undefined,
  t: UiStrings,
): AxisMoment[] {
  const sideOf = new Map(
    layer.lineup.map((entry) => [entry.heroId, entry.isRadiant]),
  );
  const fightAt = new Map(
    layer.fights.map((fight) => [fight.startIndex, fight]),
  );
  const moments: AxisMoment[] = [];
  for (let index = 0; index < layer.deaths.length; index += 1) {
    const fight = fightAt.get(index);
    if (fight !== undefined) {
      moments.push(fightMoment(layer, fight, oursIsRadiant, t));
      index = fight.endIndex;
    } else {
      moments.push(singleDeathMoment(layer, index, oursIsRadiant, sideOf, t));
    }
  }
  return moments;
}

/**
 * The match-page home: fights only. The full all-ten list lives in the room;
 * above the owner's report the team layer is context, and context stays
 * compact — deaths outside fights render there exactly as today, i.e. not at
 * all (the conservative reading, returned to the founder for his word).
 */
export function fightOnlyMoments(
  layer: RoomTeamLayer,
  oursIsRadiant: boolean | undefined,
  t: UiStrings,
): AxisMoment[] {
  return layer.fights.map((fight) =>
    fightMoment(layer, fight, oursIsRadiant, t),
  );
}
