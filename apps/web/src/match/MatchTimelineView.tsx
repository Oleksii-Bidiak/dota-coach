import {
  DEATH_INSIGHT_IDS,
  formatMatchClock,
  heroName,
  type CoachInsight,
  type ReportEpisode,
} from "@dotacoach/core";
import { Card, Chip, SectionHeading, type ChipTone } from "@dotacoach/ui";
import { useState } from "react";

import { ErrorNote, Loading } from "../components/Notices";
import { useUiStrings } from "../i18n";
import { useMatchReport } from "./useMatchReport";

/**
 * The «Хронологія» view (SPEC-0061): the report's own findings, laid out in
 * time.
 *
 * **It has no data source of its own, and that is the correct outcome rather
 * than a gap.** The only real temporal data this product holds is
 * `CoachInsight.timestamps` — already served with every report — and the
 * report's episode clocks. That is enough for a LENS and not for a second set
 * of facts, which is exactly what a timeline should be: the same findings,
 * moved.
 *
 * One trap the mockup contains and this does not copy. Its rows read «Смерть
 * від Snapfire» at 5:24 and «Смерть від Disruptor» at 7:07, but the insight
 * says only «2 смерті до 10:00 (о 5:24, 7:07). Вбивали: Snapfire, Disruptor» —
 * two independent lists. Pairing a time to a killer from those would be
 * inventing an association, which is the same defect class as inventing a
 * number. The pairing IS available, but only from a record that carries the
 * death second and the killer TOGETHER — since SPEC-0072 that record is the
 * report's own episode (`ReportEpisode.killer`, the freeze-frame payload's
 * successor), so a moment gets a killer when an episode stands at that clock,
 * and otherwise says nothing.
 *
 * **And matching on the second alone is not enough**, which review caught:
 * `mid.farm-flatline` marks the start of a window that a death very plausibly
 * caused, so an episode at that same second would print a killer beside «Фарм
 * зупинився» and assert a link nothing in the payload makes. The moment's own
 * finding must be about deaths — `DEATH_INSIGHT_IDS`, which lives in `core`
 * beside the detectors that fill those timestamps.
 */
const SEVERITY_TONES: Record<CoachInsight["severity"], ChipTone> = {
  strength: "positive",
  major: "negative",
  minor: "attention",
};

interface Moment {
  /** Unique per insight AND second: one insight can name several moments. */
  key: string;
  seconds: number;
  insight: CoachInsight;
}

/** One row per (insight, timestamp), earliest first. */
function momentsOf(insights: readonly CoachInsight[]): Moment[] {
  return insights
    .flatMap((insight) =>
      insight.timestamps.map((seconds) => ({
        key: `${insight.id}@${seconds}`,
        seconds,
        insight,
      })),
    )
    .sort((a, b) => a.seconds - b.seconds);
}

export function MatchTimelineView({
  steamAccountId,
  matchId,
  storyForReport,
}: {
  steamAccountId: number;
  matchId: number;
  storyForReport?: string;
}) {
  const t = useUiStrings();
  const report = useMatchReport(steamAccountId, matchId, storyForReport);

  if (report.isError) return <ErrorNote error={report.error} />;
  if (!report.isSuccess) return <Loading>{t.analyzingMatch}</Loading>;

  const moments = momentsOf(report.data.report.insights);
  // The report's own episodes carry the death second and the killer TOGETHER
  // (SPEC-0072) — the same served payload, no second fetch, and it reaches
  // parse-covered matches the old freeze-frame source never did.
  const episodesByClock = new Map<number, ReportEpisode>(
    (report.data.report.episodes ?? []).map((episode) => [
      episode.clockSeconds,
      episode,
    ]),
  );

  return (
    <section aria-label={t.regionTimeline} className="flex flex-col gap-4">
      <p className="max-w-[66ch] text-copy-sm text-muted">{t.timelineLead}</p>
      {moments.length === 0 ? (
        <p role="status" className="text-copy-sm text-body">
          {t.timelineEmpty}
        </p>
      ) : (
        <Axis moments={moments} episodesByClock={episodesByClock} />
      )}
    </section>
  );
}

