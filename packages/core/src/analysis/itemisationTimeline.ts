import type { Match } from "../domain/match";
import type {
  DerivedItemPurchase,
  DerivedMatchMetadataPlayer,
} from "../domain/replayDerived";

/**
 * D-09's itemisation timeline (Phase 7, plan 07-07). One shared time axis,
 * one row per player, for all ten — the shape chosen because it is the ONLY
 * one where "what did the enemies have at that second" is readable
 * (`07-CONTEXT.md` D-09), which is what makes the Radiance claim (D-04's
 * fifth, a counterfactual this phase does not answer) checkable later.
 * `DataTable` renders columns × rows and `ChronologyAxis` renders one axis
 * of sequential moments; neither renders one axis across ten simultaneous
 * rows, so this file has no analog to copy.
 *
 * **`computeTimelinePosition` is the ONE place a second becomes a position on
 * that axis** (ROADMAP criterion 3 — "the renderer computes nothing"). A
 * position on the axis is a number derived from banked rows, so it earns a
 * named pure function here, the same reason `composeMatchRecord` routes
 * `levelUpTimes.length` through itself instead of leaving the count to a
 * component (`1.5 D-18`'s named-derivation allowance, one plan over).
 *
 * `item` stays Valve's own string key throughout — display names are a
 * render-time concern (ADR-0011), resolved at the service edge (07-07 Task
 * 2), never here.
 */

/** One purchase, positioned by its OWN second — never clamped. A pre-horn
 * buy stays negative, the same "do not clamp" contract
 * `DerivedItemPurchase.clockSeconds`'s own type comment carries. */
export interface TimelinePurchase {
  /** Valve's own key, e.g. `item_quelling_blade`. */
  item: string;
  clockSeconds: number;
}

/**
 * One player's row. `purchases` is ALWAYS an array — even empty, for a
 * player who bought nothing in a stream that WAS read — because "this
 * player bought nothing" and "nobody looked" are different facts, and only
 * the outer `no-parse` coverage member (07-07 Task 2) says the second one.
 * `levelUps`/`abilityUpgrades` are `undefined` when the metadata row never
 * carried them — never an empty array standing in for absence, the same
 * D-15 convention `MatchRecordRow` already carries.
 */
export interface TimelineRow {
  heroId: number;
  isRadiant: boolean;
  steamAccountId?: number;
  purchases: readonly TimelinePurchase[];
  /** Verbatim off `DerivedMatchMetadataPlayer.levelUpTimes`. */
  levelUps?: readonly number[];
  /** Verbatim off `DerivedMatchMetadataPlayer.abilityUpgrades`. */
  abilityUpgrades?: readonly number[];
}

/**
 * The whole timeline. `axis` is a SINGLE top-level object, never one per
 * row — D-09's whole point is one shared domain, so a reader comparing
 * minute 20 across two rows is comparing the same place on the screen. A
 * per-row axis would render the identical data and answer a different
 * question, invisibly on a screenshot.
 */
export interface ItemisationTimeline {
  axis: { fromSeconds: number; toSeconds: number };
  rows: readonly TimelineRow[];
}

/**
 * Dota's own `player_slot` split — the same constant and the same
 * assumption `matchRecord.ts`'s `sideIndex` documents (an ordinal pairing
 * against the vendor's own per-side player order, not a proven per-row
 * identity; no stream banked today carries both `playerSlot` and a
 * hero/account identity to verify it against). Duplicated rather than
 * imported: `sideIndex` is a private helper of `matchRecord.ts`, not part of
 * its public surface, and the two composers live in different files.
 */
const DIRE_SLOT_FLOOR = 128;

function sideIndex(
  metadata: readonly DerivedMatchMetadataPlayer[] | undefined,
): {
  radiant: DerivedMatchMetadataPlayer[];
  dire: DerivedMatchMetadataPlayer[];
} {
  if (metadata === undefined) return { radiant: [], dire: [] };
  const bySlotAscending = (
    a: DerivedMatchMetadataPlayer,
    b: DerivedMatchMetadataPlayer,
  ) => a.playerSlot - b.playerSlot;
  return {
    radiant: metadata
      .filter((row) => row.playerSlot < DIRE_SLOT_FLOOR)
      .sort(bySlotAscending),
    dire: metadata
      .filter((row) => row.playerSlot >= DIRE_SLOT_FLOOR)
      .sort(bySlotAscending),
  };
}

