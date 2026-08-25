import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { sql } from "drizzle-orm";

import {
  HERO_CDN_NAMES,
  ITEM_MIN_SAMPLE,
  bracketPairKey,
  bracketPairLabel,
  coarseRoleOf,
  type Bracket,
  type DerivedItemPurchase,
  type DerivedModifierEvent,
  type MechanicFacts,
  type MechanicSnapshot,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createPostgresDerivedReplayReader } from "../corpus/derivedReplayReader";
import { readParsedReplay } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedStreamColumn, rawResidueColumn } from "../db/derivedPayload";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:item-matchup
 * ```
 *
 * SPEC-0053 §A — the three probes that must come back before any detector code
 * lands, each of which may STOP the spec. **0 vendor calls**: the durable
 * `matches` cache joined to our own parses, nothing else.
 *
 * Everything the run decides is fixed HERE, above the numbers, because a
 * threshold chosen after seeing the table is not a threshold:
 *
 *  - **§A.1** — toggling Power Treads either emits `DOTA_COMBATLOG_ITEM` or it
 *    does not. Per-owner-match counts in the TENS say toggles are in the stream
 *    and every «use count» for a toggle item is inflated; near-zero says they
 *    are not. Two controls print in the same table so the verdict is a
 *    comparison rather than a feeling: an activated item (BKB) and a consumable
 *    (TP scroll).
 *  - **§A.2** — activation rate per item key over owners, where an OWNER is a
 *    (match, hero) pair that bought the item at least once. Items nobody ever
 *    activates are the measured passive set, and no detector clause may read
 *    absence of uses as absence of the item there. `behavior` prints RAW beside
 *    each row: the bit decode is a cross-check candidate (VENDOR-INVENTORY
 *    row 18), never a dependency, so this run measures instead of decoding.
 *  - **§A.3** — the fire rate of each candidate card trigger. Below
 *    {@link TRIGGER_MIN_PER_100} per 100 covered slots a trigger is a card and
 *    not a detector: it ships as content only and its detector clause is
 *    dropped. Smallness alone never disqualifies — unmeasurable does.
 *
 * **The population is not «parse-covered».** `derivedIsComplete` means
 * positions + the creep log; the item streams are forward-only and never
 * backfilled, so a row can be parse-covered and carry neither. Every
 * denominator below is the stream that actually answers its question, and each
 * one is printed.
 *
 * **Where the trigger's knowledge comes from** (founder decision, 2026-08-12):
 * our own modifier stream, never a hand-written hero list and never a
 * `behavior`-bit decode. An ability earns a disable kind from the wire's OWN
 * typed flags — the same rule `deathStateProbe.ts` already uses — and earns a
 * hero from `sourceHeroId`, so nothing here rests on a name prefix. The only
 * name comparison in the file is an EXACT key match against Valve's committed
 * datafeed, which is a table lookup rather than an inference.
 */

/** Valve keys, all confirmed present in `data/mechanics-snapshot.json`. */
const TREADS_KEY = "item_power_treads";
const BKB_KEY = "item_black_king_bar";
const TP_KEY = "item_tpscroll";
const SENTRY_KEY = "item_ward_sentry";
const DUST_KEY = "item_dust";
/**
 * The combined ward stack. Counted and printed on its own line rather than
 * folded into sentries: a player holding a dispenser HAS sentries, and reading
 * «0 sentries bought» without it would repeat the TP-discipline mistake of
 * calling a purchase count a possession count (SPEC-0043's withdrawal).
 */
const DISPENSER_KEY = "item_ward_dispenser";

/**
 * The dispel candidates for trigger ③, pre-registered before the run.
 *
 * A list is content and this one is NOT reviewed yet — the run prints the
 * datafeed's own «dispel» matches beside it so a reviewer can see what the
 * list includes and what it leaves out. Nothing downstream may treat it as
 * settled before that review.
 */
const DISPEL_KEYS = [
  "item_cyclone",
  "item_wind_waker",
  "item_manta",
  "item_lotus_orb",
  "item_guardian_greaves",
] as const;

/**
 * §A.2's reporting floor. An item bought by fewer owners than this cannot
 * separate «never activated» from «rarely bought», so its row is counted out
 * and the count is printed rather than the row being silently missing.
 */
const ACTIVATION_MIN_OWNERS = 30;

/**
 * §A.3's STOP, taken from the spec text («below ~3 matches per 100 covered is
 * a card, not a detector»). Applied to SLOTS, which is the unit a report is
 * written in — stated here because the two rates differ by up to 10× and
 * quoting the flattering one would be the trap this file exists to avoid.
 */
const TRIGGER_MIN_PER_100 = 3;

/** Trigger ①'s composition bar, from the spec: «≥3 hard disables/silences». */
const DISABLE_HEAVY_MIN = 3;

/**
 * The duration split for every trigger's control, taken from the house
 * precedent rather than invented here: `TP_MIN_GAME_SECONDS` is 1800 and was
 * calibrated on this same corpus (SPEC-0043 §A). It is not a trigger
 * condition — it exists so a report can say how much of an unbought item is
 * really a statement about how long the game ran.
 */
const LONG_GAME_SECONDS = 1800;

/**
 * The hero-matched control's floor: a hero needs this many slots on BOTH sides
 * of the bar before its own lift is worth reading. Not a calibrated trigger
 * threshold — it is a reporting floor, and the count of admitted heroes prints
 * next to every number it produces.
 */
const HERO_CELL_MIN = 20;

type EffectKind = "stun" | "root" | "motion" | "silence" | "invisibility";

/** Which of them count as a HARD disable, frozen before the numbers. */
const HARD_DISABLE_KINDS: readonly EffectKind[] = ["stun", "root", "motion"];

/**
 * The wire's own typed flags — no name matching, no invented list. Unlike
 * `deathStateProbe.disableKind` this returns EVERY kind an entry carries: a
 * classification asks what an ability can do, not which label to print.
 */
function effectKinds(event: DerivedModifierEvent): EffectKind[] {
  const kinds: EffectKind[] = [];
  if (event.stunDuration !== undefined && event.stunDuration > 0)
    kinds.push("stun");
  if (event.rootModifier === true) kinds.push("root");
  if (event.motionControllerModifier === true) kinds.push("motion");
  if (event.silenceModifier === true) kinds.push("silence");
  if (event.invisibilityModifier === true) kinds.push("invisibility");
  return kinds;
}

/** What the modifier stream taught us about one ability. */
interface AbilityObservation {
  kinds: Set<EffectKind>;
  /** `sourceHeroId` → entries. More than one hero is real (Rubick steals). */
  heroes: Map<number, number>;
  entries: number;
}

/** One (match, viewer) pair — the unit a report is written in. */
interface SlotRecord {
  matchId: number;
  viewerHeroId: number;
  durationSeconds: number;
  bracketPair?: Bracket;
  role?: "core" | "support";
  enemyHeroIds: number[];
  enemyCoreHeroIds: number[];
  /** Enemy slots whose role did not resolve — they can only UNDERCOUNT. */
  enemyRolesUnresolved: number;
  /** Match-clock seconds of the first BKB purchase; absent = never bought. */
  bkbFirstClock?: number;
  sentries: number;
  dust: number;
  dispensers: number;
  dispels: number;
}

const percentile = (values: readonly number[], p: number): number => {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[
    Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  ]!;
};

const pct = (n: number, of: number): string =>
  of === 0 ? "n/a" : `${((n / of) * 100).toFixed(1)}%`;

const per100 = (n: number, of: number): string =>
  of === 0 ? "n/a" : ((n / of) * 100).toFixed(1);

const minutes = (seconds: number): string => (seconds / 60).toFixed(1);

function loadSnapshot(): MechanicSnapshot {
  return JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json"),
      "utf8",
    ),
  ) as MechanicSnapshot;
}

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}

const snapshot = loadSnapshot();
const abilityFacts = new Map<string, MechanicFacts>();
for (const facts of Object.values(snapshot.abilities))
  abilityFacts.set(facts.name, facts);
const itemFacts = new Map<string, MechanicFacts>();
for (const facts of Object.values(snapshot.items))
  itemFacts.set(facts.name, facts);

const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);
const replays = createPostgresDerivedReplayReader(db);

// Since SPEC-0085 (01.3-07) a decomposed row's streams may live in their own
// columns rather than in `raw` — either shape counts as present (CR-01 fix,
// the same pattern `disableCrowdProbe.ts` already uses), ORed per stream on
// the same terms the old `?|` array test intended.
const rawColumn = rawResidueColumn();
const itemPurchasesPresent = sql`(jsonb_exists(${rawColumn}, 'itemPurchases') OR ${derivedStreamColumn("itemPurchases")} IS NOT NULL)`;
const itemUsesPresent = sql`(jsonb_exists(${rawColumn}, 'itemUses') OR ${derivedStreamColumn("itemUses")} IS NOT NULL)`;
const modifiersPresent = sql`(jsonb_exists(${rawColumn}, 'modifiers') OR ${derivedStreamColumn("modifiers")} IS NOT NULL)`;

const rows = await db.execute<{ match_id: string }>(
  sql`select match_id::text from match_replay_derived
      where (${itemPurchasesPresent} OR ${itemUsesPresent} OR ${modifiersPresent})
      order by match_id`,
);

// §A.1 — per-owner-match use counts, keyed by item.
const useCounts = new Map<string, number[]>([
  [TREADS_KEY, []],
  [BKB_KEY, []],
  [TP_KEY, []],
]);
let treadsModifierEntries = 0;
/**
 * The heaviest treads owner-match, kept whole. §A.1's verdict rests on the
 * shape of this one row — an aggregate cannot tell 420 usages from 420
 * toggles — so the run prints the row rather than asking a reader to take the
 * maximum on trust.
 */
let heaviestToggle: { matchId: number; heroId: number; clocks: number[] } = {
  matchId: 0,
  heroId: 0,
  clocks: [],
};

// §A.2 — owners and activated owners, keyed by item.
const owners = new Map<string, number>();
const activatedOwners = new Map<string, number>();

// §A.3 — the classification, and the slots it will be applied to.
const abilities = new Map<string, AbilityObservation>();
const slots: SlotRecord[] = [];

const ledger = {
  matchesSwept: 0,
  matchesUncached: 0,
  matchesUnreadable: 0,
  matchesWithPurchases: 0,
  matchesWithUses: 0,
  matchesWithBoth: 0,
  matchesWithModifiers: 0,
  matchesWithoutBracket: 0,
  modifierAdds: 0,
  addsWithEffect: 0,
  effectWithoutAbilityName: 0,
  effectWithoutSourceHero: 0,
  effectFromItem: 0,
  effectNotInFeed: 0,
  bkbPreHornPurchases: 0,
};

for (const row of rows) {
  const matchId = Number(row.match_id);
  ledger.matchesSwept += 1;
  const cached = await cache.getMatch(matchId);
  if (cached === undefined || cached === null) {
    ledger.matchesUncached += 1;
    continue;
  }
  const match = mapStratzMatch(cached);
  let parsed;
  try {
    parsed = readParsedReplay(await replays.getDerived(matchId), match);
  } catch {
    // A shape error on ONE row degrades the report by one row, never aborts.
    ledger.matchesUnreadable += 1;
    continue;
  }
  if (parsed === undefined) continue;

  const purchases = parsed.itemPurchases;
  const uses = parsed.itemUses;
  if (purchases !== undefined) ledger.matchesWithPurchases += 1;
  if (uses !== undefined) ledger.matchesWithUses += 1;
  if (parsed.modifiers !== undefined) ledger.matchesWithModifiers += 1;

  // ---- §A.3 input: what the wire says each ability does, and whose it is.
  for (const event of parsed.modifiers ?? []) {
    if (event.event !== "add") continue;
    ledger.modifierAdds += 1;
    const kinds = effectKinds(event);
    if (kinds.length === 0) continue;
    ledger.addsWithEffect += 1;
    const ability = event.modifierAbility;
    if (ability === undefined) {
      ledger.effectWithoutAbilityName += 1;
      continue;
    }
    if (!abilityFacts.has(ability)) {
      // An exact key lookup in Valve's committed feed, not a name guess: this
      // is what keeps items (`item_sheepstick` and friends) out of a table
      // that claims to describe HERO KITS.
      if (itemFacts.has(ability)) ledger.effectFromItem += 1;
      else ledger.effectNotInFeed += 1;
      continue;
    }
    if (event.sourceHeroId === undefined) {
      ledger.effectWithoutSourceHero += 1;
      continue;
    }
    const observation = abilities.get(ability) ?? {
      kinds: new Set<EffectKind>(),
      heroes: new Map<number, number>(),
      entries: 0,
    };
    for (const kind of kinds) observation.kinds.add(kind);
    observation.heroes.set(
      event.sourceHeroId,
      (observation.heroes.get(event.sourceHeroId) ?? 0) + 1,
    );
    observation.entries += 1;
    abilities.set(ability, observation);
  }

  // ---- §A.1 and §A.2 need BOTH streams: with uses absent every item would
  // read as never activated, which is the absence-is-not-zero trap itself.
  if (purchases !== undefined && uses !== undefined) {
    ledger.matchesWithBoth += 1;
    const boughtBy = new Map<string, Set<number>>();
    for (const purchase of purchases) {
      const set = boughtBy.get(purchase.item) ?? new Set<number>();
      set.add(purchase.buyerHeroId);
      boughtBy.set(purchase.item, set);
    }
    const usedBy = new Map<string, Map<number, number>>();
    for (const use of uses) {
      const counts = usedBy.get(use.item) ?? new Map<number, number>();
      counts.set(use.userHeroId, (counts.get(use.userHeroId) ?? 0) + 1);
      usedBy.set(use.item, counts);
    }
    for (const [item, heroes] of boughtBy) {
      for (const heroId of heroes) {
        owners.set(item, (owners.get(item) ?? 0) + 1);
        const count = usedBy.get(item)?.get(heroId) ?? 0;
        if (count > 0)
          activatedOwners.set(item, (activatedOwners.get(item) ?? 0) + 1);
        const series = useCounts.get(item);
        if (series !== undefined) series.push(count);
        if (item === TREADS_KEY && count > heaviestToggle.clocks.length) {
          heaviestToggle = {
            matchId,
            heroId,
            clocks: uses
              .filter(
                (use) => use.item === TREADS_KEY && use.userHeroId === heroId,
              )
              .map((use) => use.clockSeconds),
          };
        }
      }
    }
    for (const event of parsed.modifiers ?? []) {
      if (event.modifierAbility === TREADS_KEY) treadsModifierEntries += 1;
    }
  }

  // ---- §A.3 population: one record per player slot of every match whose
  // purchase stream exists, because the purchase stream is what the detector
  // reads and its absence is the detector's own silence.
  if (purchases === undefined) continue;
  if (match.bracket === undefined) ledger.matchesWithoutBracket += 1;
  const byBuyer = new Map<number, DerivedItemPurchase[]>();
  for (const purchase of purchases) {
    const list = byBuyer.get(purchase.buyerHeroId) ?? [];
    list.push(purchase);
    byBuyer.set(purchase.buyerHeroId, list);
  }
  for (const player of match.players) {
    const mine = byBuyer.get(player.heroId) ?? [];
    const countOf = (key: string): number =>
      mine.filter((purchase) => purchase.item === key).length;
    const bkbClocks = mine
      .filter((purchase) => purchase.item === BKB_KEY)
      .map((purchase) => purchase.clockSeconds);
    const preHorn = bkbClocks.filter((clock) => clock < 0).length;
    ledger.bkbPreHornPurchases += preHorn;
    const positive = bkbClocks.filter((clock) => clock >= 0);
    const enemies = match.players.filter(
      (other) => other.isRadiant !== player.isRadiant,
    );
    slots.push({
      matchId,
      viewerHeroId: player.heroId,
      durationSeconds: match.durationSeconds,
      bracketPair:
        match.bracket === undefined ? undefined : bracketPairKey(match.bracket),
      role: coarseRoleOf(player),
      enemyHeroIds: enemies.map((enemy) => enemy.heroId),
      enemyCoreHeroIds: enemies
        .filter((enemy) => coarseRoleOf(enemy) === "core")
        .map((enemy) => enemy.heroId),
      enemyRolesUnresolved: enemies.filter(
        (enemy) => coarseRoleOf(enemy) === undefined,
      ).length,
      bkbFirstClock: positive.length === 0 ? undefined : Math.min(...positive),
      sentries: countOf(SENTRY_KEY),
      dust: countOf(DUST_KEY),
      dispensers: countOf(DISPENSER_KEY),
      dispels: DISPEL_KEYS.reduce((sum, key) => sum + countOf(key), 0),
    });
  }
}

// ---------------------------------------------------------------------------
// The classification, resolved after the sweep so every ability is judged on
// the whole corpus rather than on whichever match happened to come first.
// ---------------------------------------------------------------------------

/** hero id → the abilities of theirs we have SEEN carry each effect. */
const heroHardDisables = new Map<number, Set<string>>();
const heroSilences = new Map<number, Set<string>>();
const heroInvisibility = new Map<number, Set<string>>();
const multiHeroAbilities: { ability: string; modalShare: number }[] = [];

for (const [ability, observation] of abilities) {
  const ranked = [...observation.heroes].sort((a, b) => b[1] - a[1]);
  const [modalHero, modalEntries] = ranked[0]!;
  if (ranked.length > 1) {
    multiHeroAbilities.push({
      ability,
      modalShare: modalEntries / observation.entries,
    });
  }
  const add = (map: Map<number, Set<string>>): void => {
    const set = map.get(modalHero) ?? new Set<string>();
    set.add(ability);
    map.set(modalHero, set);
  };
  if (HARD_DISABLE_KINDS.some((kind) => observation.kinds.has(kind)))
    add(heroHardDisables);
  if (observation.kinds.has("silence")) add(heroSilences);
  if (observation.kinds.has("invisibility")) add(heroInvisibility);
}

const classifiedHeroes = new Set<number>([
  ...heroHardDisables.keys(),
  ...heroInvisibility.keys(),
  ...heroSilences.keys(),
]);

/**
 * The attribution's own check, and it costs nothing: a hero ability's Valve
 * name is prefixed with the hero's key, while the hero id above was derived
 * from `sourceHeroId` on the wire — two independent sources for one fact. The
 * run reports the agreement rate and NAMES every disagreement, because a
 * classifier that quietly mis-assigns abilities would corrupt every trigger
 * rate below while still printing a plausible table.
 */
const attribution = { checked: 0, agreed: 0, disagreements: [] as string[] };
for (const [ability, observation] of abilities) {
  const modalHero = [...observation.heroes].sort((a, b) => b[1] - a[1])[0]![0];
  const key = HERO_CDN_NAMES[modalHero];
  if (key === undefined) continue;
  attribution.checked += 1;
  if (ability.startsWith(key)) attribution.agreed += 1;
  else attribution.disagreements.push(`${ability} → ${key} (${modalHero})`);
}

/** Trigger ①'s count: distinct disabling/silencing abilities across the kits. */
const disableWeightOf = (heroIds: readonly number[]): number => {
  let total = 0;
  for (const heroId of heroIds) {
    // UNION, not a sum of two sizes. `effectKinds` returns every kind an entry
    // carries, so one ability can be both a hard disable and a silence and
    // would otherwise be counted twice — inflating the very weight the bar is
    // compared against. Found in review, 2026-08-12.
    const distinct = new Set<string>([
      ...(heroHardDisables.get(heroId) ?? []),
      ...(heroSilences.get(heroId) ?? []),
    ]);
    total += distinct.size;
  }
  return total;
};

// ---------------------------------------------------------------------------
// The BKB timing distribution, from our OWN corpus (ADR-0017), per bracket
// pair × coarse role — the same keying `item:benchmarks` already uses.
// ---------------------------------------------------------------------------

interface TimingCell {
  buyers: number;
  slots: number;
  p50: number;
  p75: number;
}
const timing = new Map<string, TimingCell>();
const timingSamples = new Map<string, { clocks: number[]; slots: number }>();
for (const slot of slots) {
  if (slot.bracketPair === undefined || slot.role === undefined) continue;
  const key = `${slot.bracketPair}|${slot.role}`;
  const sample = timingSamples.get(key) ?? { clocks: [], slots: 0 };
  sample.slots += 1;
  if (slot.bkbFirstClock !== undefined) sample.clocks.push(slot.bkbFirstClock);
  timingSamples.set(key, sample);
}
for (const [key, sample] of timingSamples) {
  // ADR-0017's floor, applied to BUYERS: the percentile is a statement about
  // when buyers buy, so the slots that never bought cannot thicken it.
  if (sample.clocks.length < ITEM_MIN_SAMPLE) continue;
  timing.set(key, {
    buyers: sample.clocks.length,
    slots: sample.slots,
    p50: percentile(sample.clocks, 50),
    p75: percentile(sample.clocks, 75),
  });
}

// ---------------------------------------------------------------------------
// Output — markdown, so every TABLE pastes into the spec unedited. The spec's
// prose around them (the behavior grouping in §A.2, the condensed control
// narrative in §A.3) is a human read of these tables and is NOT tool output —
// said here because a comment promising «unedited» would make an unauditable
// step look audited (review, 2026-08-12).
// ---------------------------------------------------------------------------

console.log(
  `# SPEC-0053 §A probe — \`pnpm probe:item-matchup\`, 0 vendor calls`,
);
console.log(
  `\nsnapshot patch **${snapshot.patch}** (taken ${snapshot.takenAt}); ` +
    `${ledger.matchesSwept} banked row(s) carry at least one of the three streams.\n`,
);
console.log("| population | matches |");
console.log("| --- | ---: |");
console.log(
  `| purchase stream (\`itemPurchases\`) | ${ledger.matchesWithPurchases} |`,
);
console.log(`| use stream (\`itemUses\`) | ${ledger.matchesWithUses} |`);
console.log(`| BOTH — the §A.1/§A.2 denominator | ${ledger.matchesWithBoth} |`);
console.log(
  `| modifier stream — the §A.3 classifier | ${ledger.matchesWithModifiers} |`,
);
console.log(`| not in the match cache (skipped) | ${ledger.matchesUncached} |`);
console.log(
  `| unreadable derived row (skipped) | ${ledger.matchesUnreadable} |`,
);

