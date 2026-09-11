import { useQuery } from "@tanstack/react-query";

import { fetchTeamLayer } from "../api";
import { TeamLayerHeader } from "../components/TeamLayerHeader";
import { useUiStrings } from "../i18n";

/**
 * The match page's team header (SPEC-0075 Phase 2): the same all-ten layer
 * the room shows, on the owner's own page — «командний розбір у всіх
 * розборах» (founder, 2026-08-18). Quiet on loading, error and `no-match`:
 * the header is context, and context must never block the report below it.
 *
 * **The death chronology came OFF this header on 2026-09-10** (founder, on
 * the live screen: «розгортка по вбивствах також має бути прихованим, зараз
 * тільки заважає, треба постійно скролити»). It sits above EVERY view of a
 * match, so its vertical axis pushed the view a reader actually opened below
 * the fold — the cost of «командний розбір у всіх розборах» turned out to be
 * paid on every scroll.
 *
 * What it replaces is the 2026-08-20 walkthrough decision (SPEC-0077: the
 * FULL chronology with fights folded in, «повна хронологія і там»), and it
 * replaces it in ONE of its two homes: `TeamChronology` is untouched and the
 * ROOM still renders it in full, which is where a reader goes for the
 * chronology on purpose rather than meeting it on the way to something else.
 *
 * The team layer's own header — result, kill score, duration, both lineups —
 * stays: it is four lines, it is the context every view is read against, and
 * nobody has to scroll past it.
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
      <TeamLayerHeader layer={layer.data.teamLayer} density="compact" />
    </section>
  );
}
