import { formatMatchClock, regionPolygons } from "@dotacoach/core";
import {
  Button,
  Card,
  FreezeFrameMap,
  SectionHeading,
  type FrameDot,
} from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { fetchFreezeFrames, type FreezeFrame } from "../api";
import { useUiStrings } from "../i18n";

/**
 * Decision freeze-frames (SPEC-0021): the player's laning deaths, frozen five
 * seconds before each one. Question first, enemies withheld — the player
 * answers in their head, one button shows where the enemies actually were.
 * Never graded: positions are omniscient truth, not what the player could
 * see, so there is no machine-checkable right answer.
 */

/** Pure and constant — the same seven regions the detectors classify into,
 * built once rather than per frame per render. */
const MAP_REGIONS = regionPolygons();

function FrameCard({ frame }: { frame: FreezeFrame }) {
  const t = useUiStrings();
  // Local and one-way by contract: an answer can't be un-thought, so the
  // enemies don't re-hide, and nothing is persisted.
  const [revealed, setRevealed] = useState(false);

  const selfIsRadiant =
    frame.positions.find((position) => position.isSelf)?.isRadiant ?? true;
  const dots: FrameDot[] = frame.positions
    // Unrevealed enemies are FILTERED, not styled invisible: they must be
    // absent from the DOM, or dev tools would answer the question.
    .filter(
      (position) =>
        revealed || position.isSelf || position.isRadiant === selfIsRadiant,
    )
    .map((position) => {
      if (position.isSelf) {
        return {
          id: position.heroId,
          label: t.freezeFrameDotSelf(position.heroName),
          side: "self" as const,
          x: position.x,
          y: position.y,
        };
      }
      if (position.isRadiant === selfIsRadiant) {
        return {
          id: position.heroId,
          label: t.freezeFrameDotAlly(position.heroName),
          side: "ally" as const,
          x: position.x,
          y: position.y,
        };
      }
      const isKiller = position.heroId === frame.killerHeroId;
      return {
        id: position.heroId,
        label: isKiller
          ? t.freezeFrameDotKiller(position.heroName)
          : t.freezeFrameDotEnemy(position.heroName),
        side: "enemy" as const,
        isKiller,
        x: position.x,
        y: position.y,
      };
    });

  const clock = formatMatchClock(frame.frameTimeSeconds);
  return (
    <Card padding="md" className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-slate-200">
        {t.freezeFrameCaption(
          clock,
          frame.deathTimeSeconds - frame.frameTimeSeconds,
        )}
      </p>
      <FreezeFrameMap
        label={t.freezeFrameMapLabel(clock)}
        dots={dots}
        regions={MAP_REGIONS}
      />
      {revealed ? (
        // The reveal announced, not just drawn — the map alone is silent to a
        // screen reader that already passed it.
        <p role="status" className="text-sm text-slate-300">
          {t.freezeFrameRevealed}
          {frame.killerHeroName !== undefined &&
            ` ${t.freezeFrameKiller(frame.killerHeroName)}`}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-slate-300">{t.freezeFrameQuestion}</p>
          <Button onClick={() => setRevealed(true)}>
            {t.freezeFrameReveal}
          </Button>
        </div>
      )}
    </Card>
  );
}

export function FreezeFramesSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  const frames = useQuery({
    queryKey: ["freeze-frames", steamAccountId, matchId],
    queryFn: () => fetchFreezeFrames(steamAccountId, matchId),
    retry: false,
  });

  // A companion, not a deliverable: while loading, on error, and when the
  // player has no captured playback (SPEC-0026 scope) or no cached match, the
  // section simply does not exist — a placeholder would advertise a gap they
  // can do nothing about.
  if (!frames.isSuccess) return null;
  const { coverage, frames: list } = frames.data;
  // "no-deaths" is the exception (SPEC-0021 amended 2026-08-04): this player
  // HAS capture and has seen frames on other matches, so silence here reads
  // as a broken section rather than as an absence.
  const noFrames = coverage === "no-deaths";
  if (!noFrames && (coverage !== "ok" || list.length === 0)) return null;

  return (
    <section
      aria-label={t.regionFreezeFrames}
      className="flex flex-col gap-3 border-t border-slate-800 pt-6"
    >
      <SectionHeading>{t.freezeFramesHeading}</SectionHeading>
      {noFrames ? (
        <p role="status" className="text-sm text-slate-300">
          {t.freezeFrameNoDeaths}
        </p>
      ) : (
        <ul className="flex list-none flex-col gap-4 p-0">
          {list.map((frame) => (
            <li key={frame.deathTimeSeconds}>
              <FrameCard frame={frame} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
