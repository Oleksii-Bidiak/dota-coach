import { Card, SectionHeading } from "@dotacoach/ui";

import { DamageSection } from "../components/DamageSection";
import { useUiStrings } from "../i18n";

/**
 * The renamed match view (SPEC-0046, given its own address by SPEC-0061;
 * renamed from «Подробиці» by 01.5-06, D-20): who dealt how much over the
 * whole game — the same damage table. Its visible label is «Шкода», not
 * D-20's «Урон» — see `i18n.tsx`'s `viewDamage` for why (SPEC-0075's
 * glossary rule).
 *
 * It is a separate view rather than a section of the report because it answers
 * a different question — comparing heroes across a match is not the same thing
 * as understanding one moment, which is the timeline's job.
 */
export function MatchDamageView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  return (
    <section aria-label={t.regionDamageView} className="flex flex-col gap-4">
      <p className="max-w-[66ch] text-copy-sm text-muted">{t.damageViewLead}</p>
      <DamageSection steamAccountId={steamAccountId} matchId={matchId} />
      <DamageTypePlaceholder />
    </section>
  );
}

/**
 * The damage TYPE, drawn as a named hole rather than as data.
 *
 * `damageCategory` carries 382 distinct values and neither enum was decoded —
 * SPEC-0056 measured it and the founder closed it on «не називати». So the
 * column keeps its place and says `<не названо>`, which is the honest state: a
 * guess at physical / magical / pure would be a plausible invented fact, and
 * those are the ones that destroy trust rather than the obviously wrong ones.
 */
function DamageTypePlaceholder() {
  const t = useUiStrings();
  return (
    <Card>
      <SectionHeading level="sub">{t.damageTypeHeading}</SectionHeading>
      <p className="mt-1 font-mono text-copy-2xs text-dim">
        {t.damageTypeUnnamed}
      </p>
    </Card>
  );
}
