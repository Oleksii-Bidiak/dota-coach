import {
  MIN_INSIGHTS,
  describeFocusProgress,
  formatMatchClock,
  type CoachInsight,
  type MetricComparison,
  type Report,
  type ReportEpisode,
} from "@dotacoach/core";
import {
  Button,
  Callout,
  Card,
  Chip,
  type ChipTone,
  SectionHeading,
} from "@dotacoach/ui";
import { useState } from "react";

import { EpisodeReconstructionView } from "./EpisodeReconstructionView";
import { useUiStrings, type UiStrings } from "../i18n";

/** The id `coverageNote()` (analyze.ts:809-851) attaches to its `Finding`. */
const COVERAGE_INSIGHT_ID = "macro.data-coverage";

const SEVERITY_TONES: Record<CoachInsight["severity"], ChipTone> = {
  strength: "positive",
  major: "negative",
  minor: "attention",
};

/** The same three severities, as a text-ink class rather than a Chip tone. */
const SEVERITY_INK: Record<CoachInsight["severity"], string> = {
  strength: "text-positive",
  major: "text-negative",
  minor: "text-attention",
};

/**
 * The verdict band's stat cell (SPEC-0083) — a mono label over a value, with
 * an optional comparison line beneath it. Presentational shape only, drawn
 * from `apps/web/src/design/DesignPreview.tsx`'s `StatCell` (the adopted
 * lens) so a future move into `packages/ui` (Plan 07) starts from a shape
 * that already has no domain type or i18n hook baked into it.
 */
interface StatCellSpec {
  label: string;
  value: string;
  secondary?: string;
  ink?: string;
}

function StatCell({ label, value, secondary, ink = "text-hi" }: StatCellSpec) {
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

/**
 * A metric's benchmark, as an honest secondary line: the real number this
 * match's value was judged against, with its own unit — never a guessed
 * "vs bracket"/"vs opponent" framing, because `metric.benchmark` means
 * different things across detectors (the lane opponent for
 * `laning.lane-cs-diff`, the bracket average elsewhere) and nothing on
 * `CoachInsight` says which, so this stays generic rather than risk stating
 * a comparison type the insight never claimed.
 */
function metricSecondary(metric: MetricComparison): string {
  return metric.unit === "%"
    ? `${metric.benchmark}%`
    : `${metric.benchmark} ${metric.unit}`;
}

/**
 * The verdict band's stat strip (SPEC-0083): 2-4 cells, one per measured fact
 * this report actually carries. Every candidate is read from an existing
 * `CoachInsight.metric` by a fixed id — no `packages/core` change, per this
 * plan's own file scope and its Task 1 verify gate, which fails the build if
 * `packages/core` is touched.
 *
 * **The K/D/A cell is deliberately absent.** SPEC-0083's own `## Data &
 * dependencies` asks for a narrow `Report` widening to carry it — but that is
 * a `packages/core` change, and this plan's `files_modified` frontmatter (and
 * Task 1's own automated verify) do not permit one. The spec's own acceptance
 * criterion allows this: "a fact absent from THIS report renders no cell for
 * it — never a fabricated value." Recorded as a deviation in
 * `01.2-06-SUMMARY.md`, not resolved silently in either direction.
 */
function statCellsFor(report: Report, t: UiStrings): StatCellSpec[] {
  const byId = new Map(report.insights.map((insight) => [insight.id, insight]));
  const cells: StatCellSpec[] = [];

  const csDiff = byId.get("laning.lane-cs-diff");
  if (csDiff?.metric !== undefined) {
    cells.push({
      label: t.statCsAtTen,
      value: String(csDiff.metric.value),
      secondary: metricSecondary(csDiff.metric),
      ink: SEVERITY_INK[csDiff.severity],
    });
  }

  const deaths = byId.get("macro.deaths");
  if (deaths?.metric !== undefined) {
    cells.push({
      label: t.statDeaths,
      value: String(deaths.metric.value),
      secondary: metricSecondary(deaths.metric),
      ink: SEVERITY_INK[deaths.severity],
    });
  }

  const killParticipation = byId.get("macro.kill-participation");
  if (killParticipation?.metric !== undefined) {
    cells.push({
      label: t.statKillParticipation,
      value: `${killParticipation.metric.value}%`,
      secondary: metricSecondary(killParticipation.metric),
      ink: SEVERITY_INK[killParticipation.severity],
    });
  }

  return cells;
}

function InsightCard({
  insight,
  compact = false,
}: {
  insight: CoachInsight;
  compact?: boolean;
}) {
  const t = useUiStrings();
  return (
    <li>
      <Card padding={compact ? "sm" : "md"}>
        {/* Expand IN PLACE (SPEC-0083): the lesson/no-mechanism content lives
            inside this same `<details>`, never at the end of the page. No
            `useState` — the native element needs none of it, is keyboard-
            reachable by construction, and that is what lets Plan 07 move it
            into `packages/ui` unchanged. */}
        <details>
          <summary className="flex cursor-pointer list-none flex-col gap-1">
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
                stroke contrast and starts reading as a caption.
                A short report is drawn DENSER, not smaller-serif: the language's
                own rule is that below the floor a verdict switches to the grotesk
                at 600, never to a smaller serif. */}
            <h3
              className={
                compact
                  ? "mt-2 text-lead font-semibold text-hi"
                  : "mt-2 font-serif text-verdict-min text-hi"
              }
            >
              {insight.title}
            </h3>
            <p className="mt-1 text-sm text-body">{insight.evidence}</p>
            {insight.metric !== undefined && (
              <p className="mt-1 text-sm text-muted">
                {insight.metric.value} vs {insight.metric.benchmark}{" "}
                {insight.metric.unit} {t.bracketAverage}
              </p>
            )}
          </summary>
          <div className="mt-2 flex flex-col gap-2 text-sm">
            {insight.kind === "coaching" && insight.lesson !== undefined ? (
              <>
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
              </>
            ) : (
              // «Урок або мовчання», expressed in layout: an observation
              // states outright that there is no mechanism, never blank
              // space and never lesson-shaped text pretending one exists.
              <p className="text-sm text-dim">{t.noMechanismNote}</p>
            )}
          </div>
        </details>
      </Card>
    </li>
  );
}

