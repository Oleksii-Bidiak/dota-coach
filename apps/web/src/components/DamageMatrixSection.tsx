import {
  heroName,
  PLAIN_ATTACK,
  type AbilityMatrixLensDirection,
} from "@dotacoach/core";
import { Card, SectionHeading } from "@dotacoach/ui";

import type { MatchDamageResponse } from "../api";
import { useUiStrings } from "../i18n";
import { useMatchLens } from "../match/MatchLensContext";
import { useReportLayout } from "../useReportLayout";
import { AbilityMatrixCards } from "./AbilityMatrixCards";
import {
  AbilityMatrixTable,
  type AbilityMatrixLabels,
  type AbilityMatrixPanel,
} from "./AbilityMatrixTable";
import { PanelRelationKeys } from "./EffectMatrixSection";

/**
 * «Хто кому і чим» over the damage stream (Phase 7.1, 07.1-07 Task 5) —
 * the SECOND instance of the form «Ефекти» earned, rendered ABOVE
 * `DamageSection` on `MatchDamageView`.
 *
 * **This file renders nothing of its own.** Every shape on screen is the one
 * «Ефекти» already ships: `AbilityMatrixTable` and `AbilityMatrixCards`, the
 * same three stacked panels, the same disclosure onto `RelationBreakdown`,
 * the same `PanelRelationKeys` legend, the same relation colours through
 * `RelationValue`. What differs is WORDS and one label hook — which is
 * exactly the bet 07.1-06 made when it spent eight plans finding a form
 * worth repeating.
 *
 * **It does not fetch.** `DamageSection` owns the query and this section
 * takes the response it already holds, so one screen makes one request and
 * the matrix can never describe a different time window from the per-hero
 * table beneath it. That is the one place this instance diverges from
 * `EffectMatrixSection`, which fetches for itself because it is the only
 * section left on its view.
 *
 * ## What the panels hold on THIS stream, measured before it was built
 *
 * The three panels are not equally full here, and that is the stream rather
 * than a gap (five matches, 2026-09-11, stamped in `07.1-07-PLAN.md`):
 *
 * - «Завдав ворогам» carries 3,441–6,415 entries per match.
 * - «Завдав собі і своїм» is carried by its SELF half — `item_armlet`
 *   (10,569 entries on `8978177126`), `pudge_rot`, `item_blood_grenade`.
 *   Its ALLY half is empty on three matches of five and holds 38–50 entries
 *   on the other two: `undying_soul_rip`, `terrorblade_sunder`, an attack on
 *   an allied hero. Damaging an ally is rare, which is a true thing to show,
 *   not a hole to hide.
 * - «Йому завдали» carries everything he took.
 *
 * The panel stays on screen when its block is empty, and says so in words
 * (`abilityMatrixLensEmpty`). A panel that appeared and disappeared with the
 * data would teach a reader that the screen changes shape, which is the same
 * objection `frontend.md` makes to a nav that comes and goes with a session.
 *
 * ## What is deliberately NOT here
 *
 * No damage TYPE — SPEC-0056 measured both enums under its own 99% bar and
 * the founder closed it on «не називати»; `MatchDamageView` keeps the
 * `<не названо>` card that says so. No polarity: colour says WHO relative to
 * the selected hero, never whether a number was good, and the refusal is
 * printed rather than merely obeyed.
 */
