import { useQuery } from "@tanstack/react-query";

import { fetchTeamLayer } from "../api";
import { TeamLayerHeader } from "../components/TeamLayerHeader";
import { useUiStrings } from "../i18n";

/**
 * The match page's team header (SPEC-0075 Phase 2): the same all-ten layer
 * the room shows, on the owner's own page — «командний розбір у всіх
 * розборах» (founder, 2026-08-18). Quiet on loading, error and `no-match`:
 * the header is context, and context must never block the report below it.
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
    </section>
  );
}
