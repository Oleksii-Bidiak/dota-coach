import {
  MIN_INSIGHTS,
  describeFocusProgress,
  formatMatchClock,
  type CoachInsight,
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
import { useUiStrings } from "../i18n";

/** The id `coverageNote()` (analyze.ts:809-851) attaches to its `Finding`. */
const COVERAGE_INSIGHT_ID = "macro.data-coverage";

const SEVERITY_TONES: Record<CoachInsight["severity"], ChipTone> = {
  strength: "positive",
  major: "negative",
  minor: "attention",
};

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

/**
 * The post-match coach report (spec 0001 output), in its three states.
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
  return (
    <section aria-label={t.regionCoachReport} className="flex flex-col gap-4">
      <header>
        <h2 className="font-serif text-verdict-min text-hi">
          {/* The rank state is STATED, never silently dropped (SPEC-0054), and
              this header is the ONE place it is guaranteed to appear — the
              coverage note is a `minor` and is not. */}
          {t.matchHeader(
            report.matchId,
            report.role,
            report.bracket ?? t.noRankOnRecord,
          )}
        </h2>
        <p className="mt-2 text-body">{report.narrative}</p>
      </header>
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
      {insights.length === 0 ? (
        <p className="text-sm text-muted">{t.emptyInsights}</p>
      ) : (
        <ul className={`flex flex-col ${isThin ? "gap-px" : "gap-3"}`}>
          {insights.map((insight) => (
            <InsightCard key={insight.id} insight={insight} compact={isThin} />
          ))}
        </ul>
      )}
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