/**
 * Groups purchases by `buyerHeroId` — a direct join `itemPurchasesSchema`
 * already carries, unlike metadata, which has no hero identity of its own
 * and needs the ordinal `sideIndex` pairing above. Ascending by
 * `clockSeconds` within each hero, so a reader scanning one row sees its
 * purchases in the order they happened.
 */
function purchasesByHero(
  purchases: readonly DerivedItemPurchase[] | undefined,
): Map<number, TimelinePurchase[]> {
  const byHero = new Map<number, TimelinePurchase[]>();
  if (purchases === undefined) return byHero;
  for (const purchase of purchases) {
    const list = byHero.get(purchase.buyerHeroId) ?? [];
    list.push({ item: purchase.item, clockSeconds: purchase.clockSeconds });
    byHero.set(purchase.buyerHeroId, list);
  }
  for (const list of byHero.values()) {
    list.sort((a, b) => a.clockSeconds - b.clockSeconds);
  }
  return byHero;
}

/**
 * The shared axis: the min and max `clockSeconds` across EVERY purchase in
 * the match, not per row — one domain for all ten rows (D-09). A pre-horn
 * purchase's negative second widens the lower bound rather than being
 * clamped, the same "do not clamp" contract as the purchase itself.
 *
 * Falls back to the match's own duration, `0..durationSeconds`, when nobody
 * bought anything — never `0..0`, which would make every position divide by
 * zero on a match that has nothing to position anyway.
 */
function computeAxis(
  purchases: readonly DerivedItemPurchase[] | undefined,
  durationSeconds: number,
): ItemisationTimeline["axis"] {
  if (purchases === undefined || purchases.length === 0) {
    return { fromSeconds: 0, toSeconds: durationSeconds };
  }
  let fromSeconds = purchases[0]!.clockSeconds;
  let toSeconds = purchases[0]!.clockSeconds;
  for (const purchase of purchases) {
    if (purchase.clockSeconds < fromSeconds) {
      fromSeconds = purchase.clockSeconds;
    }
    if (purchase.clockSeconds > toSeconds) {
      toSeconds = purchase.clockSeconds;
    }
  }
  return { fromSeconds, toSeconds };
}

/**
 * Ten rows always, on `composeMatchRecord`'s own floor shape — every
 * rostered hero gets a row, purchases or not (roster pre-seeding, the same
 * pattern `summariseMatchDamage` uses). `metadata` pairs to a row ordinally
 * by side (`sideIndex`'s own assumption, above); `purchases` pairs by
 * `buyerHeroId` directly, because the purchase stream carries hero identity
 * and metadata does not.
 */
export function composeItemisationTimeline(
  match: Match,
  purchases: readonly DerivedItemPurchase[] | undefined,
  metadata: readonly DerivedMatchMetadataPlayer[] | undefined,
): ItemisationTimeline {
  const { radiant, dire } = sideIndex(metadata);
  let radiantIndex = 0;
  let direIndex = 0;
  const byHero = purchasesByHero(purchases);

  const rows: TimelineRow[] = match.players.map((player) => {
    const meta = player.isRadiant ? radiant[radiantIndex++] : dire[direIndex++];
    return {
      heroId: player.heroId,
      isRadiant: player.isRadiant,
      steamAccountId: player.steamAccountId,
      purchases: byHero.get(player.heroId) ?? [],
      levelUps: meta?.levelUpTimes,
      abilityUpgrades: meta?.abilityUpgrades,
    };
  });

  return {
    axis: computeAxis(purchases, match.durationSeconds),
    rows,
  };
}

/**
 * The fraction of the shared axis one second sits at — `0` at the lower
 * bound, `1` at the upper, linear in between. NOT clamped to `[0, 1]`: a
 * moment that lands outside the axis returns a fraction outside that range
 * rather than being silently pulled back onto the visible timeline, which
 * would misreport WHEN it happened.
 *
 * Guards the degenerate axis — `fromSeconds === toSeconds` (every purchase
 * in the whole match landed on the same second, including the common case
 * of exactly one purchase total) — where the division has no answer;
 * returning `0` renders the single point rather than crashing the page.
 */
export function computeTimelinePosition(
  clockSeconds: number,
  axis: ItemisationTimeline["axis"],
): number {
  const span = axis.toSeconds - axis.fromSeconds;
  if (span === 0) return 0;
  return (clockSeconds - axis.fromSeconds) / span;
}
