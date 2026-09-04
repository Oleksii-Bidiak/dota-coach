import { EffectMatrixSection } from "../components/EffectMatrixSection";
import { EffectsSection } from "../components/EffectsSection";
import { useUiStrings } from "../i18n";

/**
 * The match effects view (Phase 7, 07-08; Phase 7.1, 07.1-01). On
 * `MatchDamageView.tsx`'s shape: a labelled section, a lead paragraph, the
 * data sections below it.
 *
 * **The ability × hero matrix (07.1-01) is ADDED above the shipped
 * declared-vs-actual table, never swapped for it** — `EffectsSection` still
 * carries `1.5 D-12`'s declared-versus-actual comparison, which no criterion
 * of Phase 7.1 asks to remove.
 *
 * Criterion 5's visible verdict label ships inside both sections — each
 * reads the SAME `unverified` flag off the one shared `/effects` response,
 * see their own doc comments.
 */
export function MatchEffectsView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  return (
    <section aria-label={t.regionEffectsView} className="flex flex-col gap-4">
      <p className="max-w-[66ch] text-copy-sm text-muted">
        {t.effectsViewLead}
      </p>
      <EffectMatrixSection steamAccountId={steamAccountId} matchId={matchId} />
      <EffectsSection steamAccountId={steamAccountId} matchId={matchId} />
    </section>
  );
}
