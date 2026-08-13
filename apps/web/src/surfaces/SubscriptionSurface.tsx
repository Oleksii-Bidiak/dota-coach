import { SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { useAccount } from "../account";
import { fetchMyCoverage } from "../api";
import { coverageSentence } from "../components/coverageSentence";
import { ErrorNote, Loading } from "../components/Notices";
import { useUiStrings } from "../i18n";
import { Shell } from "../Shell";

/**
 * «Підписка» — and it says only what is true.
 *
 * There is no subscription: the table is empty and no plan name or price exists
 * anywhere in the code. What DOES exist is capture coverage (SPEC-0036), which
 * is the thing a plan would actually buy, so that is what this surface shows.
 * A plausible invented price on a real screen is the same defect class as an
 * invented GPM, one step closer to the user.
 */
export function SubscriptionSurface() {
  const t = useUiStrings();
  const { session } = useAccount();

  const coverage = useQuery({
    queryKey: ["coverage", session?.steamAccountId],
    queryFn: () => fetchMyCoverage(session!.steamAccountId),
    enabled: session !== null,
    retry: false,
  });

  return (
    <Shell screenName={t.surfaceSubscription} currentSurfaceId="subscription">
      <p className="max-w-[62ch] text-muted">{t.subscriptionLead}</p>

      {session === null ? (
        <p className="text-sm text-muted">{t.signInWhy}</p>
      ) : (
        <section
          aria-label={t.surfaceSubscription}
          className="flex flex-col gap-3 border-t border-hairline pt-6"
        >
          <SectionHeading>{t.accountHeading}</SectionHeading>
          {coverage.isError && <ErrorNote error={coverage.error} />}
          {coverage.isLoading && <Loading>{t.loadingMatches}</Loading>}
          {coverage.isSuccess && (
            <p className="text-sm text-muted">
              {coverageSentence(coverage.data, t)}
            </p>
          )}
        </section>
      )}
    </Shell>
  );
}
