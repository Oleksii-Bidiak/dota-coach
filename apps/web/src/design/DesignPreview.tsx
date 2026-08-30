import type { CoachInsight } from "@dotacoach/core";
import { Card, SectionHeading } from "@dotacoach/ui";
import { useState } from "react";

import { ReportView } from "../components/ReportView";
import { DesignShell } from "./DesignShell";
import "./preview.css";
import { FROZEN_REPORT, FROZEN_TIMELINE, type TimelineMoment } from "./fixture";

const SEVERITY_INK: Record<CoachInsight["severity"], string> = {
  strength: "text-positive",
  major: "text-negative",
  minor: "text-attention",
};

const TONE_INK: Record<TimelineMoment["tone"], string> = {
  negative: "text-negative",
  attention: "text-attention",
  neutral: "text-neutral",
};

const TONE_MARK: Record<TimelineMoment["tone"], string> = {
  negative: "bg-negative",
  attention: "bg-attention",
  neutral: "bg-neutral",
};

/** A mono label over a value — the design's StatCell, drawn from real numbers. */
function StatCell({
  label,
  value,
  secondary,
  ink = "text-hi",
}: {
  label: string;
  value: string;
  secondary?: string;
  ink?: string;
}) {
  return (
    <div className="flex flex-col gap-1 bg-panel px-4 py-3">
      <span className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
        {label}
      </span>
      <span className={`font-mono text-num tabular-nums ${ink}`}>{value}</span>
      {secondary !== undefined && (
        <span className="font-mono text-label-sm text-dim">{secondary}</span>
      )}
    </div>
  );
}

/** The report lens: one verdict, a stat strip, findings that open in place. */
function ReportLens() {
  const report = FROZEN_REPORT;
  const verdict = report.insights.find((i) => i.severity === "major");
  return (
    <>
      <section className="border border-hairline bg-panel glow-positive">
        <div className="flex flex-col gap-4 border-b border-hairline p-8">
          <SectionHeading>Вердикт</SectionHeading>
          <h1 className="max-w-[24ch] font-serif text-verdict text-hi">
            {verdict?.title ?? report.insights[0]?.title}
          </h1>
          <p className="max-w-[62ch] text-muted">{report.narrative}</p>
        </div>
        <div className="dc-hairline-grid grid-cols-2 sm:grid-cols-4">
          <StatCell label="K / D / A" value="4/14/19" />
          <StatCell
            label="CS @10"
            value="23"
            secondary="55 у опонента"
            ink="text-negative"
          />
          <StatCell
            label="Смерті до 35:00"
            value="9"
            secondary="~6 у брекеті"
            ink="text-negative"
          />
          <StatCell
            label="Участь у вбивствах"
            value="46%"
            secondary="23 з 50"
            ink="text-attention"
          />
        </div>
      </section>

      <section className="border border-hairline border-t-0 bg-panel">
        <div className="flex flex-wrap items-baseline justify-between gap-4 px-8 pt-6 pb-3">
          <SectionHeading>Розбір · за важливістю</SectionHeading>
          <span className="text-copy-xs text-dim">
            натисни рядок, щоб побачити «чому» й дію
          </span>
        </div>
        {report.insights.map((insight) => (
          <details key={insight.id} className="group">
            <summary className="flex cursor-pointer items-start gap-4 border-t border-hairline px-8 py-4 transition-colors hover:bg-raised">
              <span
                className={`w-[70px] flex-none pt-1.5 font-mono text-label-sm tracking-label-sm uppercase ${SEVERITY_INK[insight.severity]}`}
              >
                {insight.severity}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-serif text-verdict-min text-hi">
                  {insight.title}
                </span>
                <span className="text-copy-xs text-muted">
                  {insight.evidence}
                </span>
              </span>
            </summary>
            <div className="flex flex-col gap-3 bg-panel px-8 pb-6 pl-[120px]">
              {insight.lesson === undefined ? (
                <p className="text-copy-xs text-dim">
                  Спостереження — механізму немає, тож припису теж немає.
                </p>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5 border-l border-positive-line pl-4">
                    <SectionHeading level="sub">Чому це важливо</SectionHeading>
                    <span className="text-copy-xs text-body">
                      {insight.lesson.why}
                    </span>
                  </div>
                  <Card tone="positive" padding="md">
                    <SectionHeading level="sub" className="text-positive">
                      Дія
                    </SectionHeading>
                    <p className="mt-1 text-copy-sm text-hi">
                      {insight.lesson.action}
                    </p>
                  </Card>
                </>
              )}
            </div>
          </details>
        ))}
      </section>

      {report.focus !== undefined && (
        <section className="flex flex-wrap items-center gap-7 border border-hairline border-t-0 bg-panel px-8 py-6">
          <div className="flex min-w-[260px] flex-1 flex-col gap-2">
            <span className="font-mono text-label-sm tracking-label text-accent uppercase">
              Фокус наступної гри
            </span>
            <span className="font-serif text-verdict text-hi">
              {report.focus.text}
            </span>
            <span className="font-mono text-label text-dim">
              metricId={report.focus.metricId} · {report.focus.comparator}
              {report.focus.target} · insightId={report.focus.insightId}
            </span>
          </div>
        </section>
      )}
    </>
  );
}

