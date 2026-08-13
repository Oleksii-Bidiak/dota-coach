import { Button, Card } from "@dotacoach/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { requestReport } from "../api";
import { DamageSection } from "../components/DamageSection";
import { FreezeFramesSection } from "../components/FreezeFramesSection";
import { ErrorNote, Loading } from "../components/Notices";
import { ReportView } from "../components/ReportView";
import { useLocale, useUiStrings } from "../i18n";

export interface MatchReportViewProps {
  steamAccountId: number | null;
  matchId: number | null;
  /** The SPEC-0018 snapshot taken when the match was picked. */
  storyForReport: string | undefined;
}

/**
 * The «Звіт» view of one match: the report itself, then the freeze-frames, then
 * the damage.
 */
export function MatchReportView({
  steamAccountId,
  matchId,
  storyForReport,
}: MatchReportViewProps) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const queryClient = useQueryClient();

  // A report is deterministic for a given match, so useQuery (cached per
  // match, no refetch churn) fits better than a mutation. 4xx answers are
  // final — retrying them would only spend vendor quota.
  // Locale is part of the key: a stored report is served as-is, but a FRESH
  // match generates in the active language.
  const report = useQuery({
    queryKey: ["report", steamAccountId, matchId, locale],
    queryFn: () =>
      requestReport(steamAccountId!, matchId!, locale, storyForReport),
    enabled: steamAccountId !== null && matchId !== null,
    retry: false,
  });

  // The SPEC-0018 escape hatch is a MUTATION, not a query flag: `regenerate`
  // spends an LLM call and inserts a row, and a flag inside an
  // auto-revalidated useQuery would re-fire on window focus or a locale
  // toggle with no user action (code review, 2026-08-03). A mutation fires
  // exactly once per click; the read query stays regenerate-free forever.
  const regenerateReport = useMutation({
    mutationFn: () =>
      requestReport(steamAccountId!, matchId!, locale, storyForReport, true),
    onSuccess: (served) => {
      queryClient.setQueryData(
        ["report", steamAccountId, matchId, locale],
        served,
      );
    },
  });

  // A fresh report can set a new focus — the tracked one must follow. Stated as
  // an invalidation rather than a refetch of a sibling's query: progress is not
  // guaranteed to be on screen, and marking it stale is right whether it is
  // mounted beside this or living on another surface.
  const reportUpdatedAt = report.isSuccess ? report.dataUpdatedAt : null;
  useEffect(() => {
    if (reportUpdatedAt === null) return;
    void queryClient.invalidateQueries({ queryKey: ["progress"] });
  }, [reportUpdatedAt, queryClient]);

  return (
    <>
      {report.isError && <ErrorNote error={report.error} />}
      {report.isLoading && matchId !== null && (
        <Loading>{t.analyzingMatch}</Loading>
      )}
      {/* The late-story drop, surfaced (SPEC-0018): a typed note that did not
          ride the served report is said out loud, with regenerate as the
          escape hatch — not an error, so role=status, not alert. */}
      {report.isSuccess && report.data.storyAttached === false && (
        <Card>
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-body">{t.storyNotAttached}</p>
            <Button
              variant="secondary"
              disabled={regenerateReport.isPending}
              onClick={() => regenerateReport.mutate()}
            >
              {t.storyRegenerate}
            </Button>
          </div>
        </Card>
      )}
      {report.isSuccess && <ReportView report={report.data.report} />}
      {/* Rendered only alongside a report — frames are its companion, and the
          query is a cache/playback read that costs zero vendor calls. */}
      {report.isSuccess && steamAccountId !== null && matchId !== null && (
        <FreezeFramesSection
          steamAccountId={steamAccountId}
          matchId={matchId}
        />
      )}
      {/* SPEC-0046, and BELOW the frames on purpose: a freeze-frame asks the
          player a question, this one only shows numbers. Ordering it above
          would put the dashboard where the coaching goes. Asserted by document
          position in MatchReportView.test.tsx — a comment did not survive this
          code being moved into its own file, and next time it might not. */}
      {report.isSuccess && steamAccountId !== null && matchId !== null && (
        <DamageSection steamAccountId={steamAccountId} matchId={matchId} />
      )}
    </>
  );
}
