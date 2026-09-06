import { heroName, type AbilityMatrixLensDirection } from "@dotacoach/core";
import {
  Card,
  HeroSelectRail,
  Radio,
  RelationValue,
  SectionHeading,
} from "@dotacoach/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  fetchMatchEffects,
  type CasterRelation,
  type EffectsRosterEntry,
  type MatchEffectsResponse,
} from "../api";
import { useUiStrings } from "../i18n";
import { useMatchWindow } from "../match/MatchWindowContext";
import { useReportLayout } from "../useReportLayout";
import { AbilityMatrixCards } from "./AbilityMatrixCards";
import {
  AbilityMatrixTable,
  type AbilityMatrixLabels,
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

/**
 * One key of the colour legend (07.1-06.6) — a swatch in the relation's own
 * ink beside the relation's own words, replacing the sentence «Зелений: … /
 * … Червоний: …».
 *
 * The swatch goes through `RelationValue`, not through a class of this
 * file's own: `packages/ui` owns which ink a relation speaks in, and a
 * caller that could pick its own hex is how two greens end up different
 * greens. The visible text is the relation's heading; the value slot carries
 * a block glyph that is the swatch itself, so the key and the cells it
 * explains are painted by one component.
 */
function RelationKey({
  relation,
  text,
}: {
  relation: CasterRelation;
  text: string;
}) {
  return (
    <span className="flex items-center gap-2 text-copy-xs text-dim">
      <span aria-hidden="true" className="text-copy-2xs">
        <RelationValue relation={relation} valueLabel="■" relationLabel="" />
      </span>
      {text}
    </span>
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
  // The ONE viewport read in this workspace (`useReportLayout.ts`) — the
  // table and the cards are two shapes of one lens, and which one a reader
  // gets is the only thing the screen width decides.
  const layout = useReportLayout();

  // Built once and handed to whichever shape renders — the phone and the
  // desktop must never disagree about a label, a formatter or a unit.
  const matrixLabels: AbilityMatrixLabels = {
    ability: t.abilityMatrixAbilityColumnLabel,
    total: t.abilityMatrixTotalColumnLabel,
    self: relationHeadings.self,
    ally: relationHeadings.ally,
    enemy: relationHeadings.enemy,
    // 07.1-06.5 Task 3 — the direction is resolved HERE (this section
    // already knows it), so the matrix only ever needs to know which hero
    // was empty.
    lensEmpty: (selectedHeroName) =>
      t.abilityMatrixLensEmpty(
        selectedHeroName,
        direction === "as-caster"
          ? t.abilityMatrixDirectionAsCaster
          : t.abilityMatrixDirectionAsBearer,
      ),
    heroName,
    // 07.1-06.3 Task 3 — the matrix's OWN one-decimal formatter, never
    // effectsSecondsValue: EffectsSection's declared-vs-actual table and
    // ScoreboardSection both still read effectsSecondsValue unchanged; only
    // the matrix moved, on the founder's own scoping (ruling 2026-09-05
    // item 5). Since 07.1-06.6 it prints the figure alone — the unit is
    // stated once, above, and spoken per cell through the two *Unit labels.
    seconds: t.abilityMatrixDurationValue,
    count: t.abilityMatrixCountValue,
    durationUnit: t.abilityMatrixDurationUnit,
    countUnit: t.abilityMatrixCountUnit,
    expandLabel: t.abilityMatrixExpandLabel,
    breakdownLabel: t.abilityMatrixBreakdownLabel,
    sharePercent: t.abilityMatrixSharePercentValue,
    casterLabel: t.abilityMatrixCasterLabel,
    tableName: t.abilityMatrixTableName,
  };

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
          {/* 07.1-06.6 (founder ruling 2026-09-06) — the selector runs ABOVE
              the table instead of beside it. Measured the same day: the
              280px sidebar cost more than four hero columns, and handing it
              back is what lets all ten fit 1016px at 1280 with no scrollbar
              at all. */}
          <div className="mt-3 flex flex-col gap-4">
            <HeroSelectRail
              name={HERO_SELECT_GROUP_NAME}
              label={t.abilityMatrixHeroSelectLabel}
              radiantHeading={t.abilityMatrixRadiantHeading}
              direHeading={t.abilityMatrixDireHeading}
              orientation="row"
              entries={data.roster.map((entry) => ({
                heroId: entry.heroId,
                name: heroName(entry.heroId),
                isRadiant: entry.isRadiant,
                portrait: <HeroPortrait heroId={entry.heroId} />,
              }))}
              selectedHeroId={heroId}
              onSelect={setSelectedHeroId}
            />
            {/* min-w-0 so the horizontal rail this side owns (the table's
                own overflow-x-auto, inside AbilityMatrixTable) scrolls
                instead of pushing the whole layout wide. */}
            <div className="min-w-0">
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
              {/* 07.1-06.6 — the sentence this phase is named for: WHO the
                  grid is about, in WHICH direction, and in WHAT unit. It
                  carries the unit the cells stopped painting and the caster
                  the rows stopped spelling out, and it is the reason both
                  could leave the grid without anything being lost. */}
              <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="text-lead text-hi">
                  {t.abilityMatrixSubject(
                    heroName(heroId),
                    direction === "as-caster"
                      ? t.abilityMatrixDirectionAsCaster
                      : t.abilityMatrixDirectionAsBearer,
                  )}
                </p>
                <p className="font-mono text-label tracking-label text-dim uppercase">
                  {mode === "duration"
                    ? t.abilityMatrixDurationCaption
                    : t.abilityMatrixCountCaption}
                </p>
              </div>
              {/* The relation, as two colour keys rather than a sentence —
                  composed from the SAME three heading strings every cell's
                  own accessible name reads. One vocabulary, never two. */}
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
                <RelationKey
                  relation="self"
                  text={t.abilityMatrixFriendlyKey(
                    relationHeadings.self,
                    relationHeadings.ally,
                  )}
                />
                <RelationKey relation="enemy" text={relationHeadings.enemy} />
              </div>
              <div className="mt-3">
                {layout === "phone" ? (
                  <AbilityMatrixCards
                    rows={data.matrix.rows}
                    heroIds={data.matrix.heroIds}
                    mode={mode}
                    lens={{ heroId, direction }}
                    labels={matrixLabels}
                  />
                ) : (
                  <AbilityMatrixTable
                    rows={data.matrix.rows}
                    heroIds={data.matrix.heroIds}
                    mode={mode}
                    lens={{ heroId, direction }}
                    labels={matrixLabels}
                  />
                )}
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