export function DamageMatrixSection({
  data,
  wholeMatch = true,
}: {
  data: MatchDamageResponse;
  /** `false` once the reader has touched the window — 07.1-04, D-07. */
  wholeMatch?: boolean;
}) {
  const t = useUiStrings();
  // The PAGE's lens and unit, from the pinned band — never this section's
  // own, so a reader who picked Doom on «Ефекти» has not changed his mind by
  // switching tabs.
  const { heroId: lensHeroId, mode } = useMatchLens();
  const layout = useReportLayout();

  // Falls back to the MATRIX's roster rather than `data.heroes`, which is
  // the list every other hero fact in this file comes from. Deliberate: the
  // fallback has to name a hero that HAS a column, and `matrix.heroIds` IS
  // the column order. The two lists agree by construction (`damageService`
  // builds both from one `match.players` map) and this only runs before the
  // page's lens has a hero at all.
  const heroId = lensHeroId ?? data.matrix.heroIds[0];

  // The trio of relation headings ONE panel's cells speak in. The as-caster
  // direction REUSES «Ефекти»'s words verbatim — «На себе», «На союзників»,
  // «На ворогів» name a relation, and a relation means the same thing on
  // both screens. Only the as-bearer trio changes verb: «наклали» becomes
  // «завдали».
  const headingsFor = (panelDirection: AbilityMatrixLensDirection) =>
    panelDirection === "as-caster"
      ? {
          self: t.abilityMatrixSelfHeading,
          ally: t.abilityMatrixAllyHeading,
          enemy: t.abilityMatrixEnemyHeading,
        }
      : {
          self: t.damageMatrixBearerSelfHeading,
          ally: t.damageMatrixBearerAllyHeading,
          enemy: t.damageMatrixBearerEnemyHeading,
        };

  /**
   * Which COLUMN a hero gets — never what a cell means, which
   * `casterRelation` already decided once at build time.
   *
   * The side comes off `data.heroes`' own `isRadiant`, which
   * `damageService.ts` reads from the cached STRATZ roster — the same two
   * banks `EffectMatrixSection` notes for its own split, and the same
   * visible-rather-than-silent failure if they ever disagreed: a hero's
   * column would sit under the wrong panel heading while every cell in it
   * still carried the right relation's ink and the right relation's words.
   */
  const ownSide = data.heroes.find((hero) => hero.heroId === heroId)?.isRadiant;
  const friendlyHeroIds = data.matrix.heroIds.filter((id) =>
    ownSide === undefined
      ? false
      : data.heroes.find((hero) => hero.heroId === id)?.isRadiant === ownSide,
  );
  const enemyHeroIds = data.matrix.heroIds.filter(
    (id) => !friendlyHeroIds.includes(id),
  );

  const matrixPanels: readonly (AbilityMatrixPanel & {
    direction: AbilityMatrixLensDirection;
  })[] = [
    {
      heading: t.damageMatrixPanelEnemies,
      relations: ["enemy"],
      shape: "grid",
      columnHeroIds: enemyHeroIds,
      showCaster: false,
      direction: "as-caster",
    },
    {
      heading: t.damageMatrixPanelFriendly,
      // `self` is Armlet, Rot and Blood Grenade — real damage the client's
      // own total excludes as `selfInflicted`, and the half that keeps this
      // panel from being blank on most matches.
      relations: ["self", "ally"],
      shape: "grid",
      columnHeroIds: friendlyHeroIds,
      showCaster: false,
      direction: "as-caster",
    },
    {
      heading: t.damageMatrixPanelReceived,
      // `self` absent: his own damage to himself is the panel above, and the
      // same fact must not appear twice on one screen.
      relations: ["ally", "enemy"],
      shape: "list",
      showCaster: true,
      direction: "as-bearer",
    },
  ];

  const labelsFor = (
    panel: AbilityMatrixPanel & { direction: AbilityMatrixLensDirection },
  ): AbilityMatrixLabels => ({
    ability: t.abilityMatrixAbilityColumnLabel,
    total: t.abilityMatrixTotalColumnLabel,
    ...headingsFor(panel.direction),
    lensEmpty: (selectedHeroName) =>
      t.abilityMatrixLensEmpty(selectedHeroName, panel.heading),
    heroName,
    magnitude: t.damageMatrixMagnitudeValue,
    count: t.abilityMatrixCountValue,
    magnitudeUnit: t.damageMatrixMagnitudeUnit,
    countUnit: t.damageMatrixCountUnit,
    expandLabel: t.abilityMatrixExpandLabel,
    breakdownLabel: t.abilityMatrixBreakdownLabel,
    magnitudeColumn: t.damageMatrixMagnitudeColumn,
    countColumn: t.damageMatrixCountColumn,
    breakdownTargetColumn: t.abilityMatrixBreakdownTargetColumn,
    shareColumn: t.abilityMatrixShareColumn,
    sharePercent: t.abilityMatrixSharePercentValue,
    casterLabel: t.abilityMatrixCasterLabel,
    // The one key on this stream that no snapshot can answer for, because it
    // is OURS: `PLAIN_ATTACK` names the third-to-half of entries the wire
    // sent with no inflictor at all. It reuses `damagePlainAttack` — the
    // word `DamageSection`'s own source list already prints one screen
    // below, so the two never disagree about what an ordinary attack is
    // called.
    abilityName: (abilityKey) =>
      abilityKey === PLAIN_ATTACK ? t.damagePlainAttack : undefined,
  });

  return (
    <section aria-label={t.damageMatrixHeading} className="mt-6">
      <SectionHeading>{t.damageMatrixHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        <Card>
          <p className="text-sm text-muted">{t.damageMatrixNoStream}</p>
        </Card>
      ) : heroId === undefined ? (
        <>
          <Card>
            <p className="text-sm text-muted">{t.abilityMatrixNoRoster}</p>
          </Card>
          <DamageCoverageLines data={data} wholeMatch={wholeMatch} />
        </>
      ) : (
        <div className="mt-3 flex flex-col gap-4">
          {/* min-w-0 so each table's own overflow-x-auto scrolls instead of
              pushing the page wide — the rule that keeps 390px honest. */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="text-lead text-hi">{heroName(heroId)}</p>
              <p className="font-mono text-label tracking-label text-dim uppercase">
                {mode === "magnitude"
                  ? t.damageMatrixMagnitudeCaption
                  : t.damageMatrixCountCaption}
              </p>
            </div>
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
            <DamageCoverageLines data={data} wholeMatch={wholeMatch} />
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * This stream's three named holes, each carrying its own numerator AND the
 * shared population — directly under the panels, exactly where «Ефекти»
 * prints its own.
 *
 * Two of them point AT the table below rather than apologising: the entries
 * Valve credits to nobody are the same damage `DamageSection`'s
 * «без атрибуції» line already shows, and the non-hero targets are still
 * counted in its `dealtToBuildings` / `dealtToOther` columns. A hero × hero
 * grid has no column for a lane creep; saying so is not the same as losing
 * it.
 */
function DamageCoverageLines({
  data,
  wholeMatch,
}: {
  data: MatchDamageResponse;
  wholeMatch: boolean;
}) {
  const t = useUiStrings();
  return (
    <div className="mt-3 flex flex-col gap-1">
      <p className="font-mono text-copy-3xs text-dim">
        {t.damageMatrixNoSourceCoverageLine(data.matrix.noSource, wholeMatch)}
      </p>
      <p className="font-mono text-copy-3xs text-dim">
        {t.damageMatrixNoTargetCoverageLine(
          data.matrix.noTargetHero,
          wholeMatch,
        )}
      </p>
      <p className="font-mono text-copy-3xs text-dim">
        {t.damageMatrixIllusionCoverageLine(data.matrix.illusion, wholeMatch)}
      </p>
      {/* The refusal ships beside the numbers, not instead of them. No
          measurement stands next to it because none was needed: damage has
          no polarity field to weigh — see `i18n.tsx` for why that makes this
          line a statement rather than a finding. */}
      <p className="font-mono text-copy-3xs text-dim">
        {t.damageMatrixPolarityRefusal}
      </p>
    </div>
  );
}
