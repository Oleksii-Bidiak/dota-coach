import {
  formatMatchClock,
  heroName,
  type RoomTeamLayer,
} from "@dotacoach/core";
import { SectionHeading } from "@dotacoach/ui";

import { useUiStrings } from "../i18n";
import { HeroPortrait } from "./HeroPortrait";

/**
 * How much of the team layer is PAINTED (founder ruling 2026-09-11, canvas
 * variant B).
 *
 * `comfortable` is the shipped block: a result heading, the score and
 * duration on their own line, and the two lineups as named rows. Correct in
 * the ROOM, where the team read is what you came for.
 *
 * `compact` is one line and one row: result · score · duration, then ten
 * portraits with a gap between the sides and no names. On the match page
 * this block sits above EVERY view, so its height is paid on every scroll of
 * every ракурс — and the reader who got there already chose one hero with
 * the lens. Names stay in each portrait's accessible name, so nothing is
 * lost to a screen reader.
 */
export type TeamLayerHeaderDensity = "comfortable" | "compact";

/**
 * The team layer's header block — result, kill score, duration, the two
 * lineups. ONE implementation with two homes (SPEC-0075, the founder's
 * «командний розбір у всіх розборах»): the room's guest view and the match
 * page. Presentation only; every number arrives composed.
 */
export function TeamLayerHeader({
  layer,
  density = "comfortable",
}: {
  layer: RoomTeamLayer;
  density?: TeamLayerHeaderDensity;
}) {
  const t = useUiStrings();
  if (density === "compact") {
    return (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <p className="font-mono text-label tracking-label-sm text-dim uppercase">
          {t.roomResult(layer.didRadiantWin)}
          {" · "}
          {t.roomScoreLine(layer.radiantKills, layer.direKills)}
          {" · "}
          {t.roomDurationLine(formatMatchClock(layer.durationSeconds))}
        </p>
        {[true, false].map((isRadiant) => (
          <ul
            key={isRadiant ? "radiant" : "dire"}
            aria-label={isRadiant ? "Radiant" : "Dire"}
            className="flex flex-wrap items-center gap-1.5"
          >
            {layer.lineup
              .filter((entry) => entry.isRadiant === isRadiant)
              .map((entry) => (
                <li key={entry.heroId} className="flex">
                  {/* No name rides beside it here, so the portrait carries
                      the hero's own words — `HeroPortrait`'s `alt=""`
                      contract holds only while a sibling name exists. */}
                  <span role="img" aria-label={heroName(entry.heroId)}>
                    <HeroPortrait heroId={entry.heroId} />
                  </span>
                </li>
              ))}
          </ul>
        ))}
      </div>
    );
  }
  return (
    <>
      <SectionHeading>{t.roomResult(layer.didRadiantWin)}</SectionHeading>
      <p className="text-sm text-body">
        {t.roomScoreLine(layer.radiantKills, layer.direKills)}
        {" · "}
        {t.roomDurationLine(formatMatchClock(layer.durationSeconds))}
      </p>
      <div className="flex flex-col gap-2">
        {[true, false].map((isRadiant) => (
          <ul
            key={isRadiant ? "radiant" : "dire"}
            aria-label={isRadiant ? "Radiant" : "Dire"}
            className="flex flex-wrap items-center gap-2"
          >
            {layer.lineup
              .filter((entry) => entry.isRadiant === isRadiant)
              .map((entry) => (
                <li key={entry.heroId} className="flex items-center gap-1.5">
                  {/* The portrait's alt is empty BECAUSE the name rides
                      beside it (HeroPortrait's own contract). */}
                  <HeroPortrait heroId={entry.heroId} />
                  <span className="text-sm text-body">
                    {heroName(entry.heroId)}
                  </span>
                </li>
              ))}
          </ul>
        ))}
      </div>
    </>
  );
}
