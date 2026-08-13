import { useAccount } from "../account";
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
 */
export function MatchesSurface() {
  const t = useUiStrings();
  const { session, steamAccountId, setStoryForReport, signOut } = useAccount();

  return (
    <Shell
      screenName={t.surfaceMatches}
      currentSurfaceId="matches"
      context={steamAccountId === null ? undefined : `STEAM ${steamAccountId}`}
    >
      <p className="text-muted">{t.tagline}</p>

      <MatchPicker
        steamAccountId={steamAccountId}
        selectedMatchId={null}
        onPick={(matchId, story) => {
          setStoryForReport(story);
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
