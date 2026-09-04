import { ScoreboardSection } from "../components/ScoreboardSection";
import { useUiStrings } from "../i18n";

/**
 * «Табло» (Phase 7, D-07) — the FIRST view in the row: the Dota-client
 * parity floor, all ten players, two team blocks. Copies `MatchDamageView`'s
 * shape — a labelled section, a lead paragraph, the data section below it.
 */
export function MatchScoreboardView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  return (
    <section
      aria-label={t.regionScoreboardView}
      className="flex flex-col gap-4"
    >
      <p className="max-w-[66ch] text-copy-sm text-muted">
        {t.scoreboardViewLead}
      </p>
      <ScoreboardSection steamAccountId={steamAccountId} matchId={matchId} />
    </section>
  );
}
