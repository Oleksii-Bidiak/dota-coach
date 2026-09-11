import type { ShellNavItem } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { useAccount } from "../account";
import { fetchMatchEffects } from "../api";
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
 * for the whole game, «Хіл»/«Ефекти» are two of the three finders relocated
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
   * `bounds` is the server's own `defaultMatchWindow` over the very stream
   * this view renders, so «the whole match» is now one definition computed
   * once — `WINDOWED_VIEW_IDS` is `["effects"]`, so this is the right and
   * only source. The query key is byte-identical to the untouched key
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
        // The PROVIDER wraps the view dispatch unconditionally (D-07's "pick
        // once and every view answers") — a window survives a move between
        // views.
        //
        // The SLIDER is no longer painted here (07.1-06.7). A windowed view
        // renders `MatchWindowSlider` itself, inside its own pinned band, so
        // the handles stay beside the lens they are read with instead of
        // scrolling away above it — two `position: sticky` rows at the same
        // offset overlap, so "pinned together" means "in one band", and the
        // only place that band can hold both is inside the view. Which views
        // are windowed is still `WINDOWED_VIEW_IDS`, and still a decision
        // this file's own comment used to state: a control that changes
        // nothing on the view a reader is looking at teaches that the
        // product ignores its own inputs.
        <MatchWindowProvider matchBounds={matchBounds}>
          {/* The team layer above every view (SPEC-0075, founder direction
              2026-08-18): one match, ten players, said once for all lenses. */}
          <MatchTeamHeader steamAccountId={steamAccountId} matchId={matchId} />
          <MatchView
            viewId={viewId}
            steamAccountId={steamAccountId}
            matchId={matchId}
            storyForReport={storyForReport}
          />
        </MatchWindowProvider>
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