console.log(
  `\n## §A.1 — does toggling Power Treads emit \`DOTA_COMBATLOG_ITEM\`?`,
);
console.log(
  `\nOne row per OWNER-MATCH (a hero that bought the item in a match that ` +
    `carries both streams). The two controls are the verdict's yardstick.\n`,
);
console.log(
  "| item | owner-matches | zero uses | p50 | p90 | max | total uses |",
);
console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const [item, counts] of useCounts) {
  const zero = counts.filter((count) => count === 0).length;
  const total = counts.reduce((sum, count) => sum + count, 0);
  console.log(
    `| \`${item}\` | ${counts.length} | ${zero} (${pct(zero, counts.length)}) | ` +
      `${percentile(counts, 50)} | ${percentile(counts, 90)} | ` +
      `${counts.length === 0 ? "n/a" : Math.max(...counts)} | ${total} |`,
  );
}
const toggleClocks = [...heaviestToggle.clocks].sort((a, b) => a - b);
const toggleGaps = toggleClocks
  .slice(1)
  .map((clock, index) => clock - toggleClocks[index]!)
  .sort((a, b) => a - b);
console.log(
  `\nThe heaviest row, printed whole — an aggregate cannot tell 420 usages ` +
    `from 420 toggles, so the verdict rests on this shape:\n`,
);
console.log(
  `- match **${heaviestToggle.matchId}**, hero **${heaviestToggle.heroId}**, ` +
    `**${toggleClocks.length}** entries across ` +
    `**${new Set(toggleClocks).size}** distinct instants\n` +
    `- span ${minutes(toggleClocks[0] ?? 0)}–${minutes(toggleClocks.at(-1) ?? 0)} min; ` +
    `gap between consecutive entries: min ${toggleGaps[0] ?? 0}s, ` +
    `median ${percentile(toggleGaps, 50)}s, max ${toggleGaps.at(-1) ?? 0}s\n` +
    `- first 12 clocks: ${toggleClocks.slice(0, 12).join(", ")}`,
);
console.log(
  `\nCorroboration from the same parses, 0 extra work: modifier entries whose ` +
    `\`modifierAbility\` is exactly \`${TREADS_KEY}\` — **${treadsModifierEntries}**.`,
);

