import { useQuery } from "@tanstack/react-query";

import { requestReport, type ServedReport } from "../api";
import { useLocale } from "../i18n";

/**
 * The one report query every view of a match shares.
 *
 * A hook rather than two copies of a query key, and the reason is a bug class
 * rather than tidiness: two views spelling the key differently would split the
 * cache and POST the same report twice, while two views spelling it the same
 * way by hand would drift the first time one of them changed. There is no
 * `GET /api/reports/:matchId` — a report is obtainable only by POST, which
 * serves a stored one for free but is still a request worth making once.
 *
 * The story rides along for the same reason it does in the report view: it is
 * part of what the request MEANS, and a view that omitted it would race the
 * one that includes it for the same cache slot.
 */
export function useMatchReport(
  steamAccountId: number | null,
  matchId: number | null,
  storyForReport: string | undefined,
) {
  const { locale } = useLocale();
  return useQuery<ServedReport>({
    queryKey: ["report", steamAccountId, matchId, locale],
    queryFn: () =>
      requestReport(steamAccountId!, matchId!, locale, storyForReport),
    enabled: steamAccountId !== null && matchId !== null,
    // 4xx answers are final — retrying them would only spend vendor quota.
    retry: false,
  });
}