/**
 * The REAL `ReportView` component — not a transcription — rendered on
 * `FROZEN_REPORT` with no `steamAccountId`, so no reconstruction fetch is
 * ever attempted and no provider is needed here.
 *
 * This exists for one reason: the founder's own live walkthrough of the
 * rebuilt report (SPEC-0083, REPORT-04/REPORT-05) has been blocked by an
 * unreachable local Postgres in every session of this phase —
 * `01.2-VERIFICATION.md` still lists it under `human_verification` — while
 * this preview runs on frozen data with ZERO fetch. So narrowing the
 * browser on `#/design` and selecting this lens exercises the real
 * `ReportLayout` mechanism (SPEC-0083 § Mobile contract) at any width, with
 * no database running at all. Distinct from `ReportLens` above, which stays
 * the hand-drawn design transcription it has always been — this lens is the
 * shipped component itself.
 */
function LiveReportLens() {
  return <ReportView report={FROZEN_REPORT} />;
}

/**
 * The timeline lens — direction 1c. The findings do not change; only where they
 * sit. Every moment here comes from an insight's own `timestamps`, which is what
 * keeps it a lens rather than a second set of facts.
 */
function TimelineLens() {
  return (
    <section className="border border-hairline bg-panel">
      <div className="flex flex-col gap-2.5 border-b border-hairline px-8 py-6">
        <SectionHeading>Хронологія</SectionHeading>
        <h1 className="max-w-[24ch] font-serif text-verdict text-hi">
          Гра розпалась двічі: на лінії й між 11:00 і 15:00
        </h1>
        <p className="max-w-[62ch] text-copy-sm text-muted">
          Ті самі сім інсайтів, розкладені в часі. Порожні проміжки — теж
          інформація: між 15:00 і 35:00 продукту нема чого сказати.
        </p>
      </div>
      <ol className="flex flex-col px-8 py-6">
        {FROZEN_TIMELINE.map((moment) => (
          <li key={moment.seconds} className="flex gap-4">
            <span className="w-[52px] flex-none pt-0.5 font-mono text-label tabular-nums text-muted">
              {moment.clock}
            </span>
            <span
              aria-hidden="true"
              className="relative w-px flex-none bg-hairline"
            >
              <span
                className={`absolute top-1.5 -left-[3px] h-[7px] w-[7px] ${TONE_MARK[moment.tone]}`}
              />
            </span>
            <span className="flex flex-1 flex-col gap-1 pb-7">
              <span className={`text-copy-sm ${TONE_INK[moment.tone]}`}>
                {moment.title}
              </span>
              <span className="text-copy-xs text-dim">{moment.detail}</span>
              <span className="font-mono text-label-sm text-dim">
                {moment.insightId}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * A placeholder lens, kept deliberately empty. `Overview` is a real data layer
 * (per-source damage, and later the effects/modifier stream) that has no home
 * yet — the open question is whether it becomes a lens here or a detail panel
 * hanging off a timeline moment. Drawing a fake one would answer that question
 * by accident.
 */
function PendingLens({ name, note }: { name: string; note: string }) {
  return (
    <Card tone="attention" padding="md">
      <SectionHeading level="sub" className="text-attention">
        {name} · ще не спроєктовано
      </SectionHeading>
      <p className="mt-1 text-copy-sm text-body">{note}</p>
    </Card>
  );
}

const LENSES = [
  { id: "report", label: "Звіт" },
  { id: "report-live", label: "Живий звіт" },
  { id: "timeline", label: "Хронологія" },
  { id: "overview", label: "Подробиці" },
  { id: "frames", label: "Стоп-кадри" },
];

/**
 * Dev-only preview of the Claude Design mockups, rendered in the real app on
 * real tokens with a frozen real report. Never reachable from the app's own
 * navigation and never present in a production build.
 */
export function DesignPreview() {
  const [lens, setLens] = useState("report");
  return (
    <DesignShell
      screenName="ЗВІТ МАТЧУ"
      context="MATCH 8865035960 · 52:16 · POS2 · ARCHON"
      chips={[
        { label: "Поразка", tone: "negative" },
        { label: "7 інсайтів", tone: "neutral" },
        { label: "dev preview", tone: "attention" },
      ]}
      lenses={LENSES}
      currentLensId={lens}
      onLensChange={setLens}
    >
      {lens === "report" && <ReportLens />}
      {lens === "report-live" && <LiveReportLens />}
      {lens === "timeline" && <TimelineLens />}
      {lens === "overview" && (
        <PendingLens
          name="Подробиці про шкоду"
          note="Пласт із SPEC-0045/0046: рука, кожен скіл окремо, кожен юніт окремо, і скільки з цього дісталося кожному супернику — плюс майбутні «Ефекти» (потік модифікаторів). Відкрите питання: окремий ракурс чи панель деталей, що відкривається з моменту на хронології."
        />
      )}
      {lens === "frames" && (
        <PendingLens
          name="Стоп-кадри"
          note="Мапа тут не намальована: стоп-кадри померли з SPEC-0072, а їхній наступник — ReconstructionMap — живе всередині карток епізодів звіту, прив'язаний до тих самих моментів, що стоять на хронології."
        />
      )}
    </DesignShell>
  );
}
