import { heroName } from "@dotacoach/core";
import { Card, SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { fetchMatchEffects, type MatchEffectsResponse } from "../api";
import { useUiStrings } from "../i18n";
import { AbilityMatrixTable } from "./AbilityMatrixTable";
import { EffectsUnverifiedLabel } from "./EffectsSection";

/**
 * The ability × hero matrix section (Phase 7.1, 07.1-01) — the exemplar
 * D-01/D-04/D-05/D-06 describe, rendered ABOVE `EffectsSection`'s own
 * declared-vs-actual table in `MatchEffectsView.tsx`.
 *
 * **Rides the SHIPPED `/effects` response and query key.** `matrix` sits on
 * `MatchEffectsResponse` beside `entries` (`effectsService.ts`'s own doc
 * comment: one narrow `modifiers` read serves both), so this section and
 * `EffectsSection` share ONE fetch via `["effects", steamAccountId,
 * matchId]` — TanStack dedupes, Postgres is read once.
 *
 * On `EffectsSection.tsx`'s own fetch/body split: `EffectMatrixSection`
 * fetches, `EffectMatrixSectionBody` renders and is testable from a fixture
 * with no network mock.
 */
export function EffectMatrixSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const query = useQuery({
    queryKey: ["effects", steamAccountId, matchId],
    queryFn: () => fetchMatchEffects(steamAccountId, matchId),
    staleTime: Infinity,
  });

  if (query.isPending || query.isError) return null;
  return <EffectMatrixSectionBody data={query.data} />;
}

export function EffectMatrixSectionBody({
  data,
}: {
  data: MatchEffectsResponse;
}) {
  const t = useUiStrings();
  // Criterion 5's label reads the SAME flag `EffectsSection.tsx` reads off
  // this response — never re-derived from the matrix's own rows, so the
  // day a referee lands and core flips one constant, both surfaces stop
  // carrying the label with no second web edit.
  const anyUnverified = data.entries.some((entry) => entry.unverified);

  return (
    <section aria-label={t.abilityMatrixHeading} className="mt-6">
      <SectionHeading>{t.abilityMatrixHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        <Card>
          <p className="text-sm text-muted">{t.abilityMatrixNoStream}</p>
        </Card>
      ) : (
        <AbilityMatrixTable
          rows={data.matrix.rows}
          heroIds={data.matrix.heroIds}
          labels={{
            ability: t.abilityMatrixAbilityColumnLabel,
            total: t.abilityMatrixTotalColumnLabel,
            self: t.abilityMatrixSelfHeading,
            ally: t.abilityMatrixAllyHeading,
            enemy: t.abilityMatrixEnemyHeading,
            empty: t.abilityMatrixEmpty,
            heroName,
            seconds: t.effectsSecondsValue,
          }}
        />
      )}
      {anyUnverified && <EffectsUnverifiedLabel />}
    </section>
  );
}
