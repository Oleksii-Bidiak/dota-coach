import {
  heroName,
  PLAIN_HEAL,
  type AbilityMatrixLensDirection,
} from "@dotacoach/core";
import { Card, SectionHeading } from "@dotacoach/ui";

import type { MatchHealingResponse } from "../api";
import { useUiStrings } from "../i18n";
import { useMatchLens } from "../match/MatchLensContext";
import {
  type AbilityMatrixLabels,
  type AbilityMatrixPanel,
} from "./AbilityMatrixTable";
import { MatrixPanels } from "./MatrixPanels";

/**
 * «Хто кого і чим лікував» (Phase 7.1, `07.1-08`) — the THIRD instance of
 * the form, and the one that closes the phase.
 *
 * **This is the view the phase was named for.** The founder read the shipped
 * «Дано хілу» column as «дровка не хілить» — a column carries one of the
 * three facts and he supplied the other two himself, backwards. A row that
 * names the ability, the healer and the healed has no direction left to
 * guess at.
 *
 * Everything on screen is the components «Ефекти» earned and «Шкода» proved
 * transferable: `MatrixPanels` (the stack, extracted here on the third call
 * site), the same disclosure, the same relation colours and words.
 *
 * ## TWO panels, not three, and the reason is a count
 *
 * The enemy relation counted **0 of ~24,000 heal entries across five
 * matches** (2026-09-11). Healing an enemy hero is not a thing Dota does, so
 * «зцілив ворогів» is not a thin panel — it is a category the game does not
 * have. «Шкода» keeps its third panel because its thin block is thin, not
 * impossible.
 *
 * That is a departure from the other two screens, so the screen SAYS it
 * (`healMatrixNoEnemyNote`) rather than leaving a reader to notice an
 * absence and wonder whether something failed to load. The finder still
 * builds all three blocks — `healMatrix.ts` explains why — so the day a
 * patch invents enemy healing, only this array changes.
 *
 * ## The biggest row on the screen is regeneration, and it says so
 *
 * Every no-inflictor heal that carries a healer also carries
 * `healFromRegen` — 12,301 of 12,301 across the same five matches. So
 * `PLAIN_HEAL` is named «Відновлення» rather than left as our constant. It
 * is 2,179–2,962 entries per match and usually a hero's largest single
 * number, which is why it is a row rather than a hole.
 */
