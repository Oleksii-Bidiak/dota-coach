import type { ShellNavItem } from "@dotacoach/ui";

import { useAccount } from "../account";
import { useUiStrings } from "../i18n";
import { matchHref, type MatchViewId } from "../routing";
import { Shell } from "../Shell";
import { MatchDamageView } from "./MatchDamageView";
import { MatchEffectsView } from "./MatchEffectsView";
import { MatchHealingView } from "./MatchHealingView";
import { MatchMitigationView } from "./MatchMitigationView";
import { MatchReportView } from "./MatchReportView";
import { MatchScoreboardView } from "./MatchScoreboardView";
import { MatchTeamHeader } from "./MatchTeamHeader";
import { MatchTimelineView } from "./MatchTimelineView";

/**
 * One match, SEVEN ways to look at it (SPEC-0060, filled in by SPEC-0061 and
 * Phase 7's D-07/07-08 — see `routing.ts`'s own comment for the full
 * history, including D-20's six-view target and why three of them waited
 * for 07-08).
 *
 * The views are LENSES on one subject, not pages: «Хронологія» lays the
 * report's own findings out in time, «Шкода» answers "who dealt how much"
 * for the whole game, «Мітигація»/«Хіл»/«Ефекти» are the three finders
 * relocated verbatim from the dissolved Phase 1.9. None of them introduces a
 * fact the report does not already carry or a lesson `1.5 D-06`'s structural
 * fence forbids.
 *
 * «Кімната» is not here and that is a decision, not an omission — see
 * `MATCH_VIEW_IDS`.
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
    // «Табло» goes FIRST (Phase 7, D-07) — the one place the copy-paste
    // below is not literal.
    {
      id: "scoreboard",
      label: t.viewScoreboard,
      href: matchHref(matchId, "scoreboard"),
    },
    { id: "report", label: t.viewReport, href: matchHref(matchId, "report") },
    {
      id: "timeline",
      label: t.viewTimeline,
      href: matchHref(matchId, "timeline"),
    },
    {
      id: "damage",
      label: t.viewDamage,
      href: matchHref(matchId, "damage"),
    },
    {
      id: "mitigation",
      label: t.viewMitigation,
      href: matchHref(matchId, "mitigation"),
    },
    {
      id: "healing",
      label: t.viewHealing,
      href: matchHref(matchId, "healing"),
    },
    {
      id: "effects",
      label: t.viewEffects,
      href: matchHref(matchId, "effects"),
    },
  ];

  return (
    <Shell
      screenName={t.matchScreenName(matchId)}
      // A match is reached from «Вхід і матчі», so that is where you still are.
      currentSurfaceId="matches"
      views={views}
      currentViewId={viewId}
    >
      {/* Said ONCE, for every view, rather than four times: every view of a
          match is built from the account's own data, so none of them has
          anything to draw without one. An empty report shell would be worse
          than the sentence. */}
      {steamAccountId === null ? (
        <p role="status" className="text-muted">
          {t.matchSignedOut}
        </p>
      ) : (
        <>
          {/* The team layer above every view (SPEC-0075, founder direction
              2026-08-18): one match, ten players, said once for all lenses. */}
          <MatchTeamHeader steamAccountId={steamAccountId} matchId={matchId} />
          <MatchView
            viewId={viewId}
            steamAccountId={steamAccountId}
            matchId={matchId}
            storyForReport={storyForReport}
          />
        </>
      )}
    </Shell>
  );
}

function MatchView({
  viewId,
  steamAccountId,
  matchId,
  storyForReport,
}: {
  viewId: MatchViewId;
  steamAccountId: number;
  matchId: number;
  storyForReport: string | undefined;
}) {
  if (viewId === "scoreboard")
    return (
      <MatchScoreboardView steamAccountId={steamAccountId} matchId={matchId} />
    );
  if (viewId === "timeline")
    return (
      <MatchTimelineView
        steamAccountId={steamAccountId}
        matchId={matchId}
        storyForReport={storyForReport}
      />
    );
  if (viewId === "damage")
    return (
      <MatchDamageView steamAccountId={steamAccountId} matchId={matchId} />
    );
  if (viewId === "mitigation")
    return (
      <MatchMitigationView steamAccountId={steamAccountId} matchId={matchId} />
    );
  if (viewId === "healing")
    return (
      <MatchHealingView steamAccountId={steamAccountId} matchId={matchId} />
    );
  if (viewId === "effects")
    return (
      <MatchEffectsView steamAccountId={steamAccountId} matchId={matchId} />
    );
  return (
    <MatchReportView
      steamAccountId={steamAccountId}
      matchId={matchId}
      storyForReport={storyForReport}
    />
  );
}
