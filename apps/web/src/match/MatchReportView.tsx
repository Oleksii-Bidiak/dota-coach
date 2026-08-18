import { Button, Card } from "@dotacoach/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { requestReport } from "../api";
import { ErrorNote, Loading } from "../components/Notices";
import { ReportView } from "../components/ReportView";
import { useLocale, useUiStrings } from "../i18n";
import { RoomControls } from "../room/RoomControls";
import { useMatchReport } from "./useMatchReport";

export interface MatchReportViewProps {
  steamAccountId: number | null;
  matchId: number | null;
  /** The SPEC-0018 snapshot taken when the match was picked. */
  storyForReport: string | undefined;
}

/**
 * The «Звіт» view of one match: the report, and nothing else.
 *
 * The freeze-frames and the damage table used to hang below it. SPEC-0061 gave
 * each its own view, so this one is a report again — which is what the
 * founder's screen draws. The old rule that ordered them (frames above damage,
 * because a freeze-frame asks a question and a dashboard only shows numbers)
 * is retired rather than broken: they no longer share a screen to be ordered
 * on, and the view row's own order is the founder's.
 */
export function MatchReportView({
  steamAccountId,
  matchId,
  storyForReport,
}: MatchReportViewProps) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const queryClient = useQueryClient();

  // A report is deterministic for a given match, so a query (cached per match,
  // no refetch churn) fits better than a mutation. Locale is part of the key: a
  // stored report is served as-is, but a FRESH match generates in the active
  // language. The key itself lives in the hook, because «Хронологія» reads the
  // same report and two hand-written copies of a key drift.
  const report = useMatchReport(steamAccountId, matchId, storyForReport);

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
      {report.isSuccess && (
        <ReportView
          report={report.data.report}
          steamAccountId={steamAccountId}
        />
      )}
      {/* Below the report on purpose (SPEC-0073): a room is something you
          open AFTER reading your own report — and a report now exists, so the
          create call's 409 case cannot arise from here. */}
      {report.isSuccess && steamAccountId !== null && matchId !== null && (
        <RoomControls steamAccountId={steamAccountId} matchId={matchId} />
      )}
    </>
  );
}
