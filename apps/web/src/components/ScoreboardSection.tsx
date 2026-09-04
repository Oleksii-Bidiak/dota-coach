import {
  countProtectionWindowsByHero,
  emptyPairingAudit,
  matchRecordCoverage,
  sumControlDurationByHero,
  type ControlDurationByHero,
} from "@dotacoach/core";
import { Chip, DataTable, type DataColumn } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import {
  fetchMatchEffects,
  fetchMatchHealing,
  fetchMatchMitigation,
  fetchMatchRecord,
  type MatchRecordRow,
} from "../api";
import { useUiStrings, type UiStrings } from "../i18n";
import { matchHref, type MatchViewId } from "../routing";
import { optionalNumeric } from "./dataTableHelpers";
import { EffectsUnverifiedLabel } from "./EffectsSection";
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
 * indistinguishable from an unread field, which is the single defect
 * `optionalNumeric` (`./dataTableHelpers.ts`, extracted 07-08 on its third
 * real duplication) exists to prevent — the opposite of `DamageSection.tsx`'s
 * "blank on a real zero" column option, which this section does not copy.
 * D-16: no explanatory caption is added anywhere near the dash — the
 * founder's own ruling defers that wording, because one caption cannot
 * honestly say both «Valve never recorded it» and «our parser is broken».
 */

/**
 * D-20's three summary columns (Phase 7, 07-09) — one per finder, each cell a
 * real anchor into that finder's own view. Shared by all three columns rather
 * than copied three times: the only difference between them is which lookup,
 * which view id and how the value formats, and duplicating the anchor/`—`
 * logic three times in one file is exactly the third-use threshold
 * `.claude/rules/code-quality.md`'s rule of three exists to catch before it is
 * even reached twice.
 *
 * `lookup` is `undefined` until its query succeeds (or forever, on a rejected
 * query) — the whole degradation contract for a failed finder: that ONE
 * column renders `—` and the rest of the scoreboard is untouched. Once a
 * query succeeds, every rostered hero has a row in `lookup` (both
 * `countProtectionWindowsByHero` and `sumControlDurationByHero` guarantee a
 * full-roster row, and `summariseMatchHealing` pre-seeds every `heroIds`
 * entry the same way), so a hero with a real zero still gets a link, never an
 * empty cell.
 */