console.log(`\n## §A.2 — which items does anybody ever activate?`);
console.log(
  `\nOwner = a (match, hero) pair that bought the key at least once; activated ` +
    `= that pair has ≥1 \`ITEM\` entry for it. Rows below ` +
    `${ACTIVATION_MIN_OWNERS} owners are counted out, not hidden. \`behavior\` ` +
    `is Valve's raw bitfield, undecoded on purpose.\n`,
);
const activationRows = [...owners]
  .filter(([, count]) => count >= ACTIVATION_MIN_OWNERS)
  .map(([item, count]) => ({
    item,
    owners: count,
    activated: activatedOwners.get(item) ?? 0,
    behavior: itemFacts.get(item)?.behavior,
  }))
  .sort(
    (a, b) =>
      a.activated / a.owners - b.activated / b.owners || b.owners - a.owners,
  );
console.log("| item | owners | activated | rate | `behavior` |");
console.log("| --- | ---: | ---: | ---: | ---: |");
for (const row of activationRows) {
  console.log(
    `| \`${row.item}\` | ${row.owners} | ${row.activated} | ` +
      `${pct(row.activated, row.owners)} | ${row.behavior ?? "n/a"} |`,
  );
}
console.log(
  `\n${activationRows.length} of ${owners.size} bought keys clear the ` +
    `${ACTIVATION_MIN_OWNERS}-owner floor. The measured passive set is every ` +
    `row at 0.0%.`,
);

