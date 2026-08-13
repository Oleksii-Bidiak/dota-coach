import type { CoachInsight, Report } from "@dotacoach/core";
import { Card, Chip, type ChipTone, SectionHeading } from "@dotacoach/ui";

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
          <span className="font-mono text-label uppercase tracking-label text-dim">
            {insight.phase}
          </span>
        </div>
        {/* The serif states conclusions. A finding's title IS the conclusion,
            so it sits at the 26px floor — below that the serif loses its
            stroke contrast and starts reading as a caption. */}
        <h3 className="mt-2 font-serif text-verdict-min text-hi">
          {insight.title}
        </h3>
        <p className="mt-1 text-sm text-body">{insight.evidence}</p>
        {insight.metric !== undefined && (
          <p className="mt-1 text-sm text-muted">
            {insight.metric.value} vs {insight.metric.benchmark}{" "}
            {insight.metric.unit} {t.bracketAverage}
          </p>
        )}
        {insight.kind === "coaching" && insight.lesson !== undefined && (
          <div className="mt-2 flex flex-col gap-2 text-sm">
            <div>
              <p className="font-mono text-label font-medium uppercase tracking-label text-dim">
                {t.whyHappened}
              </p>
              <p className="mt-0.5 text-body">{insight.lesson.why}</p>
            </div>
            <div>
              <p className="font-mono text-label font-medium uppercase tracking-label text-dim">
                {t.whatToChange}
              </p>
              <p className="mt-0.5 text-body">{insight.lesson.action}</p>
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
        <h2 className="font-serif text-verdict-min text-hi">
          {/* The rank state is STATED, never silently dropped (SPEC-0054). */}
          {t.matchHeader(
            report.matchId,
            report.role,
            report.bracket ?? t.noRankOnRecord,
          )}
        </h2>
        <p className="mt-2 text-body">{report.narrative}</p>
      </header>
      {report.playerStory !== undefined && (
        // A Card, not a second hand-written copy of one: the tone table is
        // allowed to decide colour exactly once (.claude/rules/frontend.md).
        <aside aria-label={t.storyBlockHeading}>
          <Card padding="md">
            <SectionHeading level="sub">{t.storyBlockHeading}</SectionHeading>
            <p className="mt-1 text-body">{report.playerStory}</p>
          </Card>
        </aside>
      )}
      {report.focusProgress !== undefined && (
        <FocusProgressCard progress={report.focusProgress} />
      )}
      {report.insights.length === 0 ? (
        <p className="text-sm text-muted">{t.emptyInsights}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {report.insights.map((insight) => (
            <InsightCard key={insight.id} insight={insight} />
          ))}
        </ul>
      )}
      {report.focus !== undefined && (
        <aside>
          <Card tone="positive" padding="md">
            <SectionHeading level="sub" className="text-positive">
              {t.nextGameFocus}
            </SectionHeading>
            <p className="mt-1 text-hi">{report.focus.text}</p>
          </Card>
        </aside>
      )}
    </section>
  );
}
