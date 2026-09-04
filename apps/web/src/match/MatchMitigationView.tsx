import { MitigationSection } from "../components/MitigationSection";
import { useUiStrings } from "../i18n";

/**
 * The match mitigation view (Phase 7, 07-08) — protection windows per hero,
 * over the whole game. On `MatchDamageView.tsx`'s shape: a labelled section,
 * a lead paragraph, the data section below it.
 *
 * It is a separate view rather than a section of the report because it
 * answers a different question — protection windows across a whole match
 * are not the same thing as understanding one moment, which is the
 * timeline's job.
 */
export function MatchMitigationView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  return (
    <section
      aria-label={t.regionMitigationView}
      className="flex flex-col gap-4"
    >
      <p className="max-w-[66ch] text-copy-sm text-muted">
        {t.mitigationViewLead}
      </p>
      <MitigationSection steamAccountId={steamAccountId} matchId={matchId} />
    </section>
  );
}
