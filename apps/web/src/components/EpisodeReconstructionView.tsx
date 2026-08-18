import {
  formatMatchClock,
  heroName,
  reconstructionMarkLabel,
  regionPolygons,
  trackPositionAt,
  type EpisodeReconstruction,
} from "@dotacoach/core";
import { Button, ReconstructionMap } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { fetchReconstruction, fetchRoomReconstruction } from "../api";
import { ErrorNote, Loading } from "../components/Notices";
import { useLocale, useUiStrings } from "../i18n";

const MAP_REGIONS = regionPolygons();

/**
 * The animated 2D reconstruction of one episode (SPEC-0072 §C). The math —
 * windows, tracks, interpolation, staleness — lives in core; this component
 * owns only the clock, the scrubber and the rAF loop (web-only by
 * core-portability). One fetch per MATCH, shared across the report's episode
 * cards through the query cache.
 */
export function EpisodeReconstructionView({
  steamAccountId,
  matchId,
  clockSeconds,
  roomToken,
}: {
  steamAccountId: number;
  matchId: number;
  clockSeconds: number;
  /**
   * Present inside a match room (SPEC-0073): the same view fetched through
   * the room's token door — `steamAccountId` is then the ATTACHED report's
   * owner, and the viewer may have no session at all.
   */
  roomToken?: string;
}) {
  const t = useUiStrings();

  const reconstruction = useQuery({
    queryKey:
      roomToken === undefined
        ? ["reconstruction", steamAccountId, matchId]
        : ["room-reconstruction", roomToken, steamAccountId],
    queryFn: () =>
      roomToken === undefined
        ? fetchReconstruction(steamAccountId, matchId)
        : fetchRoomReconstruction(roomToken, steamAccountId),
    retry: false,
    // Banked positions are immutable — a refetch could only answer the same.
    staleTime: Infinity,
  });

  if (reconstruction.isLoading) return <Loading>{t.progressLoading}</Loading>;
  if (reconstruction.isError) return <ErrorNote error={reconstruction.error} />;
  if (!reconstruction.isSuccess) return null;

  const episode =
    reconstruction.data.coverage === "ok"
      ? reconstruction.data.episodes.find(
          (candidate) => candidate.clockSeconds === clockSeconds,
        )
      : undefined;
  if (episode === undefined) {
    return <p className="text-sm text-muted">{t.reconstructionUnavailable}</p>;
  }
  return <ReconstructionPlayer episode={episode} />;
}

function ReconstructionPlayer({ episode }: { episode: EpisodeReconstruction }) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const [timeSeconds, setTimeSeconds] = useState(episode.windowStartSeconds);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last: number | undefined;
    const step = (now: number) => {
      const dt = last === undefined ? 0 : (now - last) / 1000;
      last = now;
      setTimeSeconds((previous) => {
        // Real-time playback: the window is 35 s and a coach mostly scrubs —
        // speed controls wait for someone to want them.
        const next = previous + dt;
        if (next >= episode.windowEndSeconds) {
          setPlaying(false);
          return episode.windowEndSeconds;
        }
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, episode.windowEndSeconds]);

  // Clock and game time differ by the pre-horn offset; the reconstruction
  // carries both stamps of the death, so the offset is theirs, not ours.
  const clockOffset = episode.clockSeconds - episode.deathTimeSeconds;
  const clock = formatMatchClock(Math.round(timeSeconds + clockOffset));
  const selfIsRadiant = episode.tracks.find((track) => track.isSelf)?.isRadiant;

  const dots = episode.tracks.flatMap((track) => {
    const at = trackPositionAt(track, timeSeconds);
    if (at === undefined) return [];
    const name = heroName(track.heroId);
    const side = track.isSelf
      ? ("self" as const)
      : track.isRadiant === selfIsRadiant
        ? ("ally" as const)
        : ("enemy" as const);
    const label =
      side === "self"
        ? t.reconstructionDotSelf(name)
        : side === "ally"
          ? t.reconstructionDotAlly(name)
          : t.reconstructionDotEnemy(name);
    return [
      {
        id: track.heroId,
        label,
        side,
        x: at.x,
        y: at.y,
        faded: at.stale,
        // Keyed on the VICTIM the reconstruction names, not on isSelf: today
        // the two coincide (the service filters to the viewer's deaths), but
        // that invariant lives two files away and the type carries the id.
        dead:
          track.heroId === episode.victimHeroId &&
          timeSeconds >= episode.deathTimeSeconds,
      },
    ];
  });

  const jumpTo = (target: number) => {
    setPlaying(false);
    setTimeSeconds(target);
  };

  return (
    <div className="mt-3 flex flex-col gap-2">
      <ReconstructionMap
        label={t.reconstructionMapLabel(clock)}
        dots={dots}
        regions={MAP_REGIONS}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          onClick={() => setPlaying((current) => !current)}
        >
          {playing ? t.reconstructionPause : t.reconstructionPlay}
        </Button>
        <input
          type="range"
          aria-label={t.reconstructionScrubberLabel}
          min={episode.windowStartSeconds}
          max={episode.windowEndSeconds}
          step={0.5}
          value={timeSeconds}
          onChange={(event) => jumpTo(Number(event.target.value))}
          className="min-w-32 flex-1"
        />
        <span role="status" className="font-mono text-sm tabular-nums text-hi">
          {clock}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {episode.marks.map((mark) => (
          <Button
            key={`${mark.kind}-${mark.timeSeconds}`}
            variant="secondary"
            onClick={() => jumpTo(mark.timeSeconds)}
          >
            {`${reconstructionMarkLabel(mark.kind, locale)} · ${formatMatchClock(mark.clockSeconds)}`}
          </Button>
        ))}
      </div>
      {episode.missingHeroIds.length > 0 && (
        <p className="text-sm text-dim">
          {t.reconstructionMissing(
            episode.missingHeroIds.map(heroName).join(", "),
          )}
        </p>
      )}
    </div>
  );
}
