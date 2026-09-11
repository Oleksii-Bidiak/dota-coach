import { HealingMatrixSection } from "../components/HealingMatrixSection";
import {
  HealingSection,
  useMatchHealingQuery,
} from "../components/HealingSection";
import { useUiStrings } from "../i18n";
import { useMatchWindow } from "./MatchWindowContext";

/**
 * The match healing view (Phase 7, 07-08) — who healed whom. On
 * `MatchDamageView.tsx`'s shape: a labelled section, a lead paragraph, the
 * data below it.
 *
 * **Since 07.1-08 it carries the matrix ABOVE the per-hero table, off ONE
 * query** — the arrangement «Шкода» settled. This is the view the phase was
 * named for: the founder read the shipped «Дано хілу» column as «дровка не
 * хілить», and a row that names the ability, the healer and the healed has
 * no direction left to guess at.
 */
export function MatchHealingView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  const { committedWindow } = useMatchWindow();
  const query = useMatchHealingQuery(steamAccountId, matchId);
  return (
    <section aria-label={t.regionHealingView} className="flex flex-col gap-4">
      <p className="max-w-[66ch] text-copy-sm text-muted">
        {t.healingViewLead}
      </p>
      {query.isPending || query.isError ? null : (
        <HealingMatrixSection
          data={query.data}
          wholeMatch={committedWindow === undefined}
        />
      )}
      <HealingSection steamAccountId={steamAccountId} matchId={matchId} />
    </section>
  );
}