/**
 * The post-match coach report (spec 0001 output), rebuilt to
 * `docs/specs/0083-report-information-architecture.md` (SPEC-0083, REPORT-04):
 * a verdict band (headline + narrative + stat strip), the notices band, the
 * optional player-story band, the findings band (expand-in-place rows), the
 * episodes band, and the one-line focus — in that order.
 *
 * **Thin and no-rank are STATES of this screen, not screens of their own**
 * (SPEC-0061). Both exist because an honest report currently looks _broken_
 * rather than _short_: 195 of 1410 reports carry exactly two insights, and a
 * report with no bracket silently loses its comparative half. Neither is a
 * failure, and neither should read as one.
 *
 * A report is THIN below `MIN_INSIGHTS` — the analyzer's own threshold,
 * imported rather than restated, so the screen and the engine agree by
 * construction. A report that draws the short composition is exactly a report
 * the engine already judged short. **The two COUNTS are not identical and the
 * difference is documented, not accidental** — see SPEC-0061 §«Acceptance
 * criteria», the `_[implemented as]_` note: the engine counts substantive
 * insights and then pushes the coverage note, so a report with three real
 * findings lands at four here. Two alternatives were rejected in the spec
 * with their reasons: «exactly two insights» would leave a three-insight report
 * drawing the full composition while the engine already thought it
 * insufficient, and the presence of `macro.data-coverage` is unusable as a
 * signal because it is a `minor` the seven-cap trims FIRST — the note can
 * vanish precisely as a report thickens.
 *
 * Neither `measuredFacts` nor `storyEngagement` is drawn here, and the reason
 * is the point: measured numbers with no teaching source attached would buy a
 * report THICKNESS without buying it a mechanism, which
 * `.claude/rules/analysis-quality.md` calls the founding defect wearing a
 * metric as a disguise. A thin report that stopped looking thin without
 * becoming more useful is the worse outcome.
 */
