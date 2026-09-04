import {
  Card,
  DataTable,
  SectionHeading,
  type DataColumn,
} from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { fetchMatchRecord, type MatchRecordRow } from "../api";
import { useUiStrings, type UiStrings } from "../i18n";

/**
 * Valve's four scores (Phase 7, D-18), in their OWN block — `farmScore`,
 * `fightScore`, `pushScore`, `supportScore` never mix into the scoreboard as
 * columns, because they are Valve's own opinion with an undocumented
 * formula, not our judgement. Drawn on `DamageTypePlaceholder`'s wrapper
 * shape (`MatchDamageView.tsx`): a `Card`, a `SectionHeading level="sub"`, a
 * labelled note, then a table.
 *
 * The founder's own reason for the block, verbatim (D-18, 2026-09-03):
 * «наразі просто цікаво, що це вхагалі за метрика така. можливо для демо
 * просто окремо це показувати» — so the block exists to let him LOOK at the
 * metric, and the note must not read as advice
 * (`.claude/rules/analysis-quality.md`'s «урок або мовчання» governs advice;
 * this is a labelled table making no claim, `1.5 D-06`'s same defence).
 *
 * Shares `ScoreboardSection`'s exact query key so TanStack Query dedupes the
 * fetch — both sections read the SAME `/record` response, never a second
 * network call.
 */

function valveScoreColumns(t: UiStrings): DataColumn<MatchRecordRow>[] {
  const optionalNumeric = (
    key: string,
    label: string,
    read: (row: MatchRecordRow) => number | undefined,
  ): DataColumn<MatchRecordRow> => ({
    key,
    label,
    mono: true,
    align: "right",
    render: (row) => {
      const v = read(row);
      return v === undefined ? "—" : v.toLocaleString();
    },
  });

  return [
    {
      key: "hero",
      label: t.scoreboardHeroColumnLabel,
      render: (row) => row.heroName,
    },
    optionalNumeric("farmScore", t.valveFarmScoreLabel, (row) => row.farmScore),
    optionalNumeric(
      "fightScore",
      t.valveFightScoreLabel,
      (row) => row.fightScore,
    ),
    optionalNumeric("pushScore", t.valvePushScoreLabel, (row) => row.pushScore),
    optionalNumeric(
      "supportScore",
      t.valveSupportScoreLabel,
      (row) => row.supportScore,
    ),
  ];
}

export function CountersSection({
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
    staleTime: Infinity,
  });

  // `ScoreboardSection` already renders the loading/error states for this
  // same query — nothing to add here until it succeeds.
  if (!query.isSuccess) return null;

  const columns = valveScoreColumns(t);

  return (
    <Card>
      <SectionHeading level="sub">{t.valveScoresHeading}</SectionHeading>
      <p className="mt-1 font-mono text-copy-2xs text-dim">
        {t.valveScoresNote}
      </p>
      {/* D-25's floor: every wide table scrolls inside its own
          overflow-x-auto container, never the page body. */}
      <div className="mt-3 overflow-x-auto">
        <div className="min-w-[640px]">
          <DataTable
            label={t.valveScoresHeading}
            columns={columns}
            rows={query.data.rows}
            rowKey={(row) => String(row.heroId)}
            empty={t.scoreboardNoRecord}
          />
        </div>
      </div>
    </Card>
  );
}
