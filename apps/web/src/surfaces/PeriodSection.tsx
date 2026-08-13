import { Button } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { requestPeriodReport } from "../api";
import { ErrorNote, Loading } from "../components/Notices";
import { PeriodReportView } from "../components/PeriodReportView";
import { useLocale, useUiStrings } from "../i18n";

/** Best vs worst stretch across a window of games (SPEC-0002). */
export function PeriodSection({
  steamAccountId,
}: {
  steamAccountId: number | null;
}) {
  const t = useUiStrings();
  const { locale } = useLocale();
  // null = not requested; refresh increments run and forces a re-ingest.
  const [periodRun, setPeriodRun] = useState<{
    run: number;
    refresh: boolean;
  } | null>(null);

  const period = useQuery({
    queryKey: ["period", steamAccountId, periodRun?.run, locale],
    queryFn: () =>
      requestPeriodReport(steamAccountId!, {
        refresh: periodRun!.refresh,
        locale,
      }),
    enabled: steamAccountId !== null && periodRun !== null,
    retry: false,
  });

  if (steamAccountId === null) return null;

  return (
    <section
      aria-label={t.regionPeriodControls}
      className="flex flex-col gap-3 border-t border-hairline pt-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() =>
            setPeriodRun((prev) => ({
              run: (prev?.run ?? 0) + 1,
              refresh: false,
            }))
          }
          disabled={period.isLoading}
        >
          {t.analyzeStretch}
        </Button>
        {period.isSuccess && (
          <Button
            variant="quiet"
            onClick={() =>
              setPeriodRun((prev) => ({
                run: (prev?.run ?? 0) + 1,
                refresh: true,
              }))
            }
          >
            {t.refreshHistory}
          </Button>
        )}
      </div>
      {period.isError && <ErrorNote error={period.error} />}
      {period.isLoading && <Loading>{t.periodLoading}</Loading>}
      {period.isSuccess && <PeriodReportView report={period.data} />}
    </section>
  );
}