console.log(`\n## §A.3 — the classifier, before the triggers that read it`);
console.log(
  `\nBuilt from the modifier stream's own typed flags over ` +
    `${ledger.matchesWithModifiers} match(es). An ability is attributed to the ` +
    `hero that cast it most often; abilities cast by more than one hero are ` +
    `listed, because Rubick is real.\n`,
);
console.log("| step | entries |");
console.log("| --- | ---: |");
console.log(`| \`add\` entries seen | ${ledger.modifierAdds} |`);
console.log(
  `| carrying a stun/root/motion/silence/invisibility flag | ${ledger.addsWithEffect} |`,
);
console.log(
  `| dropped — no \`modifierAbility\` | ${ledger.effectWithoutAbilityName} |`,
);
console.log(
  `| dropped — the key is an ITEM in the feed | ${ledger.effectFromItem} |`,
);
console.log(
  `| dropped — the key is in neither feed table | ${ledger.effectNotInFeed} |`,
);
console.log(
  `| dropped — no \`sourceHeroId\` | ${ledger.effectWithoutSourceHero} |`,
);
console.log(`| abilities classified | ${abilities.size} |`);
console.log(
  `\nHeroes with at least one classified ability: **${classifiedHeroes.size}** ` +
    `(hard disable ${heroHardDisables.size}, silence ${heroSilences.size}, ` +
    `invisibility ${heroInvisibility.size}). Abilities seen from more than one ` +
    `hero: ${multiHeroAbilities.length}` +
    (multiHeroAbilities.length === 0
      ? "."
      : `, lowest modal share ${(Math.min(...multiHeroAbilities.map((entry) => entry.modalShare)) * 100).toFixed(1)}%.`),
);
console.log(
  `\nThe attribution checked against a second, independent source — Valve's ` +
    `own hero prefix on the ability name, against the \`sourceHeroId\` the ` +
    `wire carried: **${attribution.agreed} of ${attribution.checked}** agree ` +
    `(${pct(attribution.agreed, attribution.checked)}).` +
    (attribution.disagreements.length === 0
      ? ""
      : ` Every disagreement, named: ${attribution.disagreements.join("; ")}.`),
);
console.log(
  `\nA hero we have never seen simply does not count toward a trigger, so an ` +
    `unclassified draft can only make a trigger fire LESS. That is the safe ` +
    `direction, and it is why no fallback list exists here.`,
);

