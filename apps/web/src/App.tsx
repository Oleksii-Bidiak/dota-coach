import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  ApiError,
  fetchProgress,
  fetchRecentMatches,
  requestPeriodReport,
  requestReport,
} from "./api";
import { MatchList } from "./components/MatchList";
import { PeriodReportView } from "./components/PeriodReportView";
import { ProgressView } from "./components/ProgressView";
import { ReportView } from "./components/ReportView";
import { SteamIdForm } from "./components/SteamIdForm";

function ErrorNote({ error }: { error: unknown }) {
  const message =
    error instanceof ApiError
      ? error.message
      : "Something went wrong — is the API running?";
  return (
    <p
      role="alert"
      className="rounded-lg border border-rose-900 bg-rose-950/40 p-3 text-sm text-rose-200"
    >
      {message}
    </p>
  );
}

export function App() {
  const [steamAccountId, setSteamAccountId] = useState<number | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);
  // null = not requested; refresh increments run and forces a re-ingest.
  const [periodRun, setPeriodRun] = useState<{
    run: number;
    refresh: boolean;
  } | null>(null);

  const matches = useQuery({
    queryKey: ["matches", steamAccountId],
    queryFn: () => fetchRecentMatches(steamAccountId!),
    enabled: steamAccountId !== null,
  });

  // A report is deterministic for a given match, so useQuery (cached per
  // match, no refetch churn) fits better than a mutation. 4xx answers are
  // final — retrying them would only spend vendor quota.
  const report = useQuery({
    queryKey: ["report", steamAccountId, selectedMatchId],
    queryFn: () => requestReport(steamAccountId!, selectedMatchId!),
    enabled: steamAccountId !== null && selectedMatchId !== null,
    retry: false,
  });

  const progress = useQuery({
    queryKey: ["progress", steamAccountId],
    queryFn: () => fetchProgress(steamAccountId!),
    enabled: steamAccountId !== null,
    retry: false,
  });

  // A fresh report can set a new focus — the tracked one must follow.
  const reportUpdatedAt = report.isSuccess ? report.dataUpdatedAt : null;
  const refetchProgress = progress.refetch;
  useEffect(() => {
    if (reportUpdatedAt !== null) void refetchProgress();
  }, [reportUpdatedAt, refetchProgress]);

  const period = useQuery({
    queryKey: ["period", steamAccountId, periodRun?.run],
    queryFn: () =>
      requestPeriodReport(steamAccountId!, { refresh: periodRun!.refresh }),
    enabled: steamAccountId !== null && periodRun !== null,
    retry: false,
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-4 py-10 text-slate-100">
      <header>
        <h1 className="text-2xl font-semibold">DotaCoach</h1>
        <p className="mt-1 text-slate-400">
          Honest, post-match coaching for Dota 2.
        </p>
      </header>

      <SteamIdForm
        onSubmit={(id) => {
          setSteamAccountId(id);
          setSelectedMatchId(null);
          setPeriodRun(null);
        }}
      />

      {matches.isError && <ErrorNote error={matches.error} />}
      {matches.isLoading && <p className="text-slate-400">Loading matches…</p>}
      {matches.isSuccess && (
        <section aria-label="Match picker" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Pick a ranked match
          </h2>
          <MatchList
            matches={matches.data}
            selectedMatchId={selectedMatchId}
            onSelect={setSelectedMatchId}
          />
        </section>
      )}

      {steamAccountId !== null && (
        <section
          aria-label="Progress"
          className="flex flex-col gap-3 border-t border-slate-800 pt-6"
        >
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Прогрес
          </h2>
          {progress.isError && <ErrorNote error={progress.error} />}
          {progress.isLoading && (
            <p className="text-slate-400">Дивлюсь на твої останні ігри…</p>
          )}
          {progress.isSuccess && <ProgressView progress={progress.data} />}
        </section>
      )}

      {report.isError && <ErrorNote error={report.error} />}
      {report.isLoading && selectedMatchId !== null && (
        <p className="text-slate-400">Analyzing the match…</p>
      )}
      {report.isSuccess && <ReportView report={report.data} />}

      {steamAccountId !== null && (
        <section
          aria-label="Period analysis controls"
          className="flex flex-col gap-3 border-t border-slate-800 pt-6"
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setPeriodRun((prev) => ({
                  run: (prev?.run ?? 0) + 1,
                  refresh: false,
                }))
              }
              disabled={period.isLoading}
              className="rounded-lg bg-slate-700 px-4 py-2 font-medium text-white transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Analyze best vs worst stretch
            </button>
            {period.isSuccess && (
              <button
                type="button"
                onClick={() =>
                  setPeriodRun((prev) => ({
                    run: (prev?.run ?? 0) + 1,
                    refresh: true,
                  }))
                }
                className="text-sm text-slate-400 underline-offset-2 hover:underline"
              >
                Refresh history & re-analyze
              </button>
            )}
          </div>
          {period.isError && <ErrorNote error={period.error} />}
          {period.isLoading && (
            <p className="text-slate-400">
              Analyzing your ranked history… (first run ingests it and can take
              a moment)
            </p>
          )}
          {period.isSuccess && <PeriodReportView report={period.data} />}
        </section>
      )}
    </main>
  );
}
