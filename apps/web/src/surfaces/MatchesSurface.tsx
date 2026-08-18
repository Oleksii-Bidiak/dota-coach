import { StatCell } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { useAccount } from "../account";
import { fetchRecentMatches } from "../api";
import { AccountPanel } from "../components/AccountPanel";
import { PrivacyNote } from "../components/PrivacyNote";
import { useUiStrings } from "../i18n";
import { matchHref } from "../routing";
import { Shell } from "../Shell";
import { MatchPicker } from "./MatchPicker";

/**
 * «Вхід і матчі» — the way in, and the list of games to look at.
 *
 * Picking a match NAVIGATES rather than expanding this page. That is the whole
 * structural point of SPEC-0060: a match is a subject with several views, so it
 * gets an address, and this surface stops being the place everything happens.
 *
 * The canonical header (SPEC-0075 Phase 1b): kicker, the verdict headline,
 * the Steam-window sentence — «якщо матчу тут немає, його не приховав
 * застосунок» — and the two StatCells. The signed-out state carries the same
 * hierarchy with the Steam sign-in control (founder decision 1: the mockup's
 * Steam-ID input contradicts shipped auth); the control itself lives in
 * `AccountPanel` below, unchanged.
 */
export function MatchesSurface() {
  const t = useUiStrings();
  const { session, steamAccountId, setStoryForReport, signOut } = useAccount();

  // The same query key MatchPicker uses — TanStack dedupes, so the count for
  // the header and the list below are one fetch, never two.
  const matches = useQuery({
    queryKey: ["matches", steamAccountId],
    queryFn: () => fetchRecentMatches(steamAccountId!),
    enabled: steamAccountId !== null,
  });
  const count = matches.isSuccess ? matches.data.matches.length : undefined;

  return (
    <Shell
      screenName={t.surfaceMatches}
      currentSurfaceId="matches"
      context={
        steamAccountId === null
          ? undefined
          : count === undefined
            ? `STEAM ${steamAccountId}`
            : t.matchesContextLine(steamAccountId, count)
      }
    >
      <header className="flex flex-col gap-3">
        <p className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
          {t.matchesKicker}
        </p>
        {steamAccountId === null ? (
          <>
            <h1 className="font-serif text-verdict text-hi">
              {t.matchesSignedOutHeadline}
            </h1>
            <p className="max-w-[66ch] text-copy-sm text-muted">
              {t.matchesSignedOutNote}
            </p>
          </>
        ) : (
          <>
            <h1 className="font-serif text-verdict text-hi">
              {t.matchesHeadline}
            </h1>
            <p className="max-w-[66ch] text-copy-sm text-muted">
              {t.matchesWindowNote}
            </p>
            {/* The canonical 1px-gap grid over hairline — cell borders drawn
                by the background, the design system's stat-strip pattern. */}
            <div className="grid max-w-md grid-cols-2 gap-px border border-hairline bg-hairline">
              <StatCell
                className="bg-panel p-3"
                label="Steam ID"
                value={steamAccountId}
              />
              <StatCell
                className="bg-panel p-3"
                label={t.matchesInWindowLabel}
                value={count ?? "—"}
              />
            </div>
          </>
        )}
      </header>

      <MatchPicker
        steamAccountId={steamAccountId}
        onPick={(matchId, story) => {
          setStoryForReport(story);
          // The row's own href navigates in a browser; setting the hash here
          // too keeps snapshot-and-go atomic in environments that do not
          // navigate on fragment anchors (jsdom included).
          window.location.hash = matchHref(matchId, "report");
        }}
      />

      <AccountPanel
        session={session}
        steamAccountId={steamAccountId}
        onSignedOut={signOut}
      />

      {/* Always visible: a privacy note a tester has to hunt for is not a
          privacy note (SPEC-0010). */}
      <PrivacyNote />
    </Shell>
  );
}
