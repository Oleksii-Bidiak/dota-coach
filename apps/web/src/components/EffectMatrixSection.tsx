import { heroName, type AbilityMatrixLensDirection } from "@dotacoach/core";
import {
  Card,
  HeroSelectRail,
  Radio,
  RelationValue,
  SectionHeading,
  StickyBand,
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
import { MatchWindowSlider } from "../match/MatchWindowSlider";
import { useReportLayout } from "../useReportLayout";
import { AbilityMatrixCards } from "./AbilityMatrixCards";
import { AbilityMatrixStatBand } from "./AbilityMatrixStatBand";
import {
  AbilityMatrixTable,
  type AbilityMatrixLabels,
  type AbilityMatrixPanel,
  type AbilityMatrixMode,
} from "./AbilityMatrixTable";
import { EffectsUnverifiedLabel } from "./EffectsSection";
import { HeroPortrait } from "./HeroPortrait";

const MODE_GROUP_NAME = "ability-matrix-mode";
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
 * **07.1-06.2 Task 3 (founder ruling 2026-09-05) added the hero selector and
 * a direction toggle, on the SAME rule; 07.1-06.7 DELETED the toggle.** Both
 * directions are on screen at once now, in three stacked panels, so there is
 * nothing left to flip and `direction` is a property of a panel rather than
 * state. The selector survives and keeps the rule: it lives here as local
 * state beside `mode`, and neither enters the query key — every reading is
 * already on `data.roster`/`data.matrix` (the selector reads a DEFAULT off
 * the response, never a filter — `effectsService.ts`'s own doc comment), so
 * switching hero re-renders the panels with a different LENS over the same
 * already-fetched rows, never a refetch.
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

/**
 * One panel's colour keys — and only when the panel actually MIXES the two
 * inks (07.1-06.7).
 *
 * Until the panels split there was one legend per screen, because one merged
 * table held every relation at once. Now «наклав на ворогів» is red
 * throughout and «наклав на себе і своїх» is green throughout: a swatch
 * under either of those headings restates the heading a line above it, which
 * is a second vocabulary for a fact the reader already has. «На нього
 * наклали» is the one panel where the caster varies, so it is the one panel
 * where the colour carries information — and it is the only one that draws a
 * key.
 *
 * The words are still the panel's OWN heading strings, the same ones each
 * cell's accessible name reads. One vocabulary, never two.
 */
function PanelRelationKeys({
  relations,
  headings,
  friendlyKey,
}: {
  relations: readonly CasterRelation[];
  headings: { self: string; ally: string; enemy: string };
  friendlyKey: (selfHeading: string, allyHeading: string) => string;
}) {
  const hasSelf = relations.includes("self");
  const hasAlly = relations.includes("ally");
  const hasEnemy = relations.includes("enemy");
  if (!(hasSelf || hasAlly) || !hasEnemy) return null;
  const friendlyText =
    hasSelf && hasAlly
      ? friendlyKey(headings.self, headings.ally)
      : hasSelf
        ? headings.self
        : headings.ally;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
      <RelationKey relation="ally" text={friendlyText} />
      <RelationKey relation="enemy" text={headings.enemy} />
    </div>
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
  // Criterion 5's label reads the SAME flag `EffectsSection.tsx` reads off
  // this response — never re-derived from the matrix's own rows, so the
  // day a referee lands and core flips one constant, both surfaces stop
  // carrying the label with no second web edit.
  const anyUnverified = data.entries.some((entry) => entry.unverified);

  // The trio of relation headings ONE panel's cells speak in (07.1-06.2 Task
  // 3). Until 07.1-06.7 there was one trio per screen, because one direction
  // toggle governed one merged table; now the direction is a property of the
  // panel, so the trio is too — no new heading prop on `AbilityMatrixTable`,
  // only a different choice of which already-typed `self`/`ally`/`enemy`
  // string to pass it.
  const headingsFor = (panelDirection: AbilityMatrixLensDirection) =>
    panelDirection === "as-caster"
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

  /**
   * The three panels (07.1-06.7). Each carries its own relation SCOPE, its own
   * hero columns and its own direction; the lens does the filtering, so this
   * file never decides what «ally» means — `casterRelation` already did, once,
   * at build time, and every cell's colour and words come back from that one
   * classification via `abilityMatrixCellAt`.
   *
   * **What is decided here is narrower: which COLUMN a hero gets, not what a
   * cell means.** The split reads `isRadiant` off the same roster the hero
   * rail renders, so a column can never disagree with the portrait above it.
   *
   * It is worth naming that these are two different SOURCES, because the
   * comment this replaces implied one: `roster.isRadiant` comes from
   * `match.players` — STRATZ vendor data (`effectsService.ts`) — while
   * `casterRelation` reads `sourceTeam`/`bearerTeam` off the replay-parsed
   * modifier stream (`effectMatrix.ts`). They answer the same question from
   * two banks. If they ever disagreed for one hero the failure is visible
   * rather than silent: his column would sit under the wrong panel heading
   * while every populated cell in it still carried the correct relation's
   * ink and the correct relation's words — a contradiction a reader can see,
   * not a number quietly counted on the wrong side. Nothing asserts the
   * agreement today; if it is ever worth asserting, the place is the API
   * boundary that already builds `roster` and `heroIds` from one `.map()`.
   */
  const ownSide = data.roster.find(
    (entry) => entry.heroId === heroId,
  )?.isRadiant;
  const friendlyHeroIds = data.matrix.heroIds.filter((id) =>
    ownSide === undefined
      ? false
      : data.roster.find((entry) => entry.heroId === id)?.isRadiant === ownSide,
  );
  // A hero with no roster entry falls here. Unreachable today —
  // `effectsService.ts` builds `roster` and `heroIds` from the same
  // `match.players.map()`, so every id has an entry by construction — and
  // deliberately not defended past that: an extra branch guarding an
  // invariant the producer already holds is a second place to keep true.
  const enemyHeroIds = data.matrix.heroIds.filter(
    (id) => !friendlyHeroIds.includes(id),
  );
  const matrixPanels: readonly (AbilityMatrixPanel & {
    direction: AbilityMatrixLensDirection;
  })[] = [
    {
      heading: t.abilityMatrixPanelEnemies,
      relations: ["enemy"],
      shape: "grid",
      columnHeroIds: enemyHeroIds,
      // The rail above already fixed him — repeating his portrait on every
      // row said nothing (founder, 2026-09-10).
      showCaster: false,
      direction: "as-caster",
    },
    {
      heading: t.abilityMatrixPanelFriendly,
      relations: ["self", "ally"],
      shape: "grid",
      columnHeroIds: friendlyHeroIds,
      showCaster: false,
      direction: "as-caster",
    },
    {
      heading: t.abilityMatrixPanelReceived,
      // `self` is deliberately absent: his own casts on himself are the
      // panel above, and the same fact must not appear twice on one screen.
      relations: ["ally", "enemy"],
      // No hero columns — the bearer is the lens, the CASTER is what varies,
      // so this panel is a list and its rows keep the caster's portrait.
      shape: "list",
      showCaster: true,
      direction: "as-bearer",
    },
  ];
  // The ONE viewport read in this workspace (`useReportLayout.ts`) — the
  // table and the cards are two shapes of one lens, and which one a reader
  // gets is the only thing the screen width decides.
  const layout = useReportLayout();

  // Built per panel and handed to whichever shape renders — the phone and
  // the desktop must never disagree about a label, a formatter or a unit,
  // and two panels must never disagree about which words a relation speaks
  // in. Everything below the headings is identical between panels; only the
  // trio and the empty sentence read the panel.
  const labelsFor = (
    panel: AbilityMatrixPanel & { direction: AbilityMatrixLensDirection },
  ): AbilityMatrixLabels => ({
    ability: t.abilityMatrixAbilityColumnLabel,
    total: t.abilityMatrixTotalColumnLabel,
    ...headingsFor(panel.direction),
    // 07.1-06.7 — the empty sentence names the PANEL, not the direction:
    // two of the three panels share a direction, so «у цьому напрямку» no
    // longer told a reader which of the three was the empty one.
    lensEmpty: (selectedHeroName) =>
      t.abilityMatrixLensEmpty(selectedHeroName, panel.heading),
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
    secondsColumn: t.abilityMatrixSecondsColumn,
    countColumn: t.abilityMatrixCountColumn,
    breakdownTargetColumn: t.abilityMatrixBreakdownTargetColumn,
    shareColumn: t.abilityMatrixShareColumn,
    sharePercent: t.abilityMatrixSharePercentValue,
    casterLabel: t.abilityMatrixCasterLabel,
  });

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
          {/* ONE pinned band, and the founder's own ask of 2026-09-10 —
              «лінза, вікно липкими, щоб при скролі лишались на виду».
              Everything a reader USES while reading the panels is in it, and
              it has to be ONE band rather than three: two `position: sticky`
              rows at the same offset in one scroll context land on top of
              each other, and stacking them without a hand-measured `top`
              constant is not something CSS offers. The view TABS are the one
              thing not in it — they live in `AppShell`, above this page's
              children, and pulling them down here would undo SPEC-0060's own
              structure. */}
          {/* `dc-grain` on the band as well as on the app (07.1-06.7): the
              band has to be opaque or the tables scroll through it, and a
              flat `bg-void` patch inside a grained page reads as a lighter
              box floating on top rather than as the page's own edge. The
              approved canvas draws no box — only a hairline. */}
          <StickyBand className="dc-grain">
            <div className="flex flex-col gap-2.5 py-2.5">
              {/* 07.1-06.6 (founder ruling 2026-09-06) — the selector runs
                  ABOVE the table instead of beside it. Measured the same day:
                  the 280px sidebar cost more than four hero columns, and
                  handing it back is what lets all ten fit 1016px at 1280 with
                  no scrollbar at all.

                  COMPACT since 07.1-06.7 (founder, on the live screen:
                  «верстка не відповідає заявленому в артефакті»): the
                  approved canvas draws «Лінза» as ten portraits on one line,
                  not ten rows of square-plus-portrait-plus-name. A band that
                  has to stay on screen cannot spend ten lines on the control
                  a reader touches least often. */}
              <HeroSelectRail
                name={HERO_SELECT_GROUP_NAME}
                label={t.abilityMatrixHeroSelectLabel}
                radiantHeading={t.abilityMatrixRadiantHeading}
                direHeading={t.abilityMatrixDireHeading}
                orientation="row"
                density="compact"
                entries={data.roster.map((entry) => ({
                  heroId: entry.heroId,
                  name: heroName(entry.heroId),
                  isRadiant: entry.isRadiant,
                  portrait: <HeroPortrait heroId={entry.heroId} />,
                }))}
                selectedHeroId={heroId}
                onSelect={setSelectedHeroId}
              />
              {/* The window and the unit on ONE line, as the canvas draws
                  them. D-07's window control moved INTO this band
                  (07.1-06.7); the window itself stays page-wide state in
                  `MatchWindowContext`, so nothing about "pick once and every
                  view answers" changes — only where the handles are painted,
                  beside the lens they are read with. It is also the more
                  honest position: `effectsService.ts` windows `matrix` and
                  leaves `entries` whole-match, so a slider floating above
                  both sections implied it governed a table it does not.

                  D-02: one control governs every panel below — never a
                  per-panel toggle, which would be several places to read a
                  different answer from. */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <div className="min-w-[280px] flex-1">
                  <MatchWindowSlider />
                </div>
                <fieldset className="flex flex-wrap items-center gap-4">
                  <legend className="sr-only">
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
              </div>
            </div>
          </StickyBand>
          <div className="mt-3 flex flex-col gap-4">
            {/* min-w-0 so the horizontal rail this side owns (the table's
                own overflow-x-auto, inside AbilityMatrixTable) scrolls
                instead of pushing the whole layout wide. */}
            <div className="min-w-0">
              {/* 07.1-06.6 — the sentence this phase is named for: WHO the
                  grid is about and in WHAT unit. It carries the unit the
                  cells stopped painting and the caster the rows stopped
                  spelling out, and it is the reason both could leave the
                  grid without anything being lost. Since 07.1-06.7 it no
                  longer carries a DIRECTION: three panels answer both at
                  once, and each states its own in its own heading. */}
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="text-lead text-hi">{heroName(heroId)}</p>
                <p className="font-mono text-label tracking-label text-dim uppercase">
                  {mode === "duration"
                    ? t.abilityMatrixDurationCaption
                    : t.abilityMatrixCountCaption}
                </p>
              </div>
              {/* Where his seconds went, over the SAME already-windowed rows
                  the panels below render (C-8/C-9). The rank block that used
                  to sit here came off on the founder's own live-screen ruling
                  of 2026-09-10 — see the component's doc comment. */}
              <AbilityMatrixStatBand rows={data.matrix.rows} heroId={heroId} />
              {/* Three panels, STACKED — both directions on screen at once,
                  which is why the direction toggle is gone rather than
                  hidden. Side by side they do not fit: 931px and 798px into
                  a 491px slot, overlapping by 421px, measured 2026-09-10 with
                  `apps/web/scripts/detail-form-width/measure.mjs`. Stacked
                  they want 866, 733 and 596 of 1000. */}
              <div className="mt-3 flex flex-col gap-6">
                {matrixPanels.map((panel) => (
                  <div key={panel.heading}>
                    <p className="font-mono text-label tracking-label text-dim uppercase">
                      {panel.heading}
                    </p>
                    <PanelRelationKeys
                      relations={panel.relations}
                      headings={headingsFor(panel.direction)}
                      friendlyKey={t.abilityMatrixFriendlyKey}
                    />
                    <div className="mt-2">
                      {layout === "phone" ? (
                        <AbilityMatrixCards
                          rows={data.matrix.rows}
                          heroIds={data.matrix.heroIds}
                          mode={mode}
                          lens={{ heroId, direction: panel.direction }}
                          labels={labelsFor(panel)}
                          panel={panel}
                        />
                      ) : (
                        <AbilityMatrixTable
                          rows={data.matrix.rows}
                          heroIds={data.matrix.heroIds}
                          mode={mode}
                          lens={{ heroId, direction: panel.direction }}
                          labels={labelsFor(panel)}
                          panel={panel}
                        />
                      )}
                    </div>
                  </div>
                ))}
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