console.log(`\n### The BKB timing distribution from our own corpus (ADR-0017)`);
console.log(
  `\nCells below \`ITEM_MIN_SAMPLE\` = ${ITEM_MIN_SAMPLE} BUYERS are ABSENT, ` +
    `never present with thin numbers.\n`,
);
console.log("| bracket pair | role | slots | buyers | buy share | p50 | p75 |");
console.log("| --- | --- | ---: | ---: | ---: | ---: | ---: |");
for (const [key, sample] of [...timingSamples].sort()) {
  const [pair, role] = key.split("|") as [Bracket, string];
  const cell = timing.get(key);
  console.log(
    `| ${bracketPairLabel(pair)} | ${role} | ${sample.slots} | ` +
      `${sample.clocks.length} | ${pct(sample.clocks.length, sample.slots)} | ` +
      (cell === undefined
        ? `— | — | *absent: ${sample.clocks.length} < ${ITEM_MIN_SAMPLE}* |`
        : `${minutes(cell.p50)} min | ${minutes(cell.p75)} min |`),
  );
}

console.log(`\n### The three triggers`);
console.log(
  `\nThe unit is a SLOT — one (match, viewer) pair, which is what one report ` +
    `is written about. ${slots.length} slot(s) sit on the purchase stream. ` +
    `The STOP is ${TRIGGER_MIN_PER_100} per 100 covered slots.\n`,
);

