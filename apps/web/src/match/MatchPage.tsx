import type { ShellNavItem } from "@dotacoach/ui";

import { useAccount } from "../account";
import { useUiStrings } from "../i18n";
import { matchHref, type MatchViewId } from "../routing";
import { Shell } from "../Shell";
import { MatchReportView } from "./MatchReportView";

/**
 * One match, several ways to look at it.
 *
 * Exactly one view exists today. That is deliberate rather than incomplete: the
 * URL grammar and the view row are what SPEC-0061 appends to, and a row that
 * shipped empty could not be trusted to still work when the second view landed.
 */
export function MatchPage({
  matchId,
  viewId,
}: {
  matchId: number;
  viewId: MatchViewId;
}) {
  const t = useUiStrings();
  const { steamAccountId, storyForReport } = useAccount();

  const views: ShellNavItem[] = [
    { id: "report", label: t.viewReport, href: matchHref(matchId, "report") },
  ];

  return (
    <Shell
      screenName={t.matchScreenName(matchId)}
      // A match is reached from «Вхід і матчі», so that is where you still are.
      currentSurfaceId="matches"
      views={views}
      currentViewId={viewId}
    >
      <MatchReportView
        steamAccountId={steamAccountId}
        matchId={matchId}
        storyForReport={storyForReport}
      />
    </Shell>
  );
}
