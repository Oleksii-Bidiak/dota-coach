import { EffectsSection } from "../components/EffectsSection";
import { useUiStrings } from "../i18n";

/**
 * The match effects view (Phase 7, 07-08) — declared-vs-actual control
 * durations, hero→hero, for both teams (`1.5 D-10`/`D-12`/`D-14`). On
 * `MatchDamageView.tsx`'s shape: a labelled section, a lead paragraph, the
 * data section below it.
 *
 * Criterion 5's visible verdict label ships inside `EffectsSection` itself —
 * see that component's own doc comment. This wrapper adds nothing to that
 * boundary; it only gives the finder its own address.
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
      <EffectsSection steamAccountId={steamAccountId} matchId={matchId} />
    </section>
  );
}