export function HealingMatrixSection({
  data,
  wholeMatch = true,
}: {
  data: MatchHealingResponse;
  /** `false` once the reader has touched the window — 07.1-04, D-07. */
  wholeMatch?: boolean;
}) {
  const t = useUiStrings();
  // The PAGE's lens and unit, from the pinned band — a reader who picked a
  // hero on «Ефекти» has not changed his mind by switching tabs.
  const { heroId: lensHeroId, mode } = useMatchLens();

  // Falls back to the MATRIX's roster for the same reason
  // `DamageMatrixSection` does: the fallback must name a hero that HAS a
  // column, and `matrix.heroIds` IS the column order.
  const heroId = lensHeroId ?? data.matrix.heroIds[0];

  // The as-caster trio is «Ефекти»'s, verbatim — a relation means the same
  // thing on all three screens. Only the as-bearer verb changes.
  const headingsFor = (panelDirection: AbilityMatrixLensDirection) =>
    panelDirection === "as-caster"
      ? {
          self: t.abilityMatrixSelfHeading,
          ally: t.abilityMatrixAllyHeading,
          enemy: t.abilityMatrixEnemyHeading,
        }
      : {
          self: t.healMatrixBearerSelfHeading,
          ally: t.healMatrixBearerAllyHeading,
          enemy: t.healMatrixBearerEnemyHeading,
        };

  const ownSide = data.heroes.find((hero) => hero.heroId === heroId)?.isRadiant;
  const friendlyHeroIds = data.matrix.heroIds.filter((id) =>
    ownSide === undefined
      ? false
      : data.heroes.find((hero) => hero.heroId === id)?.isRadiant === ownSide,
  );

  const matrixPanels: readonly (AbilityMatrixPanel & {
    direction: AbilityMatrixLensDirection;
  })[] = [
    {
      heading: t.healMatrixPanelFriendly,
      // `self` is regeneration, lifesteal and a Mekansm on oneself; `ally`
      // is the support's whole game. There is no enemy panel above this one
      // — see the module comment.
      relations: ["self", "ally"],
      shape: "grid",
      columnHeroIds: friendlyHeroIds,
      showCaster: false,
      direction: "as-caster",
    },
    {
      heading: t.healMatrixPanelReceived,
      // `self` absent: his own healing of himself is the panel above, and
      // the same fact must not appear twice on one screen.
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
    magnitude: t.healMatrixMagnitudeValue,
    count: t.abilityMatrixCountValue,
    magnitudeUnit: t.healMatrixMagnitudeUnit,
    countUnit: t.healMatrixCountUnit,
    expandLabel: t.abilityMatrixExpandLabel,
    breakdownLabel: t.abilityMatrixBreakdownLabel,
    magnitudeColumn: t.healMatrixMagnitudeColumn,
    countColumn: t.healMatrixCountColumn,
    breakdownTargetColumn: t.abilityMatrixBreakdownTargetColumn,
    shareColumn: t.abilityMatrixShareColumn,
    sharePercent: t.abilityMatrixSharePercentValue,
    casterLabel: t.abilityMatrixCasterLabel,
    // The one key on this stream no snapshot can answer for, because it is
    // ours. Named «Відновлення» on a measured 100%, not on a hunch.
    abilityName: (abilityKey) =>
      abilityKey === PLAIN_HEAL ? t.healMatrixRegen : undefined,
  });

  return (
    <section aria-label={t.healMatrixHeading} className="mt-6">
      <SectionHeading>{t.healMatrixHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        <Card>
          <p className="text-sm text-muted">{t.healMatrixNoStream}</p>
        </Card>
      ) : heroId === undefined ? (
        <>
          <Card>
            <p className="text-sm text-muted">{t.abilityMatrixNoRoster}</p>
          </Card>
          <HealCoverageLines data={data} wholeMatch={wholeMatch} />
        </>
      ) : (
        <div className="mt-3 flex flex-col gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="text-lead text-hi">{heroName(heroId)}</p>
              <p className="font-mono text-label tracking-label text-dim uppercase">
                {mode === "magnitude"
                  ? t.healMatrixMagnitudeCaption
                  : t.healMatrixCountCaption}
              </p>
            </div>
            <MatrixPanels
              panels={matrixPanels}
              rows={data.matrix.rows}
              heroIds={data.matrix.heroIds}
              lensHeroId={heroId}
              mode={mode}
              labelsFor={labelsFor}
              headingsFor={headingsFor}
              friendlyKey={t.abilityMatrixFriendlyKey}
            />
            <HealCoverageLines data={data} wholeMatch={wholeMatch} />
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * This stream's three named holes, plus the one sentence no other matrix
 * needs: why there is no third panel.
 *
 * The missing-panel note sits WITH the denominators rather than above the
 * grid, because it is the same kind of statement they are — something the
 * data does not contain, said out loud with the count that establishes it.
 */
function HealCoverageLines({
  data,
  wholeMatch,
}: {
  data: MatchHealingResponse;
  wholeMatch: boolean;
}) {
  const t = useUiStrings();
  return (
    <div className="mt-3 flex flex-col gap-1">
      <p className="font-mono text-copy-3xs text-dim">
        {t.healMatrixNoSourceCoverageLine(data.matrix.noSource, wholeMatch)}
      </p>
      <p className="font-mono text-copy-3xs text-dim">
        {t.healMatrixNoTargetCoverageLine(data.matrix.noTargetHero, wholeMatch)}
      </p>
      <p className="font-mono text-copy-3xs text-dim">
        {t.healMatrixIllusionCoverageLine(data.matrix.illusion, wholeMatch)}
      </p>
      <p className="font-mono text-copy-3xs text-dim">
        {t.healMatrixNoEnemyNote}
      </p>
      <p className="font-mono text-copy-3xs text-dim">
        {t.healMatrixPolarityRefusal}
      </p>
    </div>
  );
}
