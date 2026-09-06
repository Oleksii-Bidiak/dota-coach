import {
  computeTimelinePosition,
  formatMatchClock,
  heroName,
  toMinuteIndex,
} from "@dotacoach/core";
import { Chip, SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import {
  fetchMatchRecord,
  type ItemisationTimelineResponse,
  type ItemisationTimelineRow,
} from "../api";
import { useUiStrings, type UiStrings } from "../i18n";
import { HeroPortrait } from "./HeroPortrait";
import { ErrorNote, Loading } from "./Notices";

/**
 * D-09's itemisation timeline (Phase 7, 07-07) — the THIRD tab inside
 * «Табло», beside the scoreboard and the economy curve. One shared time
 * axis, one row per player, for all ten — the shape chosen because it is
 * the ONLY one where "what did the enemies have at that second" is
 * readable (`07-CONTEXT.md` D-09).
 *
 * **This component derives no number** (ROADMAP criterion 3). Every
 * position on the axis comes from `computeTimelinePosition`, imported
 * verbatim from `@dotacoach/core` — the same function and the same shared
 * `axis` object for every row and every purchase, which is what makes the
 * axis SHARED rather than ten coincidentally-similar axes. Turning that
 * fraction into a CSS `left` offset is presentation and stays here;
 * producing the fraction is derivation and does not.
 *
 * No analog exists for this layout: `DataTable` renders columns × rows and
 * `ChronologyAxis` renders one axis of sequential moments; neither renders
 * one axis across ten simultaneous rows.
 */

/** A handful of evenly-spaced tick marks across the shared axis — purely
 * decorative labelling (`aria-hidden`), never a source of truth: every
 * purchase and level-up still positions itself independently via
 * `computeTimelinePosition`. */
const AXIS_TICK_COUNT = 6;

function axisTickSeconds(axis: ItemisationTimelineResponse["axis"]): number[] {
  const span = axis.toSeconds - axis.fromSeconds;
  if (span === 0) return [axis.fromSeconds];
  return Array.from(
    { length: AXIS_TICK_COUNT },
    (_, i) => axis.fromSeconds + (span * i) / (AXIS_TICK_COUNT - 1),
  );
}

function AxisHeader({ axis }: { axis: ItemisationTimelineResponse["axis"] }) {
  return (
    <div aria-hidden="true" className="relative h-4 border-b border-hairline">
      {axisTickSeconds(axis).map((seconds, i) => (
        <span
          key={i}
          className="absolute -translate-x-1/2 font-mono text-copy-3xs text-dim"
          style={{ left: `${computeTimelinePosition(seconds, axis) * 100}%` }}
        >
          {toMinuteIndex(seconds)}m
        </span>
      ))}
    </div>
  );
}

/**
 * One player's row: a hero cell (portrait + name, `DamageSection.tsx`'s hero
 * cell pattern) plus a relatively-positioned track. Every purchase is a real
 * focusable `<button>` with an accessible name naming both the item and its
 * exact second — a positioned `<div>` with no name is otherwise unreadable
 * to a screen reader. Level-up marks ride a thinner track underneath,
 * positioned by the SAME `computeTimelinePosition` call; their accessible
 * content lives in `SkillBuildSummary` below, on the same
 * "visual + plain-text accessible summary" pattern `EconomyCurveSection.tsx`
 * already established for its charts.
 */
function TimelineRowView({
  row,
  axis,
  isViewer,
  t,
}: {
  row: ItemisationTimelineRow;
  axis: ItemisationTimelineResponse["axis"];
  isViewer: boolean;
  t: UiStrings;
}) {
  return (
    <div
      role="group"
      aria-label={heroName(row.heroId)}
      className="flex items-center gap-3"
    >
      <span
        className={`flex w-40 shrink-0 items-center gap-2 truncate font-mono text-copy-2xs ${
          isViewer ? "text-hi" : "text-muted"
        }`}
      >
        <HeroPortrait heroId={row.heroId} />
        {heroName(row.heroId)}
        {isViewer && <Chip tone="neutral">{t.youChip}</Chip>}
      </span>
      <div className="relative h-6 flex-1 border-b border-hairline">
        {row.purchases.map((purchase, i) => (
          <button
            key={`${purchase.item}-${purchase.clockSeconds}-${i}`}
            type="button"
            aria-label={t.itemisationPurchaseLabel(
              purchase.itemName,
              formatMatchClock(purchase.clockSeconds),
            )}
            style={{
              left: `${computeTimelinePosition(purchase.clockSeconds, axis) * 100}%`,
            }}
            className={`absolute top-1 h-3 w-3 -translate-x-1/2 rounded-art ${
              isViewer ? "bg-accent" : "bg-dim"
            }`}
          />
        ))}
        {row.levelUps !== undefined && (
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1">
            {row.levelUps.map((levelSeconds, i) => (
              <span
                key={i}
                style={{
                  left: `${computeTimelinePosition(levelSeconds, axis) * 100}%`,
                }}
                className="absolute h-1 w-1 -translate-x-1/2 bg-hairline-hi"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The skill build's accessible text equivalent — level-up times and ability
 * upgrades, per player (must_haves truth). The visual thinner track above
 * is decorative (`aria-hidden`); this list is what a screen reader and a
 * test actually address, the same split `EconomyCurveSection.tsx`'s chart
 * plus `FinalValuesList` already established.
 */
function SkillBuildSummary({
  rows,
  t,
}: {
  rows: readonly ItemisationTimelineRow[];
  t: UiStrings;
}) {
  const withSkillBuild = rows.filter((row) => row.levelUps !== undefined);
  if (withSkillBuild.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <SectionHeading level="sub">
        {t.itemisationSkillBuildHeading}
      </SectionHeading>
      <ul
        aria-label={t.itemisationSkillBuildHeading}
        className="flex flex-col gap-1 font-mono text-copy-3xs text-dim"
      >
        {withSkillBuild.flatMap((row) => {
          const hero = heroName(row.heroId);
          return row.levelUps!.map((levelSeconds, i) => (
            <li key={`${row.heroId}-${i}`}>
              {t.itemisationLevelUpLine(
                hero,
                i + 1,
                formatMatchClock(levelSeconds),
                row.abilityUpgrades?.[i],
              )}
            </li>
          ));
        })}
      </ul>
    </div>
  );
}

const EMPTY_ITEMISATION: ItemisationTimelineResponse = {
  axis: { fromSeconds: 0, toSeconds: 0 },
  rows: [],
};

export function ItemisationTimelineSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  // Shares `ScoreboardSection`'s exact query key so TanStack Query dedupes
  // the fetch — every tab reads the SAME `/record` response.
  const query = useQuery({
    queryKey: ["match-record", steamAccountId, matchId],
    queryFn: () => fetchMatchRecord(steamAccountId, matchId),
    staleTime: Infinity,
  });

  if (query.isError) return <ErrorNote error={query.error} />;
  if (query.isLoading) return <Loading>{t.analyzingMatch}</Loading>;
  if (!query.isSuccess) return null;

  const itemisation = query.data.itemisation ?? EMPTY_ITEMISATION;
  const viewerHeroId = query.data.rows.find(
    (row) => row.steamAccountId === steamAccountId,
  )?.heroId;
  // D-09/Task 3: Radiant grouped above Dire.
  const orderedRows = [
    ...itemisation.rows.filter((row) => row.isRadiant),
    ...itemisation.rows.filter((row) => !row.isRadiant),
  ];

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-[66ch] text-copy-sm text-muted">
        {t.itemisationViewLead}
      </p>
      <div className="relative overflow-x-auto">
        <div
          role="group"
          aria-label={t.itemisationAxisLabel}
          className="flex min-w-[960px] flex-col gap-1"
        >
          <AxisHeader axis={itemisation.axis} />
          {orderedRows.map((row) => (
            <TimelineRowView
              key={row.heroId}
              row={row}
              axis={itemisation.axis}
              isViewer={row.heroId === viewerHeroId}
              t={t}
            />
          ))}
        </div>
      </div>
      <SkillBuildSummary rows={itemisation.rows} t={t} />
    </div>
  );
}
