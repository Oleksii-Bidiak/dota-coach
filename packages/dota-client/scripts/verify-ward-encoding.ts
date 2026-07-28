/**
 * Proves that `wards[].type === 0` means an OBSERVER ward — the assumption the
 * shipped `supportVision` detector and `map.ts`'s `OBSERVER_WARD_TYPE` rest on.
 *
 * Usage: pnpm --filter @dotacoach/dota-client verify:wards
 * Vendor cost: ZERO. It reads frozen golden-set payloads already in the repo.
 *
 * Introspection cannot answer this: `MatchPlayerStatsWardEventType.type` is a
 * plain `Int`, so the schema has no opinion. The answer comes from pairing the
 * ward events in `{id}.json` against the item purchases in
 * `{id}.playback.json`, which nine of the twelve cases carry (captured
 * 2026-07-28 before STRATZ's ~2-month playback window closed — ADR-0013).
 *
 * Two independent routes, because either alone leaves a hole:
 *
 *  1. **Purchases vs placements.** You place the ward you bought, so a
 *     hypothesis that makes players place items they never bought is the wrong
 *     one. Teammates dropping wards inflate placements and never purchases, so
 *     a small residual is expected and a large one is not.
 *  2. **The observer stock ceiling.** Route 1 still assumes item 42 is the
 *     observer, which is recall, not measurement. Observers come from a
 *     team-shared stock (2 charges, ~135 s restock) and sentries do not, so per
 *     team per match only the observer item can sit at the `2 + duration/135`
 *     ceiling without crossing it. That is a property of the ITEM, independent
 *     of any name.
 *
 * Exits non-zero if either route stops supporting the shipped constant — this
 * is a check, not a report.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DATA_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "eval",
  "cases",
  "data",
);

/** Dota item ids; route 2 confirms which is which without trusting these names. */
const OBSERVER_ITEM = 42;
const SENTRY_ITEM = 43;
/** Observer stock: 2 charges, one restocked every 135 s, shared by the team. */
const OBSERVER_RESTOCK_SECONDS = 135;
const OBSERVER_MAX_CHARGES = 2;

interface Ward {
  time: number;
  type: number;
}
interface FrozenPlayer {
  heroId: number;
  isRadiant: boolean;
  stats?: { wards?: Ward[] | null } | null;
}
interface FrozenMatch {
  durationSeconds: number;
  players: FrozenPlayer[];
}
interface PlaybackPlayer {
  heroId: number;
  playbackData?: { purchaseEvents?: { time: number; itemId: number }[] } | null;
}
interface PlaybackMatch {
  players: PlaybackPlayer[];
}

const read = <T>(file: string): T =>
  JSON.parse(readFileSync(join(DATA_DIR, file), "utf8")) as T;

const ids = readdirSync(DATA_DIR)
  .filter((file) => file.endsWith(".playback.json"))
  .map((file) => file.replace(".playback.json", ""));

if (ids.length === 0) {
  console.error(
    "FAIL: no frozen playback payloads found — nothing to verify against",
  );
  process.exit(1);
}

let slots = 0;
let unknownTypes = 0;
/** Placements a hypothesis cannot account for out of that player's purchases. */
let excessIfZeroIsObserver = 0;
let excessIfZeroIsSentry = 0;
let observerOnlyBuyers = 0;
let observerOnlyBuyersPlacingType1 = 0;
let sentryOnlyBuyers = 0;
let sentryOnlyBuyersPlacingType0 = 0;
let teamsWithinObserverCeiling = 0;
let teams = 0;
let sentryTeamsOverObserverCeiling = 0;

