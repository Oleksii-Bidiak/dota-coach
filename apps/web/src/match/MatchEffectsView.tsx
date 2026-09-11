import { EffectMatrixSection } from "../components/EffectMatrixSection";
import { useUiStrings } from "../i18n";

/**
 * The match effects view (Phase 7, 07-08; Phase 7.1, 07.1-01).
 *
 * **`EffectsSection` — «Ефекти: тривалості контролю, заявлено проти
 * фактичного» — is GONE from this view (founder, 2026-09-10: «я раніше
 * просив прибрати це»).** It carried `1.5 D-12`'s declared-versus-actual
 * comparison, and this file's own comment used to defend keeping it on the
 * grounds that «no criterion of Phase 7.1 asks to remove it» — which was
 * true and beside the point: the founder had asked, and a criterion is not
 * the only thing that can settle what a screen shows. The section itself is
 * not deleted; it is simply no longer mounted here, so nothing that reads it
 * elsewhere breaks and reviving it is one line.
 *
 * That leaves ONE section on this view — the ability × hero matrix — which
 * is also why the window slider now lives inside it (07.1-06.7): the window
 * only ever filtered `matrix`, never `entries`, so a page-wide slider above
 * both was implying a scope it did not have.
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
    </section>
  );
}
