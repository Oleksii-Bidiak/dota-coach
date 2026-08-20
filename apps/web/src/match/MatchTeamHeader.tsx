import { useQuery } from "@tanstack/react-query";

import { fetchTeamLayer } from "../api";
import { TeamChronology } from "../components/teamChronology";
import { TeamLayerHeader } from "../components/TeamLayerHeader";
import { useUiStrings } from "../i18n";

/**
 * The match page's team header (SPEC-0075 Phase 2): the same all-ten layer
 * the room shows, on the owner's own page — «командний розбір у всіх
 * розборах» (founder, 2026-08-18). Quiet on loading, error and `no-match`:
 * the header is context, and context must never block the report below it.
 *
 * SPEC-0077 + the 2026-08-20 walkthrough: the FULL chronology with fights
 * folded in, identical to the room's (the fights-only strip was the returned
 * decision and the founder replayed it — «повна хронологія і там»), mirrored
 * around the owner's side, which the door names.
 */
export function MatchTeamHeader({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  const layer = useQuery({
    queryKey: ["team-layer", steamAccountId, matchId],
    queryFn: () => fetchTeamLayer(steamAccountId, matchId),
    retry: false,
    // The cached match is immutable — a refetch could only answer the same.
    staleTime: Infinity,
  });

  if (!layer.isSuccess || layer.data.teamLayer === undefined) return null;
  return (
    <section aria-label={t.regionRoomTeam} className="flex flex-col gap-3">
      <TeamLayerHeader layer={layer.data.teamLayer} />
      <TeamChronology
        layer={layer.data.teamLayer}
        oursIsRadiant={layer.data.viewerIsRadiant}
      />
    </section>
  );
}