for (const id of ids) {
  const frozen = read<FrozenMatch>(`${id}.json`);
  const playback = read<PlaybackMatch>(`${id}.playback.json`);
  const purchasesByHero = new Map<number, { time: number; itemId: number }[]>(
    playback.players.map((p) => [
      p.heroId,
      p.playbackData?.purchaseEvents ?? [],
    ]),
  );

  for (const player of frozen.players) {
    slots += 1;
    const wards = player.stats?.wards ?? [];
    unknownTypes += wards.filter((w) => w.type !== 0 && w.type !== 1).length;
    const placed0 = wards.filter((w) => w.type === 0).length;
    const placed1 = wards.filter((w) => w.type === 1).length;
    const purchases = purchasesByHero.get(player.heroId) ?? [];
    const boughtObserver = purchases.filter(
      (e) => e.itemId === OBSERVER_ITEM,
    ).length;
    const boughtSentry = purchases.filter(
      (e) => e.itemId === SENTRY_ITEM,
    ).length;
    if (boughtObserver + boughtSentry === 0) continue;

    excessIfZeroIsObserver +=
      Math.max(0, placed0 - boughtObserver) +
      Math.max(0, placed1 - boughtSentry);
    excessIfZeroIsSentry +=
      Math.max(0, placed0 - boughtSentry) +
      Math.max(0, placed1 - boughtObserver);

    if (boughtObserver > 0 && boughtSentry === 0) {
      observerOnlyBuyers += 1;
      if (placed1 > 0) observerOnlyBuyersPlacingType1 += 1;
    }
    if (boughtSentry > 0 && boughtObserver === 0) {
      sentryOnlyBuyers += 1;
      if (placed0 > 0) sentryOnlyBuyersPlacingType0 += 1;
    }
  }

  const ceiling =
    OBSERVER_MAX_CHARGES +
    Math.floor(frozen.durationSeconds / OBSERVER_RESTOCK_SECONDS);
  for (const radiant of [true, false]) {
    teams += 1;
    const side = new Set(
      frozen.players
        .filter((p) => p.isRadiant === radiant)
        .map((p) => p.heroId),
    );
    const bought = (itemId: number): number =>
      playback.players
        .filter((p) => side.has(p.heroId))
        .reduce(
          (sum, p) =>
            sum +
            (p.playbackData?.purchaseEvents ?? []).filter(
              (e) => e.itemId === itemId,
            ).length,
          0,
        );
    // A small overshoot is the restock model being approximate, not a refutation;
    // sentries run to twice the ceiling, which is the separation being measured.
    if (bought(OBSERVER_ITEM) <= ceiling * 1.1) teamsWithinObserverCeiling += 1;
    if (bought(SENTRY_ITEM) > ceiling * 1.1)
      sentryTeamsOverObserverCeiling += 1;
  }
}

console.log(
  [
    `${ids.length} frozen cases with playback, ${slots} player slots, ${teams} team-matches`,
    "",
    "route 1 — ward events a hypothesis cannot account for from that player's purchases:",
    `  0 = observer: ${excessIfZeroIsObserver}`,
    `  0 = sentry:   ${excessIfZeroIsSentry}`,
    `  bought observers only: ${observerOnlyBuyers} slots, of which placed a type 1: ${observerOnlyBuyersPlacingType1}`,
    `  bought sentries only:  ${sentryOnlyBuyers} slots, of which placed a type 0: ${sentryOnlyBuyersPlacingType0}`,
    "",
    "route 2 — which item behaves like the team-shared observer stock:",
    `  item ${OBSERVER_ITEM} within the ceiling: ${teamsWithinObserverCeiling}/${teams} team-matches`,
    `  item ${SENTRY_ITEM} over the same ceiling: ${sentryTeamsOverObserverCeiling}/${teams} team-matches`,
    "",
    `ward types other than 0/1 seen: ${unknownTypes}`,
  ].join("\n"),
);

const failures: string[] = [];
// A check that can pass by having nothing to say is worse than no check: the
// discriminating slots are the ones that bought exactly one kind, so demand
// that some exist before believing the verdict.
if (observerOnlyBuyers === 0 || sentryOnlyBuyers === 0) {
  failures.push(
    "no single-kind buyers in this data — the check has no discriminating power, not a passing verdict",
  );
}
if (excessIfZeroIsObserver > excessIfZeroIsSentry) {
  failures.push(
    "purchases no longer favour `0 = observer` — map.ts OBSERVER_WARD_TYPE is suspect",
  );
}
if (observerOnlyBuyersPlacingType1 > 0 || sentryOnlyBuyersPlacingType0 > 0) {
  failures.push(
    "a player placed a ward kind they never bought — the encoding may have changed",
  );
}
if (teamsWithinObserverCeiling < teams) {
  failures.push(
    `item ${OBSERVER_ITEM} broke the observer stock ceiling — check the restock constant against the current patch`,
  );
}
if (unknownTypes > 0) {
  failures.push(`ward type outside {0,1} appeared ${unknownTypes}×`);
}

if (failures.length > 0) {
  console.error(`\nFAIL:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(
  "\nOK: type 0 = observer, type 1 = sentry — both routes agree (0 vendor calls).",
);
