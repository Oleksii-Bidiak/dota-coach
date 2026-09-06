import { displayNameForKey, formatMatchClock, heroName } from "@dotacoach/core";
import { SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  fetchMatchRecord,
  type EconomyDeathMarker,
  type EconomyPurchaseMarker,
  type HeroSeries,
} from "../api";
import { useUiStrings, type UiStrings } from "../i18n";
import { ErrorNote, Loading } from "./Notices";

/**
 * D-13's economy tab (Phase 7): ten net-worth lines plus a second curve —
 * LEVEL, not XP. `DerivedMatchMetadataPlayer` carries no `graphXp`; the
 * only per-second XP sits behind the hero-resource stream's own pin
 * (`apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts`), which stays
 * standing. The founder ruled the LEVEL branch in `.planning/STATE.md`
 * (07-01 Task 3, Question 2, 2026-09-04): "(X) the second curve is LEVEL,
 * not XP, and D-11 is amended." Labelled «рівень» in both locales, never
 * «XP» — a label the data does not carry is the defect
 * `.claude/rules/analysis-quality.md` names under "Read a field's meaning
 * before trusting its name."
 *
 * D-12: ten lines always, the viewer's own highlighted, the other nine
 * muted — «не лише про себе» is a scope requirement, not decoration, so
 * dropping seven players to make a chart prettier is the wrong trade.
 *
 * Colour technique (`.claude/rules/frontend.md`): `stroke` reads
 * `var(--color-accent)` / `var(--color-dim)` directly — the SAME custom
 * properties `packages/ui/src/theme.css` defines — rather than a hardcoded
 * hex, so the light and dark theme both re-colour the chart with no change
 * here and no `getComputedStyle` call is needed.
 *
 * Every chart is followed by a plain-text accessible summary
 * (`FinalValuesList`): a screen reader gets no image from an SVG line
 * chart, and a test asserts content here rather than poking at SVG
 * internals (`.claude/rules/frontend.md`'s accessible-query rule).
 *
 * D-13's second half: BOTH death and purchase markers, on the same minute
 * axis as the curves (07-05 Task 3). `minuteIndex` arrives on every marker
 * already bucketed by the service edge (`toMinuteIndex`) — this component
 * reads that field and performs no arithmetic on `clockSeconds` itself
 * (criterion 3: the renderer computes nothing). The marker list is the
 * accessible companion to the chart's marker layer, not a substitute test
 * surface for it: it carries the exact second (`formatMatchClock`, a named
 * pure function, not an inline division) alongside the minute so a death
 * at 7:40 never reads as "sometime around minute 7".
 */

/**
 * Valve's own display name where we have one, the mechanically prettified
 * key where we do not (SPEC-0047) — the same fallback `DamageSection.tsx`'s
 * `prettifySource` already established for an inflictor key.
 */
function prettifyItem(item: string): string {
  return (
    displayNameForKey(item) ?? item.replace(/^item_/, "").replace(/_/g, " ")
  );
}

function toChartRows(
  series: readonly HeroSeries[],
): Record<string, number | undefined>[] {
  const maxLength = series.reduce(
    (max, s) => Math.max(max, s.points?.length ?? 0),
    0,
  );
  const rows: Record<string, number | undefined>[] = [];
  for (let minute = 0; minute < maxLength; minute++) {
    const row: Record<string, number | undefined> = { minute };
    for (const s of series) {
      row[`hero_${s.heroId}`] = s.points?.[minute];
    }
    rows.push(row);
  }
  return rows;
}

