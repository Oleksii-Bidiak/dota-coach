import { Chip, DataTable, type DataColumn } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { fetchMatchRecord, type MatchRecordRow } from "../api";
import { useUiStrings, type UiStrings } from "../i18n";
import { HeroPortrait } from "./HeroPortrait";
import { ErrorNote, Loading } from "./Notices";

/**
 * «Табло» (Phase 7, D-07/D-08): two team blocks of five, `DataTable` per
 * side, wrapped in the D-25 `overflow-x-auto` + `min-w-` floor
 * (`DamageSection.tsx`'s own pattern).
 *
 * Unlike `DamageSection` (which hides on loading/error — a pinned GAP there),
 * this section shows a real loading/error state: `coverage !== "ok"` is NOT
 * "nothing to show" here (D-05's floor renders regardless of `coverage`), so
 * the only reason to show nothing is the query itself not having settled yet.
 */

/**
 * D-15/D-16: an absent value renders as a BLANK cell here, never `0` — the
 * `—` mark itself is D-16's deferred wording and lands in 07-03; until then
 * an absent value is an empty cell, which this comment records so the
 * interim state is not read as the final convention. A genuinely present
 * `0` (e.g. `denies: 0`) is never blanked — unlike `DamageSection.tsx`'s
 * "blank on a real zero" option (that column config's own name is spelled
 * with the case this file's own gate greps for, so it is deliberately not
 * spelled here), which this section does not copy: it renders blank for a
 * REAL zero, which is the opposite of D-15.
 */
function numericCell(value: number | undefined): string {
  return value === undefined ? "" : value.toLocaleString();
}

/**
 * D-19's column order: hero, level, K/D/A, net worth, GPM/XPM, LH/DN, hero
 * damage. `lane`/`role`/`towerDamage` are on the row for a later plan
 * (07-03's "rest" of the order) but are not columns yet.
 */
function scoreboardColumns(
  t: UiStrings,
  viewerAccountId: number | undefined,
): DataColumn<MatchRecordRow>[] {
  return [
    {
      key: "hero",
      label: t.scoreboardHeroColumnLabel,
      render: (row) => (
        <span className="flex items-center gap-2 font-medium text-hi">
          <HeroPortrait heroId={row.heroId} />
          {row.heroName}
          {viewerAccountId !== undefined &&
            row.steamAccountId === viewerAccountId && (
              <Chip tone="neutral">{t.youChip}</Chip>
            )}
        </span>
      ),
    },
    {
      key: "level",
      label: t.scoreboardLevel,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.level),
    },
    {
      key: "kills",
      label: t.scoreboardKills,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.kills),
    },
    {
      key: "deaths",
      label: t.scoreboardDeaths,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.deaths),
    },
    {
      key: "assists",
      label: t.scoreboardAssists,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.assists),
    },
    {
      key: "networth",
      label: t.scoreboardNetWorth,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.networth),
    },
    {
      key: "gpm",
      label: t.scoreboardGpm,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.goldPerMinute),
    },
    {
      key: "xpm",
      label: t.scoreboardXpm,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.experiencePerMinute),
    },
    {
      key: "lastHits",
      label: t.scoreboardLastHits,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.lastHits),
    },
    {
      key: "denies",
      label: t.scoreboardDenies,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.denies),
    },
    {
      key: "heroDamage",
      label: t.scoreboardHeroDamage,
      mono: true,
      align: "right",
      render: (row) => numericCell(row.heroDamage),
    },
  ];
}

export function ScoreboardSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  const query = useQuery({
    queryKey: ["match-record", steamAccountId, matchId],
    queryFn: () => fetchMatchRecord(steamAccountId, matchId),
    // The cached match is immutable — a refetch could only answer the same
    // (`MatchTeamHeader.tsx`'s own precedent).
    staleTime: Infinity,
  });

  const columns = scoreboardColumns(t, steamAccountId);

  const sideTable = (label: string, rows: readonly MatchRecordRow[]) => (
    <div className="overflow-x-auto">
      <div className="min-w-[880px]">
        <DataTable
          label={label}
          columns={columns}
          rows={rows}
          rowKey={(row) => String(row.heroId)}
          empty={t.scoreboardNoRecord}
        />
      </div>
    </div>
  );

  return (
    <>
      {query.isError && <ErrorNote error={query.error} />}
      {query.isLoading && <Loading>{t.analyzingMatch}</Loading>}
      {query.isSuccess && (
        <div className="flex flex-col gap-4">
          {/* Side is «Radiant»/«Dire» verbatim — the game's own words, on the
              same rule `DamageSection.tsx` already follows. */}
          {sideTable(
            "Radiant",
            query.data.rows.filter((row) => row.isRadiant),
          )}
          {sideTable(
            "Dire",
            query.data.rows.filter((row) => !row.isRadiant),
          )}
        </div>
      )}
    </>
  );
}
