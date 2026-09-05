import { heroName, type AbilityMatrixLensDirection } from "@dotacoach/core";
import { Card, HeroSelectRail, Radio, SectionHeading } from "@dotacoach/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  fetchMatchEffects,
  type EffectsRosterEntry,
  type MatchEffectsResponse,
} from "../api";
import { useUiStrings } from "../i18n";
import { useMatchWindow } from "../match/MatchWindowContext";
import {
  AbilityMatrixTable,
  type AbilityMatrixMode,
} from "./AbilityMatrixTable";
import { EffectsUnverifiedLabel } from "./EffectsSection";
import { HeroPortrait } from "./HeroPortrait";

const MODE_GROUP_NAME = "ability-matrix-mode";
const DIRECTION_GROUP_NAME = "ability-matrix-direction";
const HERO_SELECT_GROUP_NAME = "ability-matrix-hero-select";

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
 * **07.1-06.2 Task 3 (founder ruling 2026-09-05) adds the hero selector and
 * the direction toggle, on the SAME rule.** Both live here as local state,
 * beside `mode`, and neither enters the query key: both readings are
 * already on `data.roster`/`data.matrix` (the selector reads a DEFAULT off
 * the response, never a filter — `effectsService.ts`'s own doc comment),
 * so switching hero or direction re-renders `AbilityMatrixTable` with a
 * different LENS over the same already-fetched rows, never a refetch.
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

/** The entry marked as the viewer's, else the first entry — undefined only when the roster itself is empty. */
function defaultHeroId(
  roster: readonly EffectsRosterEntry[],
): number | undefined {
  const viewerEntry = roster.find((entry) => entry.isViewer);
  return (viewerEntry ?? roster[0])?.heroId;
}

function MatrixCoverageLines({
  data,
  wholeMatch,
}: {
  data: MatchEffectsResponse;
  wholeMatch: boolean;
}) {
  const t = useUiStrings();
  return (
    // D-06's three named holes, directly under the blocks — visible lines
    // carrying their own numerator AND the shared population (07.1-03).
    // Present whether or not `rows` is empty: an empty matrix still states
    // its denominators. Neutral text, never a tone: these are coverage
    // statements, not verdicts. Rendered whether or not a roster exists
    // (07.1-06.2 Task 3) — the response's own denominators do not depend on
    // whether a selector could be built from it.
    <div className="mt-3 flex flex-col gap-1">
      <p className="font-mono text-copy-3xs text-dim">
        {t.abilityMatrixUnnamedCoverageLine(data.matrix.unnamed, wholeMatch)}
      </p>
      <p className="font-mono text-copy-3xs text-dim">
        {t.abilityMatrixIllusionCoverageLine(data.matrix.illusion, wholeMatch)}
      </p>
      <p className="font-mono text-copy-3xs text-dim">
        {t.abilityMatrixNoSourceCoverageLine(data.matrix.noSource, wholeMatch)}
      </p>
      {/* D-05's refusal to claim polarity, with the measurement that makes
          it honest — the payload's own typedFlag pair, never a hardcoded
          string. */}
      <p className="font-mono text-copy-3xs text-dim">
        {t.abilityMatrixPolarityRefusal(data.matrix.typedFlag, wholeMatch)}
      </p>
    </div>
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
  // 07.1-06.2 Task 3 — lazily initialised from the roster: the entry marked
  // as the viewer's, else the first entry. A lazy initialiser is correct
  // here because `EffectMatrixSection` returns nothing until the query
  // resolves, so this body only ever mounts with a roster already in hand —
  // no effect is needed to sync it later, and the reader's own choice
  // survives a later window change exactly the way `mode` already does.
  const [selectedHeroId, setSelectedHeroId] = useState<number | undefined>(() =>
    defaultHeroId(data.roster),
  );
  // Starts on «he applied it» (founder ruling 2026-09-05).
  const [direction, setDirection] =
    useState<AbilityMatrixLensDirection>("as-caster");
  // Criterion 5's label reads the SAME flag `EffectsSection.tsx` reads off
  // this response — never re-derived from the matrix's own rows, so the
  // day a referee lands and core flips one constant, both surfaces stop
  // carrying the label with no second web edit.
  const anyUnverified = data.entries.some((entry) => entry.unverified);

  // The trio of relation headings the direction reads (07.1-06.2 Task 3;
  // no longer panel headings since 07.1-06.5's merge into one table) — no
  // new heading prop on `AbilityMatrixTable`, only a different choice of
  // which already-typed `self`/`ally`/`enemy` string to pass it. The same
  // trio now also feeds the table's per-cell qualifier and its legend.
  const relationHeadings =
    direction === "as-caster"
      ? {
          self: t.abilityMatrixSelfHeading,
          ally: t.abilityMatrixAllyHeading,
          enemy: t.abilityMatrixEnemyHeading,
        }
      : {
          self: t.abilityMatrixBearerSelfHeading,
          ally: t.abilityMatrixBearerAllyHeading,
          enemy: t.abilityMatrixBearerEnemyHeading,
        };

  const heroId = selectedHeroId ?? data.roster[0]?.heroId;

  return (
    <section aria-label={t.abilityMatrixHeading} className="mt-6">
      <SectionHeading>{t.abilityMatrixHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        <Card>
          <p className="text-sm text-muted">{t.abilityMatrixNoStream}</p>
        </Card>
      ) : heroId === undefined ? (
        // The response carries no roster at all (07.1-06.2 Task 3) — the
        // rail and the table have nothing to stand on; the coverage lines
        // still print, unchanged.
        <>
          <Card>
            <p className="text-sm text-muted">{t.abilityMatrixNoRoster}</p>
          </Card>
          <MatrixCoverageLines data={data} wholeMatch={wholeMatch} />
        </>
      ) : (
        <>
          <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="lg:w-[280px] lg:flex-none">
              <HeroSelectRail
                name={HERO_SELECT_GROUP_NAME}
                label={t.abilityMatrixHeroSelectLabel}
                radiantHeading={t.abilityMatrixRadiantHeading}
                direHeading={t.abilityMatrixDireHeading}
                entries={data.roster.map((entry) => ({
                  heroId: entry.heroId,
                  name: heroName(entry.heroId),
                  isRadiant: entry.isRadiant,
                  portrait: <HeroPortrait heroId={entry.heroId} />,
                }))}
                selectedHeroId={heroId}
                onSelect={setSelectedHeroId}
              />
            </div>
            {/* min-w-0 so the horizontal rail this side owns (the table's
                own overflow-x-auto, inside AbilityMatrixTable) scrolls
                instead of pushing the whole layout wide. */}
            <div className="min-w-0 flex-1">
              {/* D-02/direction: one row of controls governs every block
                  below — never a per-block toggle, which would be several
                  places to read a different answer from. */}
              <div className="flex flex-wrap items-center gap-6">
                <fieldset className="flex flex-wrap items-center gap-4">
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
                <fieldset className="flex flex-wrap items-center gap-4">
                  <legend className="text-copy-sm text-body">
                    {t.abilityMatrixDirectionLabel}
                  </legend>
                  <Radio
                    name={DIRECTION_GROUP_NAME}
                    value="as-caster"
                    label={t.abilityMatrixDirectionAsCaster}
                    checked={direction === "as-caster"}
                    onChange={() => setDirection("as-caster")}
                  />
                  <Radio
                    name={DIRECTION_GROUP_NAME}
                    value="as-bearer"
                    label={t.abilityMatrixDirectionAsBearer}
                    checked={direction === "as-bearer"}
                    onChange={() => setDirection("as-bearer")}
                  />
                </fieldset>
              </div>
              <div className="mt-3">
                <AbilityMatrixTable
                  rows={data.matrix.rows}
                  heroIds={data.matrix.heroIds}
                  mode={mode}
                  lens={{ heroId, direction }}
                  labels={{
                    ability: t.abilityMatrixAbilityColumnLabel,
                    total: t.abilityMatrixTotalColumnLabel,
                    self: relationHeadings.self,
                    ally: relationHeadings.ally,
                    enemy: relationHeadings.enemy,
                    // 07.1-06.5 Task 3 — the direction is resolved HERE
                    // (this section already knows it), so
                    // AbilityMatrixTable only ever needs to know which
                    // hero was empty.
                    lensEmpty: (selectedHeroName) =>
                      t.abilityMatrixLensEmpty(
                        selectedHeroName,
                        direction === "as-caster"
                          ? t.abilityMatrixDirectionAsCaster
                          : t.abilityMatrixDirectionAsBearer,
                      ),
                    heroName,
                    // 07.1-06.3 Task 3 — the matrix's OWN one-decimal
                    // formatter, never effectsSecondsValue: EffectsSection's
                    // declared-vs-actual table and ScoreboardSection both
                    // still read effectsSecondsValue unchanged; only the
                    // matrix moved, on the founder's own scoping (ruling
                    // 2026-09-05 item 5).
                    seconds: t.abilityMatrixDurationValue,
                    count: t.abilityMatrixCountValue,
                    expandLabel: t.abilityMatrixExpandLabel,
                    breakdownLabel: t.abilityMatrixBreakdownLabel,
                    sharePercent: t.abilityMatrixSharePercentValue,
                    casterLabel: t.abilityMatrixCasterLabel,
                    tableName: t.abilityMatrixTableName,
                    legend: t.abilityMatrixLegend,
                  }}
                />
              </div>
              <MatrixCoverageLines data={data} wholeMatch={wholeMatch} />
            </div>
          </div>
        </>
      )}
      {anyUnverified && <EffectsUnverifiedLabel />}
    </section>
  );
}