export function ReportView({
  report,
  steamAccountId,
  roomToken,
}: {
  report: Report;
  /** Enables the episode reconstructions (SPEC-0072); absent = cards only. */
  steamAccountId?: number | null;
  /**
   * Present inside a match room (SPEC-0073): reconstructions then fetch
   * through the room's token door, with `steamAccountId` naming the attached
   * report's owner rather than the viewer.
   */
  roomToken?: string;
}) {
  const t = useUiStrings();
  // Computed from the UNFILTERED length, BEFORE the coverage-entry split
  // below: coverageNote() (analyze.ts) is pushed when substantive(insights)
  // < MIN_INSIGHTS, which counts only non-context insights, while isThin
  // here counts every insight including the note. A report can therefore
  // carry the note and still have insights.length === 4 (isThin === false) —
  // so `compact`/gap-px stay driven by the count the engine actually judged
  // on, not by a count that changes depending on whether this component
  // decided to filter the note out first.
  const isThin = report.insights.length < MIN_INSIGHTS;
  const hasNoBracket = report.bracket === undefined;
  // A statement about the report's OWN completeness — not a lesson, not a
  // fact about the match — so it renders in the notice band above the
  // findings (with hasNoBracket/isThin), never inside the insights list.
  // Keyed on the entry's own presence, never on isThin: folding it into the
  // isThin Callout would hide it in exactly the three-substantive-plus-note
  // case above, where isThin already reads false.
  const coverage = report.insights.find((i) => i.id === COVERAGE_INSIGHT_ID);
  const insights = report.insights.filter((i) => i.id !== COVERAGE_INSIGHT_ID);
  // The verdict headline (SPEC-0083): the highest-severity `major` insight's
  // own title, falling back to the FIRST insight's title when none is major
  // — read off the RAW, unfiltered array, matching the spec's own wording
  // ("the highest-severity major insight in report.insights"). Never a
  // synthetic score or grade — this carries forward the founder's post-IMP
  // ruling that the header stays empty of any invented number.
  const verdictInsight =
    report.insights.find((i) => i.severity === "major") ?? report.insights[0];
  const statCells = statCellsFor(report, t);

  return (
    <section aria-label={t.regionCoachReport} className="flex flex-col gap-4">
      <section aria-label={t.regionVerdict} className="flex flex-col gap-4">
        <header className="flex flex-col gap-2">
          <SectionHeading level="sub">{t.regionVerdict}</SectionHeading>
          {/* The rank state is STATED, never silently dropped (SPEC-0054), and
              this line is the ONE place it is guaranteed to appear — the
              coverage note is a `minor` and is not. Kept as its own heading,
              distinct from the insight-derived headline below it. */}
          <h2 className="font-serif text-verdict-min text-hi">
            {t.matchHeader(
              report.matchId,
              report.role,
              report.bracket ?? t.noRankOnRecord,
            )}
          </h2>
          {/* Edge case (SPEC-0083): when `report.insights` is empty there is
              no insight to headline from — the narrative below carries the
              band alone rather than rendering `undefined` text. */}
          {verdictInsight !== undefined && (
            <h1 className="max-w-[24ch] font-serif text-verdict text-hi">
              {verdictInsight.title}
            </h1>
          )}
          <p className="mt-1 text-body">{report.narrative}</p>
        </header>
        {statCells.length > 0 && (
          <div className="dc-hairline-grid grid-cols-2 sm:grid-cols-4">
            {statCells.map((cell) => (
              <StatCell key={cell.label} {...cell} />
            ))}
          </div>
        )}
      </section>
      {/* Said BEFORE the findings in both states, because both are answers to
          the question a reader is already asking by the time they reach them:
          "is this all?" and "where are the comparisons?" */}
      {hasNoBracket && (
        <Callout label={t.noRankNoteLabel}>{t.noRankNote}</Callout>
      )}
      {isThin && (
        <Callout label={t.thinReportLabel}>{t.thinReportNote}</Callout>
      )}
      {coverage !== undefined && (
        <Callout label={coverage.title}>{coverage.evidence}</Callout>
      )}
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
      <section aria-label={t.regionFindings} className="flex flex-col gap-2">
        <SectionHeading level="sub">{t.regionFindings}</SectionHeading>
        {insights.length === 0 ? (
          <p className="text-sm text-muted">{t.emptyInsights}</p>
        ) : (
          <ul className={`flex flex-col ${isThin ? "gap-px" : "gap-3"}`}>
            {insights.map((insight) => (
              <InsightCard
                key={insight.id}
                insight={insight}
                compact={isThin}
              />
            ))}
          </ul>
        )}
      </section>
      {report.episodes !== undefined && report.episodes.length > 0 && (
        <aside aria-label={t.regionEpisodes}>
          <SectionHeading level="sub">{t.episodesHeading}</SectionHeading>
          <ul className="mt-2 flex flex-col gap-2">
            {report.episodes.map((episode) => (
              <EpisodeRow
                key={`${episode.clockSeconds}-${episode.firedRuleIds.join()}`}
                episode={episode}
                matchId={report.matchId}
                steamAccountId={steamAccountId ?? null}
                roomToken={roomToken}
              />
            ))}
          </ul>
        </aside>
      )}
      {/* The focus is ONE line since SPEC-0070 (ADR-0020 §6): follow-through
          on the previous focus plus the next goal — the loop stays visible
          without owning the page. The full focus surface is the progress
          page's job. */}
      {(report.focusProgress !== undefined || report.focus !== undefined) && (
        <p aria-label={t.nextGameFocus} className="text-sm text-body">
          {report.focusProgress !== undefined && (
            <>
              <span className="font-mono text-label uppercase tracking-label text-dim">
                {t.lastFocus}
              </span>{" "}
              {describeFocusProgress(report.focusProgress)}
              {report.focus !== undefined && " · "}
            </>
          )}
          {report.focus !== undefined && (
            <>
              <span className="font-mono text-label uppercase tracking-label text-dim">
                {t.nextGameFocus}
              </span>{" "}
              <span className="text-hi">{report.focus.text}</span>
            </>
          )}
        </p>
      )}
    </section>
  );
}

