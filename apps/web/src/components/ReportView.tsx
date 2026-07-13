import type { CoachInsight, Report } from "@dotacoach/core";

import { FocusProgressCard } from "./FocusProgressCard";

const SEVERITY_STYLES: Record<CoachInsight["severity"], string> = {
  strength: "bg-emerald-900 text-emerald-300",
  major: "bg-rose-950 text-rose-300",
  minor: "bg-amber-950 text-amber-300",
};

const SEVERITY_LABELS: Record<CoachInsight["severity"], string> = {
  strength: "went well",
  major: "biggest fix",
  minor: "worth a look",
};

function InsightCard({ insight }: { insight: CoachInsight }) {
  return (
    <li className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <div className="flex items-center gap-2">
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold ${SEVERITY_STYLES[insight.severity]}`}
        >
          {SEVERITY_LABELS[insight.severity]}
        </span>
        <span className="text-xs uppercase tracking-wide text-slate-500">
          {insight.phase}
        </span>
      </div>
      <h3 className="mt-2 font-semibold text-slate-100">{insight.title}</h3>
      <p className="mt-1 text-sm text-slate-300">{insight.evidence}</p>
      {insight.metric !== undefined && (
        <p className="mt-1 text-sm text-slate-400">
          {insight.metric.value} vs {insight.metric.benchmark}{" "}
          {insight.metric.unit} (your bracket’s average)
        </p>
      )}
      {insight.kind === "coaching" && insight.lesson !== undefined && (
        <div className="mt-2 flex flex-col gap-2 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Чому це сталось
            </p>
            <p className="mt-0.5 text-slate-300">{insight.lesson.why}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Що змінити
            </p>
            <p className="mt-0.5 text-slate-300">{insight.lesson.action}</p>
          </div>
        </div>
      )}
    </li>
  );
}

/** The post-match coach report (spec 0001 output). */
export function ReportView({ report }: { report: Report }) {
  return (
    <section aria-label="Coach report" className="flex flex-col gap-4">
      <header>
        <h2 className="text-lg font-semibold text-slate-100">
          Match {report.matchId} · {report.role} · {report.bracket}
        </h2>
        <p className="mt-2 text-slate-300">{report.narrative}</p>
      </header>
      {report.focusProgress !== undefined && (
        <FocusProgressCard progress={report.focusProgress} />
      )}
      <ul className="flex flex-col gap-3">
        {report.insights.map((insight) => (
          <InsightCard key={insight.id} insight={insight} />
        ))}
      </ul>
      {report.focus !== undefined && (
        <aside className="rounded-lg border border-emerald-700 bg-emerald-950/40 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-emerald-300">
            Next game focus
          </h3>
          <p className="mt-1 text-slate-100">{report.focus.text}</p>
        </aside>
      )}
    </section>
  );
}
