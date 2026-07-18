import type {
  PeriodFinding,
  PeriodReport,
  PeriodWindow,
} from "@dotacoach/core";

import { dateLocale, useLocale, useUiStrings } from "../i18n";

function WindowCard({ window }: { window: PeriodWindow }) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const formatDate = (unixSeconds: number): string =>
    new Date(unixSeconds * 1000).toLocaleDateString(dateLocale(locale), {
      day: "numeric",
      month: "short",
    });
  const tone =
    window.kind === "best"
      ? "border-emerald-900 bg-emerald-950/40 text-emerald-200"
      : "border-rose-900 bg-rose-950/40 text-rose-200";
  return (
    <div className={`flex-1 rounded-lg border p-3 ${tone}`}>
      <p className="text-xs uppercase tracking-wide opacity-70">
        {window.kind === "best" ? t.bestStretch : t.worstStretch}
      </p>
      <p className="mt-1 text-lg font-semibold">
        {Math.round(window.winrate * 100)}%{" "}
        <span className="text-sm font-normal opacity-80">
          ({window.wins}–{window.games - window.wins})
        </span>
      </p>
      <p className="text-xs opacity-70">
        {formatDate(window.startDateTime)} – {formatDate(window.endDateTime)} ·{" "}
        {t.gamesShort(window.games)}
        {window.bracket !== undefined && ` · ${window.bracket} ${t.lobbyAvg}`}
      </p>
    </div>
  );
}

function FindingRow({ finding }: { finding: PeriodFinding }) {
  const t = useUiStrings();
  return (
    <li className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
      <p className="font-medium text-slate-200">{finding.title}</p>
      <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
        <p className="text-emerald-300">
          <span className="text-xs uppercase tracking-wide text-emerald-500">
            {t.bestLabel(finding.best.sample)}
          </span>{" "}
          {finding.best.label}
        </p>
        <p className="text-rose-300">
          <span className="text-xs uppercase tracking-wide text-rose-500">
            {t.worstLabel(finding.worst.sample)}
          </span>{" "}
          {finding.worst.label}
        </p>
      </div>
      <p className="mt-2 text-sm text-slate-400">{finding.insight}</p>
    </li>
  );
}

/** Renders the SPEC-0002 period report: two windows, findings, one focus. */
export function PeriodReportView({ report }: { report: PeriodReport }) {
  const t = useUiStrings();
  return (
    <section aria-label="Period analysis" className="flex flex-col gap-4">
      <header>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          {t.periodHeading(report.historyGames)}
        </h2>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row">
        <WindowCard window={report.best} />
        <WindowCard window={report.worst} />
      </div>

      <ul className="flex flex-col gap-3">
        {report.findings.map((finding) => (
          <FindingRow key={finding.factor} finding={finding} />
        ))}
      </ul>

      <div className="rounded-lg border border-amber-900 bg-amber-950/40 p-4">
        <p className="text-xs uppercase tracking-wide text-amber-500">
          {t.developmentFocus}
        </p>
        <p className="mt-1 text-amber-100">{report.developmentFocus}</p>
      </div>

      {report.dataCoverage !== undefined && (
        <p className="text-xs text-slate-500">
          {t.dataCoverage}: {report.dataCoverage}.
        </p>
      )}
    </section>
  );
}
