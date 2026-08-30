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
  FindingsBand,
  InsightCard,
  type ReportLayout,
  SectionHeading,
  type StatCellProps,
  VerdictBand,
} from "@dotacoach/ui";
import { useState } from "react";

import { EpisodeReconstructionView } from "./EpisodeReconstructionView";
import { useUiStrings, type UiStrings } from "../i18n";
import { useReportLayout } from "../useReportLayout";

/** The id `coverageNote()` (analyze.ts:809-851) attaches to its `Finding`. */
const COVERAGE_INSIGHT_ID = "macro.data-coverage";

const SEVERITY_TONES: Record<CoachInsight["severity"], ChipTone> = {
  strength: "positive",
  major: "negative",
  minor: "attention",
};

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
 * The verdict band's stat strip (SPEC-0083): up to 2 cells today (CS@10,
 * deaths), one per measured fact this report actually carries, in
 * `@dotacoach/ui`'s own `StatCellProps` shape (the tone comes from the SAME
 * `SEVERITY_TONES` table `FindingRow` uses below — one severity→tone
 * mapping, not two). Every candidate is read from an existing
 * `CoachInsight.metric` by a fixed id — no `packages/core` change, per this
 * plan's own file scope.
 *
 * **The K/D/A cell is deliberately absent.** SPEC-0083's own `## Data &
 * dependencies` asks for a narrow `Report` widening to carry it — but that is
 * a `packages/core` change, and this plan's `files_modified` frontmatter (and
 * Task 1's own automated verify) do not permit one. The spec's own acceptance
 * criterion allows this: "a fact absent from THIS report renders no cell for
 * it — never a fabricated value." Recorded as a deviation in
 * `01.2-06-SUMMARY.md`, not resolved silently in either direction.
 *
 * **The kill-participation cell is ALSO deliberately absent — for a
 * different reason than K/D/A, and permanently rather than pending a future
 * plan** (CR-02, 01.2 code review, corrected). `macro.kill-participation`'s
 * detector never attaches a `.metric`, and it never honestly can:
 * `HeroBenchmark` (`packages/core/src/analysis/benchmark.ts`) carries no
 * per-bracket kill/assist data at all, so there is no real benchmark to
 * compare against — only the detector's own flat calibrated cutoff (50%,
 * already stated to the player via `killParticipationFocus`). An earlier
 * attempt at this fix attached that cutoff as `metric.benchmark` to make
 * this exact cell render; it broke `reportUncalibrated.test.ts`'s
 * proxy-prohibition check (SPEC-0054: no insight may carry `.metric` when
 * the player's bracket is unresolved) — the real signal that a flat
 * threshold standing in for `metric.benchmark` (documented as "the
 * bracket+role benchmark") is exactly the fabricated comparison
 * `.claude/rules/analysis-quality.md` bars. The stat strip reaches at most 2
 * cells until `packages/core` gains a real kill-participation benchmark
 * source (SPEC-0083's own acceptance criteria and 01.2-06-SUMMARY.md are
 * corrected to say so).
 */
function statCellsFor(report: Report, t: UiStrings): StatCellProps[] {
  const byId = new Map(report.insights.map((insight) => [insight.id, insight]));
  const cells: StatCellProps[] = [];

  const csDiff = byId.get("laning.lane-cs-diff");
  if (csDiff?.metric !== undefined) {
    cells.push({
      label: t.statCsAtTen,
      value: String(csDiff.metric.value),
      secondary: metricSecondary(csDiff.metric),
      tone: SEVERITY_TONES[csDiff.severity],
    });
  }

  const deaths = byId.get("macro.deaths");
  if (deaths?.metric !== undefined) {
    cells.push({
      label: t.statDeaths,
      value: String(deaths.metric.value),
      secondary: metricSecondary(deaths.metric),
      tone: SEVERITY_TONES[deaths.severity],
    });
  }

  return cells;
}

/**
 * Wraps `@dotacoach/ui`'s `InsightCard` in the `<li>` its own list semantics
 * need (`packages/ui/CLAUDE.md`: no HTML tag names in the API — the caller
 * supplies the element, matching the `FindingRow` precedent named there),
 * and performs the boundary mapping the moved primitive cannot do itself:
 * `CoachInsight` (a `packages/core` domain type) → presentational props, and
 * `useUiStrings()` (a web-only hook) → an already-resolved `labels` prop.
 */
function FindingRow({
  insight,
  compact = false,
}: {
  insight: CoachInsight;
  compact?: boolean;
}) {
  const t = useUiStrings();
  const metricLine =
    insight.metric !== undefined
      ? `${insight.metric.value} vs ${insight.metric.benchmark} ${insight.metric.unit} ${t.bracketAverage}`
      : undefined;
  return (
    <li>
      <InsightCard
        title={insight.title}
        evidence={insight.evidence}
        tone={SEVERITY_TONES[insight.severity]}
        phase={insight.phase}
        metricLine={metricLine}
        compact={compact}
        lesson={
          insight.kind === "coaching" && insight.lesson !== undefined
            ? insight.lesson
            : undefined
        }
        labels={{
          severity: t.severityLabels[insight.severity],
          why: t.whyHappened,
          action: t.whatToChange,
          noMechanism: t.noMechanismNote,
        }}
      />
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
  // The ONE call to `useReportLayout()` in this component (SPEC-0083 §
  // Mobile contract) — the value is passed down to every band that needs
  // it, never re-measured by a band itself. A band reading this hook on its
  // own would make the report's layout un-overridable, which both the
  // `#/design` lens and every test in this file depend on being able to do.
  const layout = useReportLayout();
  // Findings density (SPEC-0083 § Mobile contract, Band 4): denser card
  // padding on `phone`, expressed through the EXISTING `compact` axis
  // (`InsightCard`/`FindingsBand` already carry it for the thin-report
  // state) rather than a second one — a thin report on a phone stays just
  // as compact as a thin report anywhere else, it does not un-compact.
  const findingsCompact = isThin || layout === "phone";
  const hasNoBracket = report.bracket === undefined;
  // A statement about the report's OWN completeness — not a lesson, not a
  // fact about the match — so it renders in the notice band above the
  // findings (with hasNoBracket/isThin), never inside the insights list.
  // Keyed on the entry's own presence, never on isThin: folding it into the
  // isThin Callout would hide it in exactly the three-substantive-plus-note
  // case above, where isThin already reads false.
  const coverage = report.insights.find((i) => i.id === COVERAGE_INSIGHT_ID);
  const insights = report.insights.filter((i) => i.id !== COVERAGE_INSIGHT_ID);
  // The verdict headline (SPEC-0083, amended by WR-02 / 01.2 code review):
  // the highest-severity `major` insight's own title, falling back to the
  // FIRST insight's title when none is major — read off the COVERAGE-FILTERED
  // `insights` array (the same one the findings band uses), never the raw
  // `report.insights`. Reading the raw array let the all-quiet case (0
  // substantive insights, `report.insights = [coverageNote]`) pick the
  // coverage note as BOTH the verdict headline above and the `Callout` a few
  // lines below it — the same "report completeness" sentence said twice.
  // Never a synthetic score or grade — this carries forward the founder's
  // post-IMP ruling that the header stays empty of any invented number.
  const verdictInsight =
    insights.find((i) => i.severity === "major") ?? insights[0];
  const statCells = statCellsFor(report, t);

  return (
    <section aria-label={t.regionCoachReport} className="flex flex-col gap-4">
      {/* The rank state is STATED, never silently dropped (SPEC-0054) —
          `matchHeaderText` is the ONE place it is guaranteed to appear, since
          the coverage note below is a `minor` and is not. Edge case
          (SPEC-0083, amended by WR-02): when `insights` (the coverage-filtered
          array) is empty — including the all-quiet case where
          `report.insights` holds only the coverage note — there is no
          substantive insight to headline from, so `headlineText` is left
          `undefined` rather than rendering `undefined` text or the coverage
          note's own title — `VerdictBand` already handles that. */}
      <VerdictBand
        layout={layout}
        label={t.regionVerdict}
        matchHeaderText={t.matchHeader(
          report.matchId,
          report.role,
          report.bracket ?? t.noRankOnRecord,
        )}
        headlineText={verdictInsight?.title}
        narrative={report.narrative}
        cells={statCells}
      />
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
      <FindingsBand
        label={t.regionFindings}
        isEmpty={insights.length === 0}
        emptyText={t.emptyInsights}
        compact={findingsCompact}
      >
        {insights.map((insight) => (
          <FindingRow
            key={insight.id}
            insight={insight}
            compact={findingsCompact}
          />
        ))}
      </FindingsBand>
      {report.episodes !== undefined && report.episodes.length > 0 && (
        <aside aria-label={t.regionEpisodes}>
          <SectionHeading level="sub">{t.episodesHeading}</SectionHeading>
          {/* The episode CARD LIST itself never collapses on `phone`
              (SPEC-0083 § Mobile contract, Band 5) — episode rules are the
              only teaching source that has moved the product's floor
              (`.claude/rules/analysis-quality.md`), so hiding them behind a
              tap would bury the best content on the device the report is
              actually read on. Only the per-episode DIGEST below changes
              shape by layout. */}
          <ul className="mt-2 flex flex-col gap-2">
            {report.episodes.map((episode) => (
              <EpisodeRow
                key={`${episode.clockSeconds}-${episode.firedRuleIds.join()}`}
                episode={episode}
                matchId={report.matchId}
                steamAccountId={steamAccountId ?? null}
                roomToken={roomToken}
                layout={layout}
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
 *
 * `layout` (SPEC-0083 § Mobile contract, Band 5) changes only the DIGEST's
 * shape: on `phone` each measured factor renders as its own readable list
 * item (a five-factor episode used to read as four wrapped lines of one
 * middle-dot-joined run-on); on `wide` it stays the single joined line it
 * has been since SPEC-0070. The card list itself does not collapse on
 * either layout.
 */
function EpisodeRow({
  episode,
  matchId,
  steamAccountId,
  roomToken,
  layout,
}: {
  episode: ReportEpisode;
  matchId: number;
  steamAccountId: number | null;
  roomToken?: string;
  layout: ReportLayout;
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
        {parts.length > 0 &&
          (layout === "phone" ? (
            <ul className="mt-1 flex flex-col gap-0.5 text-sm text-body">
              {/* `parts` is a plain string array rebuilt fresh from the same
                  episode on every render, with no identity of its own beyond
                  its own text — the index is a stable, honest key here. */}
              {parts.map((part, index) => (
                <li key={index}>{part}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-body">{parts.join(" · ")}</p>
          ))}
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