function CurveChart({
  series,
  viewerHeroId,
}: {
  series: readonly HeroSeries[];
  viewerHeroId: number | undefined;
}) {
  const rows = toChartRows(series);
  return (
    <div className="relative overflow-x-auto">
      <div className="min-w-[880px]">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart
            data={rows}
            margin={{ top: 8, right: 16, bottom: 8, left: 0 }}
          >
            <XAxis dataKey="minute" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            {series.map((hero) => {
              const isViewer = hero.heroId === viewerHeroId;
              return (
                <Line
                  key={hero.heroId}
                  type="monotone"
                  dataKey={`hero_${hero.heroId}`}
                  stroke={isViewer ? "var(--color-accent)" : "var(--color-dim)"}
                  strokeWidth={isViewer ? 2.5 : 1}
                  strokeOpacity={isViewer ? 1 : 0.6}
                  dot={false}
                  isAnimationActive={false}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/**
 * The accessible text equivalent: one line per hero, the curve's own final
 * value — `undefined`/empty renders `—`, never `0` (the same dash-vs-zero
 * convention `ScoreboardSection.tsx`'s `optionalNumeric` already
 * established for this phase).
 */
function FinalValuesList({
  label,
  series,
}: {
  label: string;
  series: readonly HeroSeries[];
}) {
  return (
    <dl
      role="group"
      aria-label={label}
      className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-copy-3xs text-dim sm:grid-cols-5"
    >
      {series.map((hero) => {
        const last =
          hero.points === undefined || hero.points.length === 0
            ? undefined
            : hero.points[hero.points.length - 1];
        return (
          <div key={hero.heroId} className="flex justify-between gap-2">
            <dt className="truncate text-muted">{heroName(hero.heroId)}</dt>
            <dd className="text-hi">
              {last === undefined ? "—" : last.toLocaleString()}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * D-13's marker list: deaths and purchases, shared one axis, sorted by
 * `clockSeconds`. The component reads `minuteIndex` off each marker
 * VERBATIM — never `toMinuteIndex(clockSeconds)` recomputed here, which is
 * exactly what criterion 3 forbids a renderer from doing.
 */
type MarkerItem =
  | ({ kind: "death" } & EconomyDeathMarker)
  | ({ kind: "purchase" } & EconomyPurchaseMarker);

function MarkerList({
  t,
  deaths,
  purchases,
}: {
  t: UiStrings;
  deaths: readonly EconomyDeathMarker[];
  purchases: readonly EconomyPurchaseMarker[];
}) {
  const items: MarkerItem[] = [
    ...deaths.map((death): MarkerItem => ({ kind: "death", ...death })),
    ...purchases.map((purchase): MarkerItem => ({
      kind: "purchase",
      ...purchase,
    })),
  ].sort((a, b) => a.clockSeconds - b.clockSeconds);

  return (
    <ul
      aria-label={t.economyMarkersLabel}
      className="flex flex-col gap-1 font-mono text-copy-3xs text-dim"
    >
      {items.map((item, index) => {
        const clock = formatMatchClock(item.clockSeconds);
        const hero = heroName(item.heroId);
        const line =
          item.kind === "death"
            ? t.economyDeathMarkerLine(
                hero,
                item.minuteIndex,
                clock,
                item.goldLost,
              )
            : t.economyPurchaseMarkerLine(
                hero,
                prettifyItem(item.item),
                item.minuteIndex,
                clock,
              );
        return (
          <li key={`${item.kind}-${item.heroId}-${item.clockSeconds}-${index}`}>
            {line}
          </li>
        );
      })}
    </ul>
  );
}

export function EconomyCurveSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  // Shares `ScoreboardSection`'s exact query key so TanStack Query dedupes
  // the fetch — both read the SAME `/record` response, never a second
  // network call (`CountersSection.tsx`'s own precedent).
  const query = useQuery({
    queryKey: ["match-record", steamAccountId, matchId],
    queryFn: () => fetchMatchRecord(steamAccountId, matchId),
    staleTime: Infinity,
  });

  if (query.isError) return <ErrorNote error={query.error} />;
  if (query.isLoading) return <Loading>{t.analyzingMatch}</Loading>;
  if (!query.isSuccess) return null;

  const curves = query.data.curves ?? { netWorth: [], level: [] };
  const deaths = query.data.deaths ?? [];
  const purchases = query.data.purchases ?? [];
  const viewerHeroId = query.data.rows.find(
    (row) => row.steamAccountId === steamAccountId,
  )?.heroId;

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-[66ch] text-copy-sm text-muted">
        {t.economyViewLead}
      </p>
      <div className="flex flex-col gap-2">
        <SectionHeading level="sub">{t.economyNetWorthLabel}</SectionHeading>
        <CurveChart series={curves.netWorth} viewerHeroId={viewerHeroId} />
        <FinalValuesList
          label={t.economyCurveSummaryLabel(t.economyNetWorthLabel)}
          series={curves.netWorth}
        />
      </div>
      <div className="flex flex-col gap-2">
        <SectionHeading level="sub">{t.economyLevelLabel}</SectionHeading>
        <CurveChart series={curves.level} viewerHeroId={viewerHeroId} />
        <FinalValuesList
          label={t.economyCurveSummaryLabel(t.economyLevelLabel)}
          series={curves.level}
        />
      </div>
      <div className="flex flex-col gap-2">
        <SectionHeading level="sub">{t.economyMarkersLabel}</SectionHeading>
        <MarkerList t={t} deaths={deaths} purchases={purchases} />
      </div>
    </div>
  );
}
