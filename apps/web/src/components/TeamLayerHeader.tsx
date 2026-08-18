import {
  formatMatchClock,
  heroName,
  type RoomTeamLayer,
} from "@dotacoach/core";
import { SectionHeading } from "@dotacoach/ui";

import { useUiStrings } from "../i18n";
import { HeroPortrait } from "./HeroPortrait";

/**
 * The team layer's header block — result, kill score, duration, the two
 * lineups. ONE implementation with two homes (SPEC-0075, the founder's
 * «командний розбір у всіх розборах»): the room's guest view and the match
 * page. Presentation only; every number arrives composed.
 */
export function TeamLayerHeader({ layer }: { layer: RoomTeamLayer }) {
  const t = useUiStrings();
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
