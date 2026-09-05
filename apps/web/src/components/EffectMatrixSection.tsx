import { heroName } from "@dotacoach/core";
import { Card, Radio, SectionHeading } from "@dotacoach/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { fetchMatchEffects, type MatchEffectsResponse } from "../api";
import { useUiStrings } from "../i18n";
import { useMatchWindow } from "../match/MatchWindowContext";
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
 *
 * **D-07's window (07.1-04) diverges this section's query key from
 * `EffectsSection`'s the moment a window is active.** The committed window —
 * and ONLY the committed window — is appended after the shipped members, on
 * `useMatchReport.ts`'s own precedent of a query key carrying more than two
 * identity args. Untouched (no window yet), the key is byte-identical to the
 * shipped one and the two sections keep sharing a single fetch; once
 * touched, `matrix` legitimately needs different data than `entries` (which
 * stays whole-match, per `effectsService.ts`'s own doc comment) — sharing a
 * cache entry across two different questions would be the exact defect this
 * phase exists to end. `placeholderData: keepPreviousData` shows the
 * previous window's numbers while the new ones load, never a blank table.
 */
export function EffectMatrixSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const { committedWindow } = useMatchWindow();
  const query = useQuery({
    queryKey:
      committedWindow === undefined
        ? (["effects", steamAccountId, matchId] as const)
        : ([
            "effects",
            steamAccountId,
            matchId,
            committedWindow.fromSeconds,
            committedWindow.toSeconds,
          ] as const),
    queryFn: () => fetchMatchEffects(steamAccountId, matchId, committedWindow),
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });

  if (query.isPending || query.isError) return null;
  return (
    <EffectMatrixSectionBody
      data={query.data}
      wholeMatch={committedWindow === undefined}
    />
  );
}

export function EffectMatrixSectionBody({
  data,
  wholeMatch = true,
}: {
  data: MatchEffectsResponse;
  /** Absent/`true` for the untouched, unwindowed case — 07.1-04, D-07. */
  wholeMatch?: boolean;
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
              expandLabel: t.abilityMatrixExpandLabel,
              breakdownLabel: t.abilityMatrixBreakdownLabel,
              sharePercent: t.abilityMatrixSharePercentValue,
            }}
          />
          {/* D-06's three named holes, directly under the blocks — visible
              lines carrying their own numerator AND the shared population
              (07.1-03). Present whether or not `rows` is empty: an empty
              matrix still states its denominators. Neutral text, never a
              tone: these are coverage statements, not verdicts. */}
          <div className="mt-3 flex flex-col gap-1">
            <p className="font-mono text-copy-3xs text-dim">
              {t.abilityMatrixUnnamedCoverageLine(
                data.matrix.unnamed,
                wholeMatch,
              )}
            </p>
            <p className="font-mono text-copy-3xs text-dim">
              {t.abilityMatrixIllusionCoverageLine(
                data.matrix.illusion,
                wholeMatch,
              )}
            </p>
            <p className="font-mono text-copy-3xs text-dim">
              {t.abilityMatrixNoSourceCoverageLine(
                data.matrix.noSource,
                wholeMatch,
              )}
            </p>
            {/* D-05's refusal to claim polarity, with the measurement that
                makes it honest — the payload's own typedFlag pair, never a
                hardcoded string. */}
            <p className="font-mono text-copy-3xs text-dim">
              {t.abilityMatrixPolarityRefusal(
                data.matrix.typedFlag,
                wholeMatch,
              )}
            </p>
          </div>
        </>
      )}
      {anyUnverified && <EffectsUnverifiedLabel />}
    </section>
  );
}