/**
 * One episode of the block (SPEC-0070): the clock, the digest of measured
 * factors, and the pattern chip when a knowledge-base rule fired. Absent
 * factors render NOTHING — absence survives to the screen.
 *
 * Since SPEC-0072 the card also opens into the 2D reconstruction — collapsed
 * by default (four maps animating unprompted is noise), fetched once per
 * match on the first expand.
 */
function EpisodeRow({
  episode,
  matchId,
  steamAccountId,
  roomToken,
}: {
  episode: ReportEpisode;
  matchId: number;
  steamAccountId: number | null;
  roomToken?: string;
}) {
  const t = useUiStrings();
  const [expanded, setExpanded] = useState(false);
  // The FOURTH consumer of clock formatting — reuse, never a fifth spelling
  // (review finding): core handles the pre-horn sign itself.
  const clock = formatMatchClock(episode.clockSeconds);
  const parts: string[] = [];
  if (episode.enemiesSameRegion !== undefined) {
    parts.push(t.episodeEnemiesNear(episode.enemiesSameRegion));
  }
  if (episode.alliesSameRegion !== undefined) {
    parts.push(t.episodeAlliesNear(episode.alliesSameRegion));
  }
  if (
    episode.unionDisabledSeconds !== undefined &&
    episode.unionDisabledSeconds > 0
  ) {
    parts.push(
      t.episodeControlSeconds(
        Math.round(episode.unionDisabledSeconds * 10) / 10,
      ),
    );
  }
  if (episode.visibleToEnemy !== undefined) {
    parts.push(episode.visibleToEnemy ? t.episodeSeen : t.episodeUnseen);
  }
  if (episode.goldLost !== undefined) {
    parts.push(t.episodeGoldLost(episode.goldLost));
  }
  if (episode.downtimeSeconds !== undefined) {
    parts.push(t.episodeDowntime(Math.round(episode.downtimeSeconds)));
  }
  if (episode.unfarmedGoldEstimate !== undefined) {
    parts.push(t.episodeUnfarmed(episode.unfarmedGoldEstimate));
  }
  return (
    <li>
      <Card padding="sm">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm text-hi">{clock}</span>
          {episode.firedRuleIds.length > 0 && (
            <Chip tone="attention">{t.episodePattern}</Chip>
          )}
        </div>
        {parts.length > 0 && (
          <p className="mt-1 text-sm text-body">{parts.join(" · ")}</p>
        )}
        {steamAccountId !== null && (
          <div className="mt-2">
            <Button
              variant="secondary"
              aria-expanded={expanded}
              onClick={() => setExpanded((current) => !current)}
            >
              {expanded ? t.reconstructionHide : t.reconstructionShow}
            </Button>
            {expanded && (
              <EpisodeReconstructionView
                steamAccountId={steamAccountId}
                matchId={matchId}
                clockSeconds={episode.clockSeconds}
                roomToken={roomToken}
              />
            )}
          </div>
        )}
      </Card>
    </li>
  );
}