function summaryLinkColumn<Value>(params: {
  key: string;
  label: string;
  matchId: number;
  viewId: MatchViewId;
  viewLabel: string;
  lookup: ReadonlyMap<number, Value> | undefined;
  format: (value: Value) => string;
  linkLabel: (heroName: string, valueText: string, viewLabel: string) => string;
}): DataColumn<MatchRecordRow> {
  const { key, label, matchId, viewId, viewLabel, lookup, format, linkLabel } =
    params;
  return {
    key,
    label,
    mono: true,
    align: "right",
    render: (row) => {
      const value = lookup?.get(row.heroId);
      if (value === undefined) return "—";
      const text = format(value);
      return (
        <a
          href={matchHref(matchId, viewId)}
          aria-label={linkLabel(row.heroName, text, viewLabel)}
          className="text-accent underline-offset-2 hover:underline"
        >
          {text}
        </a>
      );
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
 *
 * D-20 (Phase 7, 07-09) appends three summary columns after the rare-event
 * counters — one per finder, each cell linking into that finder's own view
 * (`mitigationCounts`/`healingGivenByHero`/`durationsByHero`, all built once
 * per response in `ScoreboardSection`'s own `useMemo`s, never re-derived
 * here).
 */
function scoreboardColumns(
  t: UiStrings,
  viewerAccountId: number | undefined,
  matchId: number,
  mitigationCounts: ReadonlyMap<number, number> | undefined,
  healingGivenByHero: ReadonlyMap<number, number> | undefined,
  durationsByHero: ReadonlyMap<number, ControlDurationByHero> | undefined,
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
    // --- D-20's three summary columns (07-09): one per finder, linking into
    //     its own view. Mitigation is a COUNT (there is no amount to
    //     summarise — `mitigationSummary.ts`'s own module comment), healing
    //     reads the response's own `healingGiven` with no second aggregate,
    //     durations sums declared-vs-actual control and carries criterion
    //     5's verdict label separately, below the tables. ---
    summaryLinkColumn({
      key: "mitigationWindows",
      label: t.scoreboardMitigationWindows,
      matchId,
      viewId: "mitigation",
      viewLabel: t.viewMitigation,
      lookup: mitigationCounts,
      format: (count: number) => count.toLocaleString(),
      linkLabel: t.scoreboardSummaryLinkLabel,
    }),
    summaryLinkColumn({
      key: "healingGiven",
      label: t.scoreboardHealingGiven,
      matchId,
      viewId: "healing",
      viewLabel: t.viewHealing,
      lookup: healingGivenByHero,
      format: (given: number) => given.toLocaleString(),
      linkLabel: t.scoreboardSummaryLinkLabel,
    }),
    summaryLinkColumn({
      key: "controlDuration",
      label: t.scoreboardControlDuration,
      matchId,
      viewId: "effects",
      viewLabel: t.viewEffects,
      lookup: durationsByHero,
      format: (row: ControlDurationByHero) =>
        t.effectsSecondsValue(row.totalActualSeconds),
      linkLabel: t.scoreboardSummaryLinkLabel,
    }),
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

  // D-20 (07-09): the three finders' own queries, independent of the record
  // query and of each other — none of them blocks the scoreboard, and a
  // rejected one leaves its own column at `—` (T-07-09-02). Same query keys
  // `MitigationSection`/`HealingSection`/`EffectsSection` already use, so
  // TanStack Query dedupes the fetch if that view is open too.
  const mitigationQuery = useQuery({
    queryKey: ["mitigation", steamAccountId, matchId],
    queryFn: () => fetchMatchMitigation(steamAccountId, matchId),
    staleTime: Infinity,
  });
  const healingQuery = useQuery({
    queryKey: ["healing", steamAccountId, matchId],
    queryFn: () => fetchMatchHealing(steamAccountId, matchId),
    staleTime: Infinity,
  });
  const effectsQuery = useQuery({
    queryKey: ["effects", steamAccountId, matchId],
    queryFn: () => fetchMatchEffects(steamAccountId, matchId),
    staleTime: Infinity,
  });

  const heroIds = useMemo(
    () => query.data?.rows.map((row) => row.heroId) ?? [],
    [query.data],
  );

  // Criterion 3: the two aggregates come from @dotacoach/core, called ONCE
  // per response — this component never re-derives them with a `.filter(`/
  // `.reduce(` over `windows`/`entries`.
  const mitigationCounts = useMemo(() => {
    if (mitigationQuery.data === undefined) return undefined;
    return new Map(
      countProtectionWindowsByHero(
        { entries: mitigationQuery.data.windows },
        heroIds,
      ).map((row) => [row.heroId, row.windows]),
    );
  }, [mitigationQuery.data, heroIds]);

  const healingGivenByHero = useMemo(() => {
    if (healingQuery.data === undefined) return undefined;
    // No aggregate function here on purpose: `summariseMatchHealing` already
    // aggregates per hero server-side, so `healingGiven` is read verbatim off
    // each row — a second aggregate over the same number is exactly the
    // duplication this column must not grow (this plan's own instruction).
    return new Map(
      healingQuery.data.heroes.map((hero) => [hero.heroId, hero.healingGiven]),
    );
  }, [healingQuery.data]);

  const durationsByHero = useMemo(() => {
    if (effectsQuery.data === undefined) return undefined;
    return new Map(
      sumControlDurationByHero(
        { entries: effectsQuery.data.entries, pairing: emptyPairingAudit() },
        heroIds,
      ).map((row) => [row.heroId, row]),
    );
  }, [effectsQuery.data, heroIds]);

  // Criterion 5: the label's presence reads the AGGREGATE row's own
  // `unverified` field (07-04's `sumControlDurationByHero` sets it `true`
  // when any summed entry carried it) — never the individual entries here,
  // and never a hardcoded literal.
  const anyUnverifiedDuration =
    durationsByHero !== undefined &&
    Array.from(durationsByHero.values()).some((row) => row.unverified);

  const columns = scoreboardColumns(
    t,
    steamAccountId,
    matchId,
    mitigationCounts,
    healingGivenByHero,
    durationsByHero,
  );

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
          {/* Criterion 5's label, reused from `EffectsSection.tsx` (the ONE
              place that owns its strings) rather than a second copy — this
              surface only decides WHEN to show it, never what it says. */}
          {anyUnverifiedDuration && <EffectsUnverifiedLabel />}
        </div>
      )}
    </>
  );
}
