import {
  composeEconomyCurves,
  composeItemisationTimeline,
  composeMatchRecord,
  displayNameForKey,
  goldLostBy,
  heroName,
  pairGoldLostSteps,
  toMinuteIndex,
  type DerivedHeroDeath,
  type DerivedItemPurchase,
  type DerivedGoldLostStep,
  type DerivedMatchMetadataPlayer,
  type EconomyCurves,
  type ItemisationTimeline,
  type MatchRecordRow,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";
import type { DerivedReplayReader } from "../corpus/derivedReplayReader";
import {
  readDerivedGoldLostSteps,
  readDerivedHeroDeaths,
  readDerivedItemPurchases,
  readDerivedMatchMetadataPlayers,
} from "../corpus/readDerivedPlayback";

/**
 * «Табло» (Phase 7, D-07). The parity-FLOOR tracer's service layer, in
 * `damageService.ts`'s own shape — but `no-parse` here is NOT `damageService`'s
 * "nothing to show": D-05 makes the floor structurally uncuttable, so the ten
 * rows come from `deps.cache` alone and render regardless of `coverage`.
 * `no-metadata-stream` is the stream-specific member — never `damageService`'s
 * `no-damage-stream` reused — for a row parsed before this stream existed.
 */
export type MatchRecordCoverage =
  "ok" | "no-match" | "no-parse" | "no-metadata-stream";

/** A row with the display name attached, so the web stays thin. */
export interface MatchRecordResponseRow extends MatchRecordRow {
  heroName: string;
}

/**
 * D-13's economy tab (07-05 Task 3): one death, on the SAME minute axis the
 * curves use. `minuteIndex` is set HERE, at the service edge, by
 * `toMinuteIndex` — never in the component, which reads the field it is
 * given and performs no arithmetic on `clockSeconds` (criterion 3).
 *
 * `goldLost` is a bare number, never a comparison or an average (D-17) —
 * present only when a `goldLostSteps` entry paired to this death within
 * SPEC-0067 §A.1's own window; absent otherwise, never `0` (a death with an
 * empty pocket is a real reading, not a missing one — see
 * `pairGoldLostSteps`'s own doc comment).
 */
export interface EconomyDeathMarker {
  heroId: number;
  clockSeconds: number;
  minuteIndex: number;
  goldLost?: number;
}

/** One purchase, on the same minute axis and the same "no arithmetic in the
 * component" contract as `EconomyDeathMarker`. */
export interface EconomyPurchaseMarker {
  heroId: number;
  clockSeconds: number;
  minuteIndex: number;
  /** Valve's own item key, e.g. `item_blink` — prettified at the render edge. */
  item: string;
}

/**
 * D-09's itemisation timeline (Phase 7, 07-07): one purchase with a display
 * name attached HERE, at the service edge — `packages/core`'s own
 * `TimelinePurchase` carries only Valve's key (ADR-0011: naming is a
 * render-time concern, and core stays free of it), the same split
 * `MatchRecordResponseRow.heroName` already draws for hero names.
 */
export interface ItemisationPurchaseResponse {
  item: string;
  itemName: string;
  clockSeconds: number;
}

/** One player's timeline row, on the response side — `TimelineRow` from
 * `packages/core` with its purchases widened to carry a display name each. */
export interface ItemisationTimelineResponseRow {
  heroId: number;
  isRadiant: boolean;
  steamAccountId?: number;
  purchases: ItemisationPurchaseResponse[];
  levelUps?: readonly number[];
  abilityUpgrades?: readonly number[];
}

/** The whole timeline, response-shaped — the same single top-level `axis`
 * `ItemisationTimeline` from `packages/core` carries, unchanged. */
export interface ItemisationTimelineResponse {
  axis: ItemisationTimeline["axis"];
  rows: ItemisationTimelineResponseRow[];
}

export interface MatchRecordResult {
  coverage: MatchRecordCoverage;
  rows: MatchRecordResponseRow[];
  /**
   * D-13's economy tab (07-05 Task 2): the same `matchMetadataPlayers` read
   * this service already does for `rows` above, reused rather than a second
   * endpoint or a second read of the same column.
   */
  curves: EconomyCurves;
  deaths: EconomyDeathMarker[];
  purchases: EconomyPurchaseMarker[];
  /**
   * D-09's itemisation timeline (07-07): the same `matchMetadataPlayers` and
   * `itemPurchases` reads this service already does above, composed into
   * ten rows on one shared axis by `composeItemisationTimeline` — no new
   * stream, no fourth endpoint.
   */
  itemisation: ItemisationTimelineResponse;
}

const EMPTY_CURVES: EconomyCurves = { netWorth: [], level: [] };
const EMPTY_ITEMISATION: ItemisationTimelineResponse = {
  axis: { fromSeconds: 0, toSeconds: 0 },
  rows: [],
};

/**
 * Valve's own display name where one exists (SPEC-0047), the mechanically
 * prettified key where it does not — the same fallback
 * `EconomyCurveSection.tsx`'s `prettifyItem` already established client-side
 * for the economy tab's purchase markers. Kept here rather than shared: this
 * plan's naming happens at the SERVICE edge (unlike 07-05's markers, which
 * stay raw keys and prettify in the component), so the two call sites answer
 * different questions about where naming belongs.
 */
function prettifyItemKey(item: string): string {
  return (
    displayNameForKey(item) ?? item.replace(/^item_/, "").replace(/_/g, " ")
  );
}

/** Attaches `itemName` to every purchase — the ONLY shape difference from
 * `packages/core`'s own `ItemisationTimeline`, which carries no display
 * names by design (ADR-0011). */
function withDisplayNames(
  timeline: ItemisationTimeline,
): ItemisationTimelineResponse {
  return {
    axis: timeline.axis,
    rows: timeline.rows.map((row) => ({
      heroId: row.heroId,
      isRadiant: row.isRadiant,
      steamAccountId: row.steamAccountId,
      levelUps: row.levelUps,
      abilityUpgrades: row.abilityUpgrades,
      purchases: row.purchases.map((purchase) => ({
        item: purchase.item,
        itemName: prettifyItemKey(purchase.item),
        clockSeconds: purchase.clockSeconds,
      })),
    })),
  };
}

/**
 * Attaches a paired gold cost to each death (07-01 Task 3's ruling: the
 * gold-lost pin is retired — the alignment is validated and D-17 governs
 * bare-number display, never a comparison). Deliberately NOT read through a
 * still-standing pin: the stream this reads is a DIFFERENT one from the
 * hero-resource stream's own pin, which stays untouched by this ruling.
 */
function deathMarkersWithGoldCost(
  heroDeaths: readonly DerivedHeroDeath[],
  goldLostSteps: readonly DerivedGoldLostStep[],
): EconomyDeathMarker[] {
  const alignment = pairGoldLostSteps(goldLostSteps, heroDeaths);
  const goldLostByDeath = new Map<DerivedHeroDeath, number>();
  for (const pair of alignment.pairs) {
    goldLostByDeath.set(pair.death, goldLostBy(pair));
  }
  return heroDeaths.map((death) => ({
    heroId: death.victimHeroId,
    clockSeconds: death.clockSeconds,
    minuteIndex: toMinuteIndex(death.clockSeconds),
    goldLost: goldLostByDeath.get(death),
  }));
}

function purchaseMarkers(
  itemPurchases: readonly DerivedItemPurchase[],
): EconomyPurchaseMarker[] {
  return itemPurchases.map((purchase) => ({
    heroId: purchase.buyerHeroId,
    clockSeconds: purchase.clockSeconds,
    minuteIndex: toMinuteIndex(purchase.clockSeconds),
    item: purchase.item,
  }));
}

export async function buildMatchRecord(
  deps: { cache: VendorCache; replays?: DerivedReplayReader },
  matchId: number,
): Promise<MatchRecordResult> {
  const rawMatch = await deps.cache.getMatch(matchId);
  if (rawMatch === undefined || rawMatch === null) {
    return {
      coverage: "no-match",
      rows: [],
      curves: EMPTY_CURVES,
      deaths: [],
      purchases: [],
      itemisation: EMPTY_ITEMISATION,
    };
  }
  const match = mapStratzMatch(rawMatch);

  const withFloor = (
    coverage: MatchRecordCoverage,
    metadata?: readonly DerivedMatchMetadataPlayer[],
    heroDeaths?: readonly DerivedHeroDeath[],
    itemPurchases?: readonly DerivedItemPurchase[],
    goldLostSteps?: readonly DerivedGoldLostStep[],
  ): MatchRecordResult => ({
    coverage,
    rows: composeMatchRecord(match, metadata).rows.map((row) => ({
      ...row,
      heroName: heroName(row.heroId),
    })),
    curves: composeEconomyCurves(match, metadata),
    deaths: deathMarkersWithGoldCost(heroDeaths ?? [], goldLostSteps ?? []),
    purchases: purchaseMarkers(itemPurchases ?? []),
    // D-09: the roster pre-seed and the axis-duration fallback both live in
    // `composeItemisationTimeline` itself — an absent `itemPurchases` still
    // yields ten rows with empty `purchases` arrays and an axis spanning the
    // match's own duration, never a dropped field.
    itemisation: withDisplayNames(
      composeItemisationTimeline(match, itemPurchases, metadata),
    ),
  });

  // D-05: the ten floor rows come from `match` alone — `composeMatchRecord`
  // renders them with `metadata` undefined, never an empty list, the moment
  // the replay was never parsed at all. This is the one line that must
  // never become `{ coverage: "no-parse", rows: [] }` — that would delete
  // the parity floor on every match whose replay is unparsed, which
  // `matchRecordRoutes.test.ts` pins by name.
  if (deps.replays === undefined) return withFloor("no-parse");

  // The narrow SELECT (01.5-06) — never the composed payload that OOM-killed
  // Postgres on a fully-banked row (STATE.md, 2026-08-29). Widened for
  // 07-05 Task 3's markers (`heroDeaths`, `itemPurchases`) and, because the
  // founder's own ruling retired the gold-lost pin (07-01 Task 3,
  // 2026-09-04), `goldLostSteps` too — four named columns, never the
  // composed payload.
  const raw = await deps.replays.getStreams(matchId, [
    "matchMetadataPlayers",
    "heroDeaths",
    "itemPurchases",
    "goldLostSteps",
  ]);
  if (raw === undefined) return withFloor("no-parse");

  const metadata = readDerivedMatchMetadataPlayers(raw, matchId);
  const heroDeaths = readDerivedHeroDeaths(raw, matchId);
  const itemPurchases = readDerivedItemPurchases(raw, matchId);
  const goldLostSteps = readDerivedGoldLostSteps(raw, matchId);
  if (metadata === undefined) {
    return withFloor(
      "no-metadata-stream",
      undefined,
      heroDeaths,
      itemPurchases,
      goldLostSteps,
    );
  }

  return withFloor("ok", metadata, heroDeaths, itemPurchases, goldLostSteps);
}