interface TriggerSpec {
  label: string;
  /** Slots the question can be ASKED about at all — the role gate. */
  eligible: (slot: SlotRecord) => boolean;
  /** How much of the composition this draft carries — the bar's quantity. */
  weight: (slot: SlotRecord) => number;
  /** The bar the spec (or the candidate card) names. */
  bar: number;
  /** Every bar the sweep asks, so «the bar is wrong» becomes a measurement. */
  sweep: readonly number[];
  /** The purchase gap. */
  gap: (slot: SlotRecord) => boolean;
  note?: string;
}

const isRootAbility = (ability: string): boolean =>
  abilities.get(ability)?.kinds.has("root") === true;

const triggers: TriggerSpec[] = [
  {
    label: "① BKB — core viewer, enemy cores' disabling abilities",
    eligible: (slot) => slot.role === "core",
    weight: (slot) => disableWeightOf(slot.enemyCoreHeroIds),
    bar: DISABLE_HEAVY_MIN,
    sweep: [3, 4, 5, 6, 8, 10, 12, 15],
    gap: (slot) => slot.bkbFirstClock === undefined,
  },
  {
    label: "② Detection — invisibility heroes in the enemy draft",
    eligible: () => true,
    weight: (slot) =>
      slot.enemyHeroIds.filter((id) => heroInvisibility.has(id)).length,
    bar: 1,
    sweep: [1, 2, 3],
    gap: (slot) =>
      slot.sentries === 0 && slot.dust === 0 && slot.dispensers === 0,
  },
  {
    label: "③ Dispel — enemy cores' silencing/rooting abilities",
    eligible: () => true,
    weight: (slot) =>
      slot.enemyCoreHeroIds.reduce((sum, id) => {
        // Union for the same reason `disableWeightOf` unions: a rooting
        // ability that also silences is ONE ability, not two.
        const distinct = new Set<string>([
          ...(heroSilences.get(id) ?? []),
          ...[...(heroHardDisables.get(id) ?? [])].filter(isRootAbility),
        ]);
        return sum + distinct.size;
      }, 0),
    bar: 1,
    sweep: [1, 2, 3, 4, 6],
    gap: (slot) => slot.dispels === 0,
    note: `dispel list, pre-registered and NOT reviewed: ${DISPEL_KEYS.join(", ")}`,
  },
];

