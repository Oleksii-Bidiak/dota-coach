import { Card, SectionHeading } from "@dotacoach/ui";

import { DamageMatrixSection } from "../components/DamageMatrixSection";
import {
  DamageSection,
  useMatchDamageQuery,
} from "../components/DamageSection";
import { useUiStrings } from "../i18n";
import { useMatchWindow } from "./MatchWindowContext";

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
 *
 * **Since 07.1-07 it carries the matrix ABOVE the per-hero table, off ONE
 * query.** Both read `useMatchDamageQuery` — one key, so TanStack serves one
 * request — rather than each writing a key of its own. The window is now on
 * this view (07.1-07 Task 5), and two hand-written keys that must agree is
 * two places for it to go missing from one of them; the visible result would
 * be a matrix and a total describing different stretches of the same game
 * with nothing on screen saying so.
 *
 * This view reads the query directly because `DamageMatrixSection` takes its
 * data as a prop — it is a sibling of the table, not a child of it, so
 * something above both has to hold the response.
 *
 * The table below the matrix is NOT redundant with it and is the reason the
 * matrix can be trusted: its totals are what a reader checks against their
 * own Dota client, and its «без атрибуції» line names the damage Valve
 * credits to nobody. The `<не названо>` card stays for the same reason —
 * the damage TYPE is a measured refusal (SPEC-0056), not an omission.
 */
export function MatchDamageView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  const { committedWindow } = useMatchWindow();
  const query = useMatchDamageQuery(steamAccountId, matchId);
  return (
    <section aria-label={t.regionDamageView} className="flex flex-col gap-4">
      <p className="max-w-[66ch] text-copy-sm text-muted">{t.damageViewLead}</p>
      {query.isPending || query.isError ? null : (
        <DamageMatrixSection
          data={query.data}
          wholeMatch={committedWindow === undefined}
        />
      )}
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
