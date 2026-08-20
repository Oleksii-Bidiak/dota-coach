import { ChronologyAxis, SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { fetchTeamLayer } from "../api";
import { fightOnlyMoments } from "../components/teamChronology";
import { TeamLayerHeader } from "../components/TeamLayerHeader";
import { useUiStrings } from "../i18n";

/**
 * The match page's team header (SPEC-0075 Phase 2): the same all-ten layer
 * the room shows, on the owner's own page — «командний розбір у всіх
 * розборах» (founder, 2026-08-18). Quiet on loading, error and `no-match`:
 * the header is context, and context must never block the report below it.
 *
 * SPEC-0077 adds the fights strip: fights only, signed for the owner's side
 * (the door names it) — the full all-ten death list stays the room's; here
 * it is context and stays compact.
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
  const fights = fightOnlyMoments(
    layer.data.teamLayer,
    layer.data.viewerIsRadiant,
    t,
  );
  return (
    <section aria-label={t.regionRoomTeam} className="flex flex-col gap-3">
      <TeamLayerHeader layer={layer.data.teamLayer} />
      {fights.length > 0 && (
        <div role="group" aria-label={t.matchFightsHeading}>
          <SectionHeading level="sub">{t.matchFightsHeading}</SectionHeading>
          <div className="mt-2">
            <ChronologyAxis label={t.matchFightsHeading} moments={fights} />
          </div>
        </div>
      )}
    </section>
  );
}
