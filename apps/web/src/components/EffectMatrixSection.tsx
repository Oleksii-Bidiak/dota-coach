import { heroName } from "@dotacoach/core";
import { Card, Radio, SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { fetchMatchEffects, type MatchEffectsResponse } from "../api";
import { useUiStrings } from "../i18n";
import {
  AbilityMatrixTable,
  type AbilityMatrixMode,
} from "./AbilityMatrixTable";
import { EffectsUnverifiedLabel } from "./EffectsSection";

const MODE_GROUP_NAME = "ability-matrix-mode";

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
 *
 * **D-02's duration/count toggle lives here, as local state, never in the
 * query key.** Both readings are already on `data.matrix` — `AbilityMatrixCell`
 * carries `count` AND `totalSeconds` — so flipping the toggle is pure
 * presentation: it re-renders `AbilityMatrixTable` with the same `rows`, never
 * refetches and never invalidates anything.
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
  const [mode, setMode] = useState<AbilityMatrixMode>("duration");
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
        <>
          {/* D-02: one control governs all three blocks below — never a
              per-block toggle, which would be three places to read a
              different answer from. */}
          <fieldset className="mt-3 flex flex-wrap items-center gap-4">
            <legend className="text-copy-sm text-body">
              {t.abilityMatrixModeLabel}
            </legend>
            <Radio
              name={MODE_GROUP_NAME}
              value="duration"
              label={t.abilityMatrixModeDuration}
              checked={mode === "duration"}
              onChange={() => setMode("duration")}
            />
            <Radio
              name={MODE_GROUP_NAME}
              value="count"
              label={t.abilityMatrixModeCount}
              checked={mode === "count"}
              onChange={() => setMode("count")}
            />
          </fieldset>
          <AbilityMatrixTable
            rows={data.matrix.rows}
            heroIds={data.matrix.heroIds}
            mode={mode}
            labels={{
              ability: t.abilityMatrixAbilityColumnLabel,
              total: t.abilityMatrixTotalColumnLabel,
              self: t.abilityMatrixSelfHeading,
              ally: t.abilityMatrixAllyHeading,
              enemy: t.abilityMatrixEnemyHeading,
              empty: t.abilityMatrixEmpty,
              heroName,
              seconds: t.effectsSecondsValue,
              count: t.abilityMatrixCountValue,
            }}
          />
          {/* D-06's three named holes, directly under the blocks — visible
              lines carrying their own numerator AND the shared population
              (07.1-03). Present whether or not `rows` is empty: an empty
              matrix still states its denominators. Neutral text, never a
              tone: these are coverage statements, not verdicts. */}
          <div className="mt-3 flex flex-col gap-1">
            <p className="font-mono text-copy-3xs text-dim">
              {t.abilityMatrixUnnamedCoverageLine(data.matrix.unnamed)}
            </p>
            <p className="font-mono text-copy-3xs text-dim">
              {t.abilityMatrixIllusionCoverageLine(data.matrix.illusion)}
            </p>
            <p className="font-mono text-copy-3xs text-dim">
              {t.abilityMatrixNoSourceCoverageLine(data.matrix.noSource)}
            </p>
            {/* D-05's refusal to claim polarity, with the measurement that
                makes it honest — the payload's own typedFlag pair, never a
                hardcoded string. */}
            <p className="font-mono text-copy-3xs text-dim">
              {t.abilityMatrixPolarityRefusal(data.matrix.typedFlag)}
            </p>
          </div>
        </>
      )}
      {anyUnverified && <EffectsUnverifiedLabel />}
    </section>
  );
}
