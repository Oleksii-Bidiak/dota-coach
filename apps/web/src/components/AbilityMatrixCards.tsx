import {
  abilityMatrixRowTotal,
  abilityRowBreakdown,
  displayNameForKey,
  selectAbilityMatrixRows,
} from "@dotacoach/core";
import { RelationBreakdown } from "@dotacoach/ui";

import type { AbilityMatrixRow } from "../api";
import { AbilityLabel } from "./AbilityIcon";
import {
  type AbilityMatrixLabels,
  type AbilityMatrixMode,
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
 * its disclosure already open: the ability and its caster, the row total,
 * then `RelationBreakdown` — the SAME component the desktop row opens
 * behind its ▸, reading the SAME `abilityRowBreakdown` arithmetic. Nothing
 * here is a second vocabulary: no new colour, no new number, no new
 * component. A reader who learns the phone learns the desktop.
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
}: {
  rows: readonly AbilityMatrixRow[];
  heroIds: readonly number[];
  labels: AbilityMatrixLabels;
  mode: AbilityMatrixMode;
  lens: AbilityMatrixTableLens;
}) {
  const cardRows = selectAbilityMatrixRows(rows, {
    heroId: lens.heroId,
    direction: lens.direction,
    mode,
  });
  if (cardRows.length === 0) {
    return (
      <p className="text-copy-sm text-dim">
        {labels.lensEmpty(labels.heroName(lens.heroId))}
      </p>
    );
  }
  return (
    <ul aria-label={labels.tableName} className="flex flex-col">
      {cardRows.map((row) => (
        <AbilityCard
          key={`${row.abilityKey}|${row.sourceHeroId}`}
          row={row}
          heroIds={heroIds}
          labels={labels}
          mode={mode}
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
}: {
  row: AbilityMatrixRow;
  heroIds: readonly number[];
  labels: AbilityMatrixLabels;
  mode: AbilityMatrixMode;
}) {
  const format = mode === "duration" ? labels.seconds : labels.count;
  const unit = mode === "duration" ? labels.durationUnit : labels.countUnit;
  const entries = abilityRowBreakdown(row, heroIds, mode);
  const abilityName = displayNameForKey(row.abilityKey) ?? row.abilityKey;
  const casterName = labels.heroName(row.sourceHeroId);
  const casterLabel = labels.casterLabel(casterName);
  // The SAME number the desktop's «усього» column reads — never re-summed
  // from the breakdown, which would be a second arithmetic for one fact.
  const totalCell = abilityMatrixRowTotal(row);
  const total = mode === "duration" ? totalCell.totalSeconds : totalCell.count;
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
          <AbilityLabel abilityKey={row.abilityKey} />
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