console.log(
  "| trigger | eligible | fires | gap present | per 100 covered | verdict |",
);
console.log("| --- | ---: | ---: | ---: | ---: | --- |");
const controls: string[] = [];
for (const trigger of triggers) {
  const eligible = slots.filter(trigger.eligible);
  const holds = (slot: SlotRecord): boolean =>
    trigger.weight(slot) >= trigger.bar;
  const fires = eligible.filter(holds);
  const control = eligible.filter((slot) => !holds(slot));
  const gap = fires.filter(trigger.gap);
  const controlGap = control.filter(trigger.gap);
  const rate = slots.length === 0 ? 0 : (gap.length / slots.length) * 100;
  const verdict =
    rate >= TRIGGER_MIN_PER_100
      ? "**above the floor**"
      : `below ${TRIGGER_MIN_PER_100} → card only`;
  console.log(
    `| ${trigger.label} (bar ${trigger.bar}) | ${eligible.length} | ${fires.length} | ${gap.length} | ` +
      `**${per100(gap.length, slots.length)}** | ${verdict} |`,
  );

  // The control that decides whether the COMPOSITION is doing any work: the
  // same gap measured where the trigger does NOT hold. The precedent is the
  // travel-boots confound (SPEC-0043), where a role-matched control turned a
  // finding into a withdrawal.
  const longGames = fires.filter(
    (slot) => slot.durationSeconds >= LONG_GAME_SECONDS,
  );
  const shortGames = fires.filter(
    (slot) => slot.durationSeconds < LONG_GAME_SECONDS,
  );
  const liftOf = (pool: readonly SlotRecord[], bar: number): number => {
    const above = pool.filter((slot) => trigger.weight(slot) >= bar);
    const below = pool.filter((slot) => trigger.weight(slot) < bar);
    if (above.length === 0 || below.length === 0) return NaN;
    return (
      (above.filter(trigger.gap).length / above.length -
        below.filter(trigger.gap).length / below.length) *
      100
    );
  };
  const signed = (value: number): string =>
    Number.isNaN(value)
      ? "n/a"
      : `${value >= 0 ? "+" : ""}${value.toFixed(1)} pp`;
  // Long games only, because a disable-heavy draft may simply take longer and
  // an expensive item is likelier the longer the game runs — without this the
  // lift below could be a duration artefact wearing a decision's clothes.
  const longPool = eligible.filter(
    (slot) => slot.durationSeconds >= LONG_GAME_SECONDS,
  );
  const sweepRows = trigger.sweep.map((bar) => {
    const above = eligible.filter((slot) => trigger.weight(slot) >= bar);
    const below = eligible.filter((slot) => trigger.weight(slot) < bar);
    const aboveGap = above.filter(trigger.gap).length;
    const belowGap = below.filter(trigger.gap).length;
    return (
      `| ${bar}${bar === trigger.bar ? " **(the spec's bar)**" : ""} | ${above.length} | ` +
      `${pct(above.length, eligible.length)} | ${pct(aboveGap, above.length)} | ` +
      `${pct(belowGap, below.length)} | ${signed(liftOf(eligible, bar))} | ` +
      `${signed(liftOf(longPool, bar))} |`
    );
  });
  // The hero-matched control. A negative lift across the pooled corpus could
  // still be a MIX effect — the heroes that meet a disable-heavy draft may
  // simply be different heroes. This asks the same question inside one hero,
  // which is the only form in which «did the draft change this player's
  // decision» has an answer. The precedent is SPEC-0043's role-matched
  // control, which is what turned that finding into a withdrawal.
  const byHero = new Map<number, SlotRecord[]>();
  for (const slot of eligible) {
    const list = byHero.get(slot.viewerHeroId) ?? [];
    list.push(slot);
    byHero.set(slot.viewerHeroId, list);
  }
  const heroMatched = (
    bar: number,
  ): { heroes: number; positive: number; weighted: number } => {
    const lifts: { lift: number; slots: number }[] = [];
    for (const heroSlots of byHero.values()) {
      const above = heroSlots.filter((slot) => trigger.weight(slot) >= bar);
      const below = heroSlots.filter((slot) => trigger.weight(slot) < bar);
      if (above.length < HERO_CELL_MIN || below.length < HERO_CELL_MIN)
        continue;
      lifts.push({
        slots: heroSlots.length,
        lift:
          (above.filter(trigger.gap).length / above.length -
            below.filter(trigger.gap).length / below.length) *
          100,
      });
    }
    return {
      heroes: lifts.length,
      positive: lifts.filter((entry) => entry.lift > 0).length,
      weighted:
        lifts.length === 0
          ? NaN
          : lifts.reduce((sum, entry) => sum + entry.lift * entry.slots, 0) /
            lifts.reduce((sum, entry) => sum + entry.slots, 0),
    };
  };
  // The spec's own bar first; then the sweep's most BALANCED bar, because a
  // bar that 92% of drafts clear leaves no hero with a control side and would
  // report «n/a» as if the question had not been asked.
  const balancedBar = [...trigger.sweep].sort(
    (a, b) =>
      Math.abs(
        eligible.filter((slot) => trigger.weight(slot) >= a).length /
          Math.max(eligible.length, 1) -
          0.5,
      ) -
      Math.abs(
        eligible.filter((slot) => trigger.weight(slot) >= b).length /
          Math.max(eligible.length, 1) -
          0.5,
      ),
  )[0]!;
  const atSpecBar = heroMatched(trigger.bar);
  const atBalanced = heroMatched(balancedBar);
  const heroLine = (
    bar: number,
    result: { heroes: number; positive: number; weighted: number },
  ): string =>
    `bar ${bar}: ${result.heroes} hero(es) with ≥${HERO_CELL_MIN} slots on both sides, ` +
    `sample-weighted lift **${Number.isNaN(result.weighted) ? "n/a" : `${result.weighted >= 0 ? "+" : ""}${result.weighted.toFixed(1)} pp`}**, ` +
    `positive on ${result.positive}`;

  controls.push(
    `**${trigger.label}**\n` +
      `\n| control | slots | gap present | rate |\n| --- | ---: | ---: | ---: |\n` +
      `| trigger HOLDS at bar ${trigger.bar} | ${fires.length} | ${gap.length} | **${pct(gap.length, fires.length)}** |\n` +
      `| trigger does NOT hold (same eligible pool) | ${control.length} | ${controlGap.length} | ${pct(controlGap.length, control.length)} |\n` +
      `| — of the firing slots, games ≥ ${LONG_GAME_SECONDS / 60}:00 | ${longGames.length} | ${longGames.filter(trigger.gap).length} | ${pct(longGames.filter(trigger.gap).length, longGames.length)} |\n` +
      `| — of the firing slots, games < ${LONG_GAME_SECONDS / 60}:00 | ${shortGames.length} | ${shortGames.filter(trigger.gap).length} | ${pct(shortGames.filter(trigger.gap).length, shortGames.length)} |\n` +
      `\nThe bar swept, so «the bar is wrong» is a measurement rather than an excuse:\n\n` +
      `| bar | slots at or above | share of eligible | gap above | gap below | lift | lift, games ≥ ${LONG_GAME_SECONDS / 60}:00 |\n` +
      `| ---: | ---: | ---: | ---: | ---: | ---: | ---: |\n` +
      `${sweepRows.join("\n")}\n` +
      `\nHero-matched — the same question inside ONE hero, which is the only ` +
      `form in which «did the draft change this player's decision» has an ` +
      `answer:\n\n- ${heroLine(trigger.bar, atSpecBar)}` +
      (balancedBar === trigger.bar
        ? ""
        : `\n- ${heroLine(balancedBar, atBalanced)}`) +
      (trigger.note === undefined ? "" : `\n\n${trigger.note}`),
  );
}

