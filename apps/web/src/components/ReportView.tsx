import type { CoachInsight, Report } from "@dotacoach/core";
import { Card, Chip, type ChipTone } from "@dotacoach/ui";

import { useUiStrings } from "../i18n";
import { FocusProgressCard } from "./FocusProgressCard";

const SEVERITY_TONES: Record<CoachInsight["severity"], ChipTone> = {
  strength: "positive",
  major: "negative",
  minor: "attention",
};

function InsightCard({ insight }: { insight: CoachInsight }) {
  const t = useUiStrings();
  return (
    <li>
      <Card padding="md">
        <div className="flex items-center gap-2">
          <Chip tone={SEVERITY_TONES[insight.severity]}>
            {t.severityLabels[insight.severity]}
          </Chip>
          <span className="text-xs uppercase tracking-wide text-slate-500">
            {insight.phase}
          </span>
        </div>
        <h3 className="mt-2 font-semibold text-slate-100">{insight.title}</h3>
        <p className="mt-1 text-sm text-slate-300">{insight.evidence}</p>
        {insight.metric !== undefined && (
          <p className="mt-1 text-sm text-slate-400">
            {insight.metric.value} vs {insight.metric.benchmark}{" "}
            {insight.metric.unit} {t.bracketAverage}
          </p>
        )}
        {insight.kind === "coaching" && insight.lesson !== undefined && (
          <div className="mt-2 flex flex-col gap-2 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {t.whyHappened}
              </p>
              <p className="mt-0.5 text-slate-300">{insight.lesson.why}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {t.whatToChange}
              </p>
              <p className="mt-0.5 text-slate-300">{insight.lesson.action}</p>
            </div>
          </div>
        )}
      </Card>
    </li>
  );
}

/** The post-match coach report (spec 0001 output). */
export function ReportView({ report }: { report: Report }) {
  const t = useUiStrings();
  return (
    <section aria-label={t.regionCoachReport} className="flex flex-col gap-4">
      <header>
        <h2 className="text-lg font-semibold text-slate-100">
          {/* The rank state is STATED, never silently dropped (SPEC-0054). */}
          {t.matchHeader(
            report.matchId,
            report.role,
            report.bracket ?? t.noRankOnRecord,
          )}
        </h2>
        <p className="mt-2 text-slate-300">{report.narrative}</p>
      </header>
      {report.playerStory !== undefined && (
        <aside
          aria-label={t.storyBlockHeading}
          className="rounded-lg border border-slate-700 bg-slate-900/60 p-4"
        >
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            {t.storyBlockHeading}
          </h3>
          <p className="mt-1 text-slate-300">{report.playerStory}</p>
        </aside>
      )}
      {report.focusProgress !== undefined && (
        <FocusProgressCard progress={report.focusProgress} />
      )}
      {report.insights.length === 0 ? (
        <p className="text-sm text-slate-400">{t.emptyInsights}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {report.insights.map((insight) => (
            <InsightCard key={insight.id} insight={insight} />
          ))}
        </ul>
      )}
      {report.focus !== undefined && (
        <aside className="rounded-lg border border-emerald-700 bg-emerald-950/40 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-emerald-300">
            {t.nextGameFocus}
          </h3>
          <p className="mt-1 text-slate-100">{report.focus.text}</p>
        </aside>
      )}
    </section>
  );
}
