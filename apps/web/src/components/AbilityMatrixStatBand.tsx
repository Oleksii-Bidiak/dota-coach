import { abilityMatrixRelationSplit } from "@dotacoach/core";
import { DataTable, type DataColumn } from "@dotacoach/ui";

import type { AbilityMatrixRow } from "../api";
import { useUiStrings } from "../i18n";

/** One line of «куди пішли секунди» — a scope and a number, nothing else. */
interface SplitRow {
  key: string;
  scope: string;
  seconds: number;
}

/**
 * Where the selected hero's seconds went (07.1-06.7, Wave 6.11).
 *
 * **This band used to carry a rank block, and the founder took it off the
 * screen on 2026-09-10.** He had approved it on the canvas only on his own
 * condition — «погоджуюсь, але з умови, що я подивлюсь уже на сайті і вирішу,
 * чи воно треба зараз; на макеті для мене в даний момент це просто набір
 * чисел» — and having looked at the live screen he ruled «приховай». Gone
 * with it: the four `StatStrip` cells (applied / received, each with its
 * rank of ten), the «чим рахувати ці цифри» toggle, and the line stating how
 * many rows the typed reading covers.
 *
 * `abilityMatrixStandings` in `packages/core` is deliberately NOT deleted —
 * the plan's own Task 6 says so («the two core functions stay»), the D-11
 * measurement it encodes is the reason the toggle was ever offered, and it
 * ships with its own tests. It simply reaches no screen today.
 *
 * **What remains is the table the founder asked for** («зараз треба тільки
 * факти і статистика, оформи гарне табличне рішення») and the arithmetic he
 * caught being wrong: the mockup printed «усього 7 067» beside «на себе
 * 5 586 · на ворогів 311», a whole next to one of its own parts and to
 * something outside it. `abilityMatrixRelationSplit` returns
 * `applied === self + ally + enemy` by construction, this table prints
 * exactly those four numbers, and the sum a reader checks by eye is the sum
 * a unit test checks in `packages/core`.
 *
 * **Every figure is COMPUTED from the rows this screen is showing.** `rows`
 * is the same already-windowed array the panels render, so narrowing the
 * window moves this table and the panels together — or it would be
 * describing a match the reader is not looking at (C-8).
 *
 * It reads ALL effects, never the typed-control subset: the whole point is
 * where a hero's seconds actually went, and most of them are his own buffs —
 * on `8978267656` Doom applied 5 586s to himself and 311s to enemies, which
 * is why a grid sorted by seconds puts Devour and Drum above Infernal Blade.
 * The typed reading would empty this table and explain nothing.
 */
export function AbilityMatrixStatBand({
  rows,
  heroId,
}: {
  /** The SAME already-windowed rows the panels render. */
  rows: readonly AbilityMatrixRow[];
  heroId: number;
}) {
  const t = useUiStrings();
  const split = abilityMatrixRelationSplit(rows, heroId);

  const splitRows: SplitRow[] = [
    { key: "self", scope: t.abilityMatrixSelfHeading, seconds: split.self },
    { key: "ally", scope: t.abilityMatrixAllyHeading, seconds: split.ally },
    { key: "enemy", scope: t.abilityMatrixEnemyHeading, seconds: split.enemy },
    {
      key: "applied",
      scope: t.abilityMatrixSplitAppliedTotal,
      seconds: split.applied,
    },
  ];
  const splitColumns: DataColumn<SplitRow>[] = [
    {
      key: "scope",
      label: t.abilityMatrixSplitScopeColumn,
      render: (row) => row.scope,
    },
    {
      key: "seconds",
      label: t.abilityMatrixSecondsColumn,
      mono: true,
      align: "right",
      render: (row) => t.abilityMatrixDurationValue(row.seconds),
    },
  ];

  return (
    <div className="mt-4 max-w-sm">
      <DataTable
        label={t.abilityMatrixSplitName}
        columns={splitColumns}
        rows={splitRows}
        rowKey={(row) => row.key}
        empty={t.abilityMatrixSplitName}
      />
    </div>
  );
}