// ①'s second arm, which the spec allows («or after minute X, X from our own
// bracket benchmarks») and which is a different quantity from the first: it
// asks about a player who DID buy.
const lateArm = slots.filter((slot) => {
  if (slot.role !== "core") return false;
  if (disableWeightOf(slot.enemyCoreHeroIds) < DISABLE_HEAVY_MIN) return false;
  if (slot.bkbFirstClock === undefined) return false;
  if (slot.bracketPair === undefined) return false;
  const cell = timing.get(`${slot.bracketPair}|core`);
  return cell !== undefined && slot.bkbFirstClock > cell.p75;
});
const detectionSupports = slots.filter(
  (slot) =>
    slot.role === "support" &&
    slot.enemyHeroIds.some((id) => heroInvisibility.has(id)) &&
    slot.sentries === 0 &&
    slot.dust === 0 &&
    slot.dispensers === 0,
);

console.log(`\n### The controls — where each trigger's rate comes from`);
console.log(
  `\nA rate without its control says nothing: «half the corpus does X» is a ` +
    `fact about Dota, not about a player. Each block below prints the same gap ` +
    `where the composition does NOT hold, and the duration split, because an ` +
    `unbought expensive item is partly a statement about how long the game ran.\n`,
);
for (const block of controls) console.log(`${block}\n`);
console.log(
  `**①'s late arm** (bought, but after the bracket-pair cell's p75): ` +
    `${lateArm.length} slots, ${per100(lateArm.length, slots.length)} per 100 ` +
    `covered.\n\n**②'s support-only arm**: ${detectionSupports.length} slots, ` +
    `${per100(detectionSupports.length, slots.length)} per 100 covered.`,
);

console.log(`\n### The ambiguity ledger`);
console.log(
  `\nWhat the triggers could NOT see. Every line here is a reason a rate above ` +
    `is a LOWER bound.\n`,
);
const unresolvedViewer = slots.filter((slot) => slot.role === undefined).length;
const unresolvedEnemies = slots.reduce(
  (sum, slot) => sum + slot.enemyRolesUnresolved,
  0,
);
const unclassifiedEnemies = new Set(
  slots.flatMap((slot) =>
    slot.enemyHeroIds.filter((heroId) => !classifiedHeroes.has(heroId)),
  ),
);
console.log("| gap | count |");
console.log("| --- | ---: |");
console.log(
  `| slots whose own coarse role did not resolve | ${unresolvedViewer} |`,
);
console.log(
  `| enemy slots whose coarse role did not resolve | ${unresolvedEnemies} |`,
);
console.log(
  `| matches with no bracket (no timing cell can apply) | ${ledger.matchesWithoutBracket} |`,
);
console.log(
  `| distinct enemy heroes with no classified ability | ${unclassifiedEnemies.size} |`,
);
console.log(
  `| BKB purchases before the horn (excluded from the timing) | ${ledger.bkbPreHornPurchases} |`,
);

console.log(`\n### The datafeed's own «dispel» rows, for the trigger ③ review`);
console.log(
  `\nDerived from Valve's committed description text, printed so a reviewer ` +
    `can see what the pre-registered list includes and what it omits. Not used ` +
    `by any number above.\n`,
);
const dispelCandidates = [...itemFacts.values()]
  .filter((facts) => /dispel/i.test(facts.desc))
  .map((facts) => facts.name)
  .sort();
console.log(
  `${dispelCandidates.length} item(s): ${dispelCandidates.join(", ")}`,
);

await db.$client.end();
