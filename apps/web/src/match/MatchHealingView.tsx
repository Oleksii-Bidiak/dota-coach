import { HealingSection } from "../components/HealingSection";
import { useUiStrings } from "../i18n";

/**
 * The match healing view (Phase 7, 07-08) — who healed whom, over the whole
 * game. On `MatchDamageView.tsx`'s shape: a labelled section, a lead
 * paragraph, the data section below it.
 */
export function MatchHealingView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  return (
    <section aria-label={t.regionHealingView} className="flex flex-col gap-4">
      <p className="max-w-[66ch] text-copy-sm text-muted">
        {t.healingViewLead}
      </p>
      <HealingSection steamAccountId={steamAccountId} matchId={matchId} />
    </section>
  );
}
