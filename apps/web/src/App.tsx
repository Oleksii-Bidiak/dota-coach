import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { ApiError, fetchRecentMatches, requestReport } from "./api";
import { MatchList } from "./components/MatchList";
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

      {report.isError && <ErrorNote error={report.error} />}
      {report.isLoading && selectedMatchId !== null && (
        <p className="text-slate-400">Analyzing the match…</p>
      )}
      {report.isSuccess && <ReportView report={report.data} />}
    </main>
  );
}
