import type { TpZeroCell } from "../domain/itemBenchmark";
import type { PlayerPerformance } from "../domain/match";
import type { Bracket } from "../domain/player";
import type { DerivedItemPurchase } from "../domain/replayDerived";
import { isLaneCore } from "./lessons/deathAttribution";

/**
 * TP-scroll discipline (SPEC-0043) — the finder.
 *
 * Pure measurement over the parser's purchase stream; the judgement lives in
 * the benchmark table's admission rules, not here. Every constant below was
 * frozen by the probe (`pnpm probe:item-discipline`, 2026-08-09) with the
 * rejected alternatives recorded in the spec's probe report.
 */

/** The Valve key the stream carries; its existence in the frame is verified
 * by probe factor 2 on every run (8,355 events, 2026-08-09). */
export const TP_SCROLL_KEY = "item_tpscroll";

/**
 * The long-game gate. At 30:00 the absence of any TP purchase is a fact about
 * the whole game, not about a stomp: 3,765 of the frame's 4,185 slots
 * qualify (90%), and the by-30:00 normalization candidate carried no duration
 * confound (|r| = 0.026).
 */
export const TP_MIN_GAME_SECONDS = 1800;

/**
 * ADR-0017's floor, owned here as the spec directs: a role×pair cell with
 * fewer long-game slots is ABSENT from the generated table, never present
 * with thin numbers. Worst admitted cell on the 2026-08-09 frame: 308.
 */
export const ITEM_MIN_SAMPLE = 100;

/**
 * The founder's cap (in-chat, 2026-08-09, after the probe): a cell exists
 * only where zero-buying is MINORITY behaviour, else the standing copy would
 * refute itself («42.5% твого пулу теж не купили жодного»). At 0.25 the
 * 2026-08-09 frame admits 3 of 8 cells — Legend+Ancient cores (zero share
 * 19.6%), Divine+Immortal cores (16.7%), Divine+Immortal supports (23.7%) —
 * firing on 19.5% of 1,376 admitted slots, where the rejected uncapped form
 * fired on 27.1% of 3,765 and the degenerate p10 bar on 19.5–44.1%.
 */
export const TP_ZERO_COMMONNESS_CAP = 0.25;

/**
 * The coarse role split, resolved through the ONE lane/role seam
 * (`isLaneCore`) — and `undefined` when the vendor supplied neither
 * `laneRole` nor `role`. Undefined means EXCLUDED, never "support": a
 * default would file every unresolved slot on one side of the split and
 * skew that cell's distribution. The benchmark generator imports this same
 * function, so the two populations cannot drift.
 */
export function coarseRoleOf(
  player: Pick<PlayerPerformance, "laneRole" | "role">,
): "core" | "support" | undefined {
  if (player.laneRole === undefined && player.role === undefined) {
    return undefined;
  }
  return isLaneCore(player) ? "core" : "support";
}

/**
 * The one counting rule, shipped identically in the finder and the benchmark
 * generator (SPEC-0043 §B): deduped — one purchase per (hero, item, exact
 * `timeSeconds`) — inside the completeness window `[0, durationSeconds]`.
 *
 * The dedup key is the float instant, not the second: the probe measured
 * 9.80% of TP events as same-second pairs of which only 0.04% share the
 * exact instant — the rest are honest double-buys a coarser key would have
 * deleted. The window's lower edge is SPEC-0043 §A.2's data-completeness
 * filter (the pre-horn log is missing for 7 of 10 players), and factor 6
 * measured zero TP events beyond `durationSeconds`.
 */
export function dedupedTpCount(
  purchases: readonly DerivedItemPurchase[],
  buyerHeroId: number,
  durationSeconds: number,
): number {
  const instants = new Set<number>();
  for (const purchase of purchases) {
    if (purchase.buyerHeroId !== buyerHeroId) continue;
    if (purchase.item !== TP_SCROLL_KEY) continue;
    if (purchase.clockSeconds < 0) continue;
    if (purchase.clockSeconds > durationSeconds) continue;
    instants.add(purchase.timeSeconds);
  }
  return instants.size;
}

export interface TpZeroInput {
  itemPurchases: readonly DerivedItemPurchase[];
  viewerHeroId: number;
  durationSeconds: number;
  role: "core" | "support";
  /** The player's bracket PAIR key — carried into the finding for the copy. */
  bracketPair: Bracket;
  /**
   * The admitted role×pair cell from `ITEM_BENCHMARKS`, or undefined when the
   * table has none (thin, or zero-buying too common there). Undefined means
   * SILENCE — there is deliberately no fallback constant on this path
   * (SPEC-0043 §B): the duel's constants were a calibrated heritage, and
   * inventing one here would be a category-3 threshold with no corpus behind
   * it.
   */
  cell: TpZeroCell | undefined;
}

/** The firing case, numbers attached; `undefined` is every silence at once. */
export interface TpZeroFinding {
  durationSeconds: number;
  role: "core" | "support";
  bracketPair: Bracket;
  /** The cell that supplied the standing — its numbers ARE the evidence. */
  cell: TpZeroCell;
}

/**
 * Fires only when all of: the cell exists, the game ran long enough, and the
 * viewer bought NO TP scroll — not merely none inside the window. The extra
 * guard is one-sided honesty: 5 of the frame's 8,355 TP events are pre-horn,
 * and telling their buyer «жодного телепорту» while the log shows one would
 * be false; staying silent for them costs nothing. The TABLE's zero share is
 * computed on the window alone, so the guard can only make the finder
 * quieter than the pool it is compared against, never louder.
 */
export function findTpZero(input: TpZeroInput): TpZeroFinding | undefined {
  if (input.cell === undefined) return undefined;
  if (input.durationSeconds < TP_MIN_GAME_SECONDS) return undefined;
  const windowCount = dedupedTpCount(
    input.itemPurchases,
    input.viewerHeroId,
    input.durationSeconds,
  );
  if (windowCount > 0) return undefined;
  const anyTpAtAll = input.itemPurchases.some(
    (purchase) =>
      purchase.buyerHeroId === input.viewerHeroId &&
      purchase.item === TP_SCROLL_KEY,
  );
  if (anyTpAtAll) return undefined;
  return {
    durationSeconds: input.durationSeconds,
    role: input.role,
    bracketPair: input.bracketPair,
    cell: input.cell,
  };
}
