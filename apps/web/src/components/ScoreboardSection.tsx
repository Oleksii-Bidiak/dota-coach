import { matchRecordCoverage } from "@dotacoach/core";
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
 * D-15/D-16: an absent value renders as `—` here, never `0` — the whole
 * point of the mark is that the test is on PRESENCE (`=== undefined`),
 * never on truthiness. A `if (!v)` here would make a real zero
 * indistinguishable from an unread field, which is the single defect this
 * helper exists to prevent — the opposite of `DamageSection.tsx`'s
 * "blank on a real zero" column option, which this section does not copy.
 * D-16: no explanatory caption is added anywhere near the dash — the
 * founder's own ruling defers that wording, because one caption cannot
 * honestly say both «Valve never recorded it» and «our parser is broken».
 */
function optionalNumeric(
  key: string,
  label: string,
  read: (row: MatchRecordRow) => number | undefined,
): DataColumn<MatchRecordRow> {
  return {
    key,
    label,
    mono: true,
    align: "right",
    render: (row) => {
      const v = read(row);
      return v === undefined ? "—" : v.toLocaleString();
    },
  };
}

/**
 * D-19's column order: hero, level, K/D/A, net worth, GPM/XPM, LH/DN, hero
 * damage, then the "rest" (07-03): the ranking column (`netWorthRank`), the
 * support counters grouped together (Claude's Discretion under D-19 — a
 * support's row reads as one thing rather than four scattered ones), the
 * farm counter, then the rare-event counters. `lane`/`role`/`towerDamage`
 * are still on the row for a later plan but are not columns yet. Every
 * above-parity field here cleared the ledger's `BUILD_THRESHOLD` on the
 * founder's own cohort (`docs/generated/match-record-ledger.json`) — see
 * this plan's own SUMMARY for the measured pair per field.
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
    optionalNumeric("level", t.scoreboardLevel, (row) => row.level),
    optionalNumeric("kills", t.scoreboardKills, (row) => row.kills),
    optionalNumeric("deaths", t.scoreboardDeaths, (row) => row.deaths),
    optionalNumeric("assists", t.scoreboardAssists, (row) => row.assists),
    optionalNumeric("networth", t.scoreboardNetWorth, (row) => row.networth),
    optionalNumeric("gpm", t.scoreboardGpm, (row) => row.goldPerMinute),
    optionalNumeric("xpm", t.scoreboardXpm, (row) => row.experiencePerMinute),
    optionalNumeric("lastHits", t.scoreboardLastHits, (row) => row.lastHits),
    optionalNumeric("denies", t.scoreboardDenies, (row) => row.denies),
    optionalNumeric(
      "heroDamage",
      t.scoreboardHeroDamage,
      (row) => row.heroDamage,
    ),
    // --- D-19's "rest" (07-03): the ranking column. ---
    optionalNumeric(
      "netWorthRank",
      t.scoreboardNetWorthRank,
      (row) => row.netWorthRank,
    ),
    // --- The support counters, grouped (Claude's Discretion, D-19). ---
    optionalNumeric(
      "observerWardsPlaced",
      t.scoreboardObserverWardsPlaced,
      (row) => row.observerWardsPlaced,
    ),
    optionalNumeric(
      "sentryWardsPlaced",
      t.scoreboardSentryWardsPlaced,
      (row) => row.sentryWardsPlaced,
    ),
    optionalNumeric(
      "wardsDewarded",
      t.scoreboardWardsDewarded,
      (row) => row.wardsDewarded,
    ),
    optionalNumeric(
      "supportGoldSpent",
      t.scoreboardSupportGoldSpent,
      (row) => row.supportGoldSpent,
    ),
    optionalNumeric(
      "couriersKilled",
      t.scoreboardCouriersKilled,
      (row) => row.couriersKilled,
    ),
    // --- The farm counter. ---
    optionalNumeric(
      "campsStacked",
      t.scoreboardCampsStacked,
      (row) => row.campsStacked,
    ),
    // --- The rare-event counters. ---
    optionalNumeric("rampages", t.scoreboardRampages, (row) => row.rampages),
    optionalNumeric(
      "tripleKills",
      t.scoreboardTripleKills,
      (row) => row.tripleKills,
    ),
    optionalNumeric(
      "aegisSnatched",
      t.scoreboardAegisSnatched,
      (row) => row.aegisSnatched,
    ),
    optionalNumeric(
      "rapiersPurchased",
      t.scoreboardRapiersPurchased,
      (row) => row.rapiersPurchased,
    ),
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
          {/* D-14: the ten-player coverage pair — the SAME computation the
              CLI's English line reads (`streamManifest.ts`'s
              `formatCoveragePair`), rendered in Ukrainian here. No division,
              no percentage: `matchRecordCoverage` delegates entirely to
              `computeCoveragePair`. */}
          <p className="font-mono text-copy-3xs text-dim">
            {t.scoreboardCoveragePairLine(
              matchRecordCoverage(
                { rows: query.data.rows },
                "matchMetadataPlayers",
              ),
            )}
          </p>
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
