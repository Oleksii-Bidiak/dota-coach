import type { ShellNavItem } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { useAccount } from "../account";
import { fetchMatchEffects, type EffectsRosterEntry } from "../api";
import { useUiStrings } from "../i18n";
import { matchHref, type MatchViewId } from "../routing";
import { Shell } from "../Shell";
import { MatchDamageView } from "./MatchDamageView";
import { MatchEffectsView } from "./MatchEffectsView";
import { MatchHealingView } from "./MatchHealingView";
import { MatchReportView } from "./MatchReportView";
import { MatchScoreboardView } from "./MatchScoreboardView";
import { MatchTeamHeader } from "./MatchTeamHeader";
import { MatchTimelineView } from "./MatchTimelineView";
import { MatchDetailControls } from "./MatchDetailControls";
import {
  defaultLensHeroId,
  LENS_VIEW_IDS,
  MatchLensProvider,
} from "./MatchLensContext";
import {
  MatchWindowProvider,
  type MatchWindowBounds,
} from "./MatchWindowContext";

/**
 * One match, SIX ways to look at it (SPEC-0060, filled in by SPEC-0061 and
 * Phase 7's D-07/07-08 — see `routing.ts`'s own comment for the full
 * history, including D-20's six-view target and why three of them waited
 * for 07-08). **Superseded 2026-09-04 (Phase 07.1-05, D-10):** «Мітигація» is
 * retired — the view called a stun landing ON a hero a protection window,
 * and the founder's own ruling deletes the whole view, not only its column.
 * `summariseMitigation` survives in `packages/core` as the effects matrix's
 * raw material; only the view, its section and its scoreboard column are
 * gone. Seven views shipped for one day before this correction.
 *
 * The views are LENSES on one subject, not pages: «Хронологія» lays the
 * report's own findings out in time, «Шкода» answers "who dealt how much"
 * for the whole game, «Лікування»/«Ефекти» are two of the three finders relocated
 * verbatim from the dissolved Phase 1.9 (the third, «Мітигація», is retired
 * above). None of them introduces a fact the report does not already carry
 * or a lesson `1.5 D-06`'s structural fence forbids.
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

  /*
   * The slider's extent comes from the DATA, not from a typed-in zero
   * (founder, 2026-09-06: «0:00 — це гонг, а гра починається раніше»).
   *
   * What was here before — `{ fromSeconds: 0, toSeconds: durationSeconds }` —
   * was wrong at both ends against this match's own banked stream. Measured
   * on 8978267656: `modifiers` runs from −89.9 s (the pre-horn strategy
   * window, where the starting items are bought) to 2993.6, while the slider
   * offered 0 to ~2847. The floor amputated ninety seconds of real data, and
   * because an UNTOUCHED slider sends no window at all, merely nudging the
   * handles and putting them back narrowed the answer.
   *
   * `bounds` is the server's own `defaultMatchWindow`, computed once and
   * shared by every windowed view. Since 07.1-07 that is more than one view
   * — «Шкода» is windowed too — and the bounds still come from the EFFECTS
   * response on purpose: the slider lives in a band that spans all three
   * detail tabs, so a reader who narrows it on one tab and switches must
   * find the handle where he left it. Per-view bounds would move it under
   * him. The two streams span the same match either way.
   *
   * The query key is byte-identical to the untouched key
   * `EffectMatrixSection` uses, so TanStack dedupes it and this costs no
   * second request.
   */
  const effects = useQuery({
    queryKey: ["effects", steamAccountId, matchId] as const,
    queryFn: () => fetchMatchEffects(steamAccountId as number, matchId),
    enabled: steamAccountId !== null,
    retry: false,
    staleTime: Infinity,
  });
  // Degenerate until the stream answers — `MatchWindowProvider` already
  // widens the untouched window the moment real bounds arrive, the same way
  // it did while `durationSeconds` was still loading.
  const matchBounds: MatchWindowBounds = effects.data?.bounds ?? {
    fromSeconds: 0,
    toSeconds: 0,
  };

  /**
   * The view row, TWO LEVELS since 2026-09-11 (founder ruling on the canvas).
   *
   * One flat row of six mixed three kinds of thing: a summary, a text, a time
   * axis, and three matrices over three streams. His own structure —
   * «Табло|Звіт|Хронологія — це шапка матчу, Ефекти|Шкода|Лікування будуть
   * всередині нового пункту шапки Подробиці» — puts the three matrices under
   * a fourth top entry and leaves the first three where they are.
   *
   * **No route changed.** «Подробиці» links to the first detail view, and
   * every detail view keeps the address it always had (`#/match/<id>/effects`
   * and its two siblings), so every bookmark still resolves and
   * `MATCH_VIEW_IDS` is untouched. The grouping is a fact about the NAV, not
   * about the URL space — which is also why the top entry can be marked
   * current while the sub-row marks which of the three is open.
   */
  const detailViews: ShellNavItem[] = [
    {
      id: "effects",
      label: t.viewEffects,
      href: matchHref(matchId, "effects"),
    },
    {
      id: "damage",
      label: t.viewDamage,
      href: matchHref(matchId, "damage"),
    },
    {
      id: "healing",
      label: t.viewHealing,
      href: matchHref(matchId, "healing"),
    },
  ];
  const isDetailView = LENS_VIEW_IDS.includes(viewId);
  // `undefined` until the response lands; `MatchLensProvider` keeps the
  // reader's own later choice from being overwritten when it does.
  const roster = effects.data?.roster ?? [];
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
      id: "details",
      label: t.viewDetails,
      href: detailViews[0]!.href,
    },
  ];

  /**
   * Both page-scoped providers wrap the WHOLE shell, not only its children
   * (founder ruling 2026-09-11). The controls they feed are now painted in
   * the shell's own pinned band — above `children`, beside the detail tabs —
   * because that band has to be one `position: sticky` box or the tabs and
   * the lens land on top of each other. A provider mounted inside `children`
   * cannot reach it.
   *
   * D-07's substance is untouched: the window is still page-wide, still
   * survives a move between views, and still resets on leaving the match.
   * Only the subtree it covers grew by one shell.
   */
  return (
    <MatchWindowProvider matchBounds={matchBounds}>
      <MatchLensProvider defaultHeroId={defaultLensHeroId(roster)}>
        <MatchPageShell
          matchId={matchId}
          viewId={viewId}
          steamAccountId={steamAccountId}
          storyForReport={storyForReport}
          views={views}
          detailViews={detailViews}
          isDetailView={isDetailView}
          roster={roster}
        />
      </MatchLensProvider>
    </MatchWindowProvider>
  );
}

function MatchPageShell({
  matchId,
  viewId,
  steamAccountId,
  storyForReport,
  views,
  detailViews,
  isDetailView,
  roster,
}: {
  matchId: number;
  viewId: MatchViewId;
  steamAccountId: number | null;
  storyForReport: string | undefined;
  views: ShellNavItem[];
  detailViews: ShellNavItem[];
  isDetailView: boolean;
  roster: readonly EffectsRosterEntry[];
}) {
  const t = useUiStrings();
  return (
    <Shell
      screenName={t.matchScreenName(matchId)}
      // A match is reached from «Вхід і матчі», so that is where you still are.
      currentSurfaceId="matches"
      views={views}
      // The top row marks «Подробиці» for any of the three matrices — the
      // reader IS inside it — and the sub-row marks which one.
      currentViewId={isDetailView ? "details" : viewId}
      subViews={isDetailView ? detailViews : undefined}
      currentSubViewId={isDetailView ? viewId : undefined}
      pinned={
        isDetailView && steamAccountId !== null ? (
          <MatchDetailControls roster={roster} view={viewId} />
        ) : undefined
      }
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
