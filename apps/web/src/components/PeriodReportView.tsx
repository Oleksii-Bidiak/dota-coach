import type {
  PeriodFinding,
  PeriodReport,
  PeriodWindow,
} from "@dotacoach/core";
import { formatDateRange } from "@dotacoach/core";
import { Card, SectionHeading } from "@dotacoach/ui";

import { useLocale, useUiStrings } from "../i18n";

function WindowCard({ window }: { window: PeriodWindow }) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const isBest = window.kind === "best";
  return (
    <Card
      tone={isBest ? "positive" : "negative"}
      className={`flex-1 ${isBest ? "text-positive" : "text-negative"}`}
    >
      <p className="font-mono text-label uppercase tracking-label opacity-70">
        {window.kind === "best" ? t.bestStretch : t.worstStretch}
      </p>
      <p className="mt-1 font-mono text-num">
        {Math.round(window.winrate * 100)}%{" "}
        <span className="text-sm font-normal opacity-80">
          ({window.wins}–{window.games - window.wins})
        </span>
      </p>
      <p className="text-xs opacity-70">
        {formatDateRange(
          window.startDateTime,
          window.endDateTime,
          locale,
          Date.now(),
        )}{" "}
        · {t.gamesShort(window.games)}
        {window.bracket !== undefined && ` · ${window.bracket} ${t.lobbyAvg}`}
      </p>
    </Card>
  );
}

function FindingRow({ finding }: { finding: PeriodFinding }) {
  const t = useUiStrings();
  return (
    // The <li> stays a bare list semantic and Card owns the surface: giving
    // Card an `as` prop would bake HTML tag names into a package that has to
    // port to React Native later (frontend rule).
    <li>
      <Card>
        <p className="font-medium text-hi">{finding.title}</p>
        <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          <p className="text-positive">
            <span className="font-mono text-label uppercase tracking-label text-positive">
              {t.bestLabel(finding.best.sample)}
            </span>{" "}
            {finding.best.label}
          </p>
          <p className="text-negative">
            <span className="font-mono text-label uppercase tracking-label text-negative">
              {t.worstLabel(finding.worst.sample)}
            </span>{" "}
            {finding.worst.label}
          </p>
        </div>
        <p className="mt-2 text-sm text-muted">{finding.insight}</p>
      </Card>
    </li>
  );
}

/** Renders the SPEC-0002 period report: two windows, findings, one focus. */
export function PeriodReportView({ report }: { report: PeriodReport }) {
  const t = useUiStrings();
  return (
    <section aria-label={t.regionPeriodReport} className="flex flex-col gap-4">
      <header>
        <SectionHeading>{t.periodHeading(report.historyGames)}</SectionHeading>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row">
        <WindowCard window={report.best} />
        <WindowCard window={report.worst} />
      </div>

      {report.findings.length === 0 ? (
        <p className="text-sm text-muted">{t.emptyFindings}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {report.findings.map((finding) => (
            <FindingRow key={finding.factor} finding={finding} />
          ))}
        </ul>
      )}

      <Card tone="attention" padding="md">
        <p className="font-mono text-label uppercase tracking-label text-attention">
          {t.developmentFocus}
        </p>
        <p className="mt-1 text-attention">{report.developmentFocus}</p>
      </Card>

      <p className="text-xs text-dim">
        {t.noiseGateLine(
          Math.round(report.noiseGate.realGap * 100),
          Math.round(report.noiseGate.shuffledP95 * 100),
          report.noiseGate.shuffles,
        )}
      </p>

      {report.dataCoverage !== undefined && (
        <p className="text-xs text-dim">
          {t.dataCoverage}: {report.dataCoverage}.
        </p>
      )}
    </section>
  );
}