function Axis({
  moments,
  episodesByClock,
}: {
  moments: Moment[];
  episodesByClock: Map<number, ReportEpisode>;
}) {
  const t = useUiStrings();
  const [selectedKey, setSelectedKey] = useState(moments[0]!.key);
  const selected =
    moments.find((moment) => moment.key === selectedKey) ?? moments[0]!;

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <ul className="flex flex-1 list-none flex-col gap-px p-0">
        {moments.map((moment) => {
          const current = moment.key === selected.key;
          return (
            <li key={moment.key}>
              <button
                type="button"
                aria-current={current ? "true" : undefined}
                onClick={() => setSelectedKey(moment.key)}
                className={`flex w-full items-baseline gap-3 border border-transparent p-2 text-left transition-colors hover:bg-raised ${
                  current ? "border-hairline-hi bg-raised" : ""
                }`}
              >
                <span className="w-14 flex-none font-mono text-copy-3xs tabular-nums text-dim">
                  {formatMatchClock(moment.seconds)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-copy-sm font-semibold text-hi">
                    {moment.insight.title}
                  </span>
                  <span className="text-copy-2xs text-muted">
                    {moment.insight.evidence}
                  </span>
                </span>
                <Chip tone={SEVERITY_TONES[moment.insight.severity]}>
                  {t.severityLabels[moment.insight.severity]}
                </Chip>
              </button>
            </li>
          );
        })}
        {/* A statement, not a computed gap: which stretches count as empty
            would be a threshold nobody derived, and the axis already shows the
            clock. What the reader needs to know is that the silence is real. */}
        <li className="pt-2 text-copy-2xs text-dim">{t.timelineGapNote}</li>
      </ul>
      <MomentDetail
        moment={selected}
        // The episode is read ONLY for a finding that is itself about deaths.
        // A second two findings share is a coincidence, not a link.
        episode={
          DEATH_INSIGHT_IDS.includes(selected.insight.id)
            ? episodesByClock.get(selected.seconds)
            : undefined
        }
      />
    </div>
  );
}

/**
 * What one moment is made of.
 *
 * Two kinds, and the split is the payload's, not a design choice: a moment an
 * episode stands at is a DEATH and can name who dealt the damage; any other
 * moment is a measurement, and the only numbers behind it are the ones the
 * insight already carries. A killer that is not a HERO (a tower, a wild
 * neutral) stays unnamed here, exactly as the episode states it.
 */
function MomentDetail({
  moment,
  episode,
}: {
  moment: Moment;
  episode: ReportEpisode | undefined;
}) {
  const t = useUiStrings();
  const { insight } = moment;
  const killer =
    episode?.killer?.heroId === undefined
      ? undefined
      : heroName(episode.killer.heroId);
  return (
    <Card
      padding="md"
      className="flex w-full flex-col gap-3 lg:w-[360px] lg:flex-none"
    >
      <SectionHeading level="sub">{t.momentDetailHeading}</SectionHeading>
      <p className="flex items-baseline gap-3">
        <span className="font-mono text-num tabular-nums text-hi">
          {formatMatchClock(moment.seconds)}
        </span>
        <span className="text-copy-sm text-hi">{insight.title}</span>
      </p>
      <p className="text-copy-2xs text-muted">{insight.evidence}</p>
      {killer !== undefined && (
        <p className="font-mono text-copy-3xs text-dim">
          {t.momentKiller(killer)}
        </p>
      )}
      {insight.metric !== undefined && (
        <dl className="flex flex-col gap-1 border-t border-hairline pt-3 text-copy-2xs">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted">{t.momentYou}</dt>
            <dd className="font-mono tabular-nums text-hi">
              {insight.metric.value} {insight.metric.unit}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted">{t.momentBracketAverage}</dt>
            <dd className="font-mono tabular-nums text-hi">
              {insight.metric.benchmark} {insight.metric.unit}
            </dd>
          </div>
        </dl>
      )}
      {episode !== undefined && <SourcePlaceholders />}
    </Card>
  );
}

/**
 * The per-moment damage breakdown, drawn as structure with no figures.
 *
 * The stream is banked per MATCH, not per moment, and the matches that carry it
 * are public-cohort games whose replays are gone — this is not a gap one dump
 * closes. So the rows hold their place in angle-bracketed mono and say why. A
 * zero here would be a lie of a different kind: it would claim nothing happened
 * rather than that nobody looked.
 */
function SourcePlaceholders() {
  const t = useUiStrings();
  const rows = [t.sourceFromHand, t.sourceAbility, t.sourceUnit];
  return (
    <div className="flex flex-col gap-2 border-t border-hairline pt-3">
      <SectionHeading level="sub">{t.momentSourcesHeading}</SectionHeading>
      <ul className="flex list-none flex-col gap-1 p-0 text-copy-2xs">
        {rows.map((label) => (
          <li key={label} className="flex items-baseline justify-between gap-3">
            <span className="text-muted">{label}</span>
            <span className="font-mono text-dim">{t.placeholderDamage}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-3 text-copy-2xs">
        <span className="text-muted">{t.damageTypeHeading}</span>
        <span className="font-mono text-dim">{t.damageTypeUnnamed}</span>
      </p>
      <p className="text-copy-3xs text-dim">{t.momentSourcesNote}</p>
    </div>
  );
}
