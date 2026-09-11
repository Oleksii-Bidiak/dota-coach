import {
  abilityMatrixScopedTotal,
  abilityRowBreakdown,
  displayNameForKey,
  matrixCellValue,
  selectAbilityMatrixRows,
} from "@dotacoach/core";
import { RelationBreakdown } from "@dotacoach/ui";

import type { AbilityMatrixRow } from "../api";
import { AbilityLabel } from "./AbilityIcon";
import {
  type AbilityMatrixLabels,
  type MatrixMode,
  type AbilityMatrixPanel,
  type AbilityMatrixTableLens,
} from "./AbilityMatrixTable";
import { HeroPortrait } from "./HeroPortrait";

/**
 * The same matrix, on a phone (07.1-06.6, founder ruling 2026-09-06:
 * «беремо D на десктопі і C на телефоні»).
 *
 * **Twelve columns do not fit 358px and no CSS class changes that.** The
 * table wants ~1050px; a phone's content box is 358. Measured 2026-09-06:
 * pinning the ability column still leaves 136px — under two of the ten hero
 * columns — so reading one row means three screens of sideways dragging.
 * Collapsing the columns that carry no value in the current lens takes the
 * table to ~750 and does not help at this width either. The only honest
 * answer at 390 is a different shape.
 *
 * **And the shape already existed.** One card is one row of the table with
 * its disclosure already open: the ability and its caster, the row's total
 * IN THIS PANEL, then `RelationBreakdown` — the SAME component the desktop
 * row opens behind its ▸, reading the SAME `abilityRowBreakdown` arithmetic
 * narrowed to the SAME blocks. Nothing here is a second vocabulary: no new
 * colour, no new number, no new component. A reader who learns the phone
 * learns the desktop.
 *
 * **The scoping is the part that has to be said out loud** (07.1-06.7). A
 * card is inside a panel, and a panel is a scope: its total comes from
 * `abilityMatrixScopedTotal` — the one exported function the desktop's own
 * total column reads — and its breakdown is filtered to `panel.relations`
 * before it is drawn. For a day this file summed the whole row while the
 * desktop summed the panel, which put a number under «наклав на ворогів»
 * that counted self-buffs. That is the founder's own 2026-09-10 correction
 * («математика не вяжиться») reappearing on the one shape his correction
 * had not been applied to.
 *
 * Two things are dropped on purpose, and both survive in the accessible
 * name: the percentage (`showShare={false}` — four fields do not fit 358px
 * and the bar already IS the percentage) and the unit on every value
 * (stated once above, exactly as on the desktop).
 *
 * The row ORDER is `selectAbilityMatrixRows`, unchanged — the phone and the
 * desktop read the same rows in the same order, because they are one lens
 * over one dataset and disagreeing about which rows exist would be the
 * defect this whole phase has been closing.
 */
export function AbilityMatrixCards({
  rows,
  heroIds,
  labels,
  mode,
  lens,
  panel,
}: {
  rows: readonly AbilityMatrixRow[];
  heroIds: readonly number[];
  labels: AbilityMatrixLabels;
  mode: MatrixMode;
  lens: AbilityMatrixTableLens;
  /** The panel this card list belongs to (07.1-06.7) — the same scope the table takes, so the two shapes can never show different rows. */
  panel: AbilityMatrixPanel;
}) {
  const cardRows = selectAbilityMatrixRows(rows, {
    heroId: lens.heroId,
    direction: lens.direction,
    mode,
    relations: panel.relations,
  });
  if (cardRows.length === 0) {
    return (
      <p className="text-copy-sm text-dim">
        {labels.lensEmpty(labels.heroName(lens.heroId))}
      </p>
    );
  }
  return (
    <ul aria-label={panel.heading} className="flex flex-col">
      {cardRows.map((row) => (
        <AbilityCard
          key={`${row.abilityKey}|${row.sourceHeroId}`}
          row={row}
          heroIds={heroIds}
          labels={labels}
          mode={mode}
          panel={panel}
        />
      ))}
    </ul>
  );
}

function AbilityCard({
  row,
  heroIds,
  labels,
  mode,
  panel,
}: {
  row: AbilityMatrixRow;
  heroIds: readonly number[];
  labels: AbilityMatrixLabels;
  mode: MatrixMode;
  panel: AbilityMatrixPanel;
}) {
  const format = mode === "magnitude" ? labels.magnitude : labels.count;
  const unit = mode === "magnitude" ? labels.magnitudeUnit : labels.countUnit;
  // SCOPED to this panel's blocks, exactly as the desktop's disclosure is
  // (07.1-06.7). A card in «наклав на ворогів» that listed an ally target
  // would be answering a question its own heading did not ask — and the two
  // shapes of one lens would disagree about what the row holds, which is the
  // one thing this pair is not allowed to do.
  const entries = abilityRowBreakdown(row, heroIds, mode).filter((entry) =>
    panel.relations.includes(entry.relation),
  );
  // Same resolution order as the desktop row (`AbilityMatrixTable`'s own
  // `abilityNameFor`): the caller's override first, for a key that is ours
  // rather than Valve's, then the snapshot, then the raw key.
  const abilityName =
    labels.abilityName?.(row.abilityKey) ??
    displayNameForKey(row.abilityKey) ??
    row.abilityKey;
  const casterName = labels.heroName(row.sourceHeroId);
  const casterLabel = labels.casterLabel(casterName);
  // The SAME number the desktop's «усього» column reads — one exported
  // function in `packages/core`, never re-summed here and never
  // `abilityMatrixRowTotal`, which sums all three blocks and would print a
  // whole row's worth inside a panel holding one part of it.
  const totalCell = abilityMatrixScopedTotal(row, panel.relations);
  const total = matrixCellValue(totalCell, mode);
  return (
    // A hairline BETWEEN abilities rather than a box around each: ten boxed
    // cards on a 390px screen is nine borders more than the eye needs to see
    // where one ability ends.
    <li className="border-b border-hairline py-4 last:border-b-0">
      <div className="flex items-center gap-2">
        <span title={casterLabel} aria-label={casterLabel} role="img">
          <HeroPortrait heroId={row.sourceHeroId} />
        </span>
        <span aria-hidden="true" className="h-5 w-px flex-none bg-hairline" />
        <span className="min-w-0 flex-1 text-copy-sm text-hi">
          <AbilityLabel
            abilityKey={row.abilityKey}
            name={labels.abilityName?.(row.abilityKey)}
          />
        </span>
        {total !== undefined && (
          <span className="flex-none font-mono text-copy-2xs tabular-nums text-hi">
            {format(total)}
            <span className="sr-only"> {unit(total)}</span>
          </span>
        )}
      </div>
      <div className="mt-3">
        <RelationBreakdown
          label={labels.breakdownLabel(abilityName, casterName)}
          showShare={false}
          rows={entries.map((entry) => ({
            name: labels.heroName(entry.heroId),
            relation: entry.relation,
            shareLabel: labels.sharePercent(entry.share),
            valueLabel: format(entry.value),
            share: entry.share,
            leading: <HeroPortrait heroId={entry.heroId} />,
          }))}
        />
      </div>
    </li>
  );
}
