import { sql } from "drizzle-orm";

import { mapStratzMatch } from "@dotacoach/dota-client";
import type { DerivedDamageEvent, DerivedModifierEvent } from "@dotacoach/core";

import { readParsedReplay } from "../corpus/readDerivedPlayback";
import { createPostgresDerivedReplayReader } from "../corpus/derivedReplayReader";
import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:death-state
 * ```
 *
 * SPEC-0045 §C, questions 1–3 and 7: **in what STATE did a hero die?** Over
 * every banked match that carries the modifier stream. 0 vendor calls.
 *
 * **The kill rule this serves is stated in the spec, before these numbers
 * existed:** if no state-at-death measure shows a mechanism, step 3 ships
 * NOTHING and the measurement is the deliverable. So this file is allowed to
 * come back empty, and an empty answer is the answer.
 *
 * It decides nothing on its own. It prints distributions; a detector spec is a
 * separate document that has to argue from them.
 */

/**
 * How far back from a death counts as «the state you died in».
 *
 * NOT a calibrated threshold and it owes no fire rate yet — it is the probe's
 * measurement window, and the whole point of the run is to see which window a
 * detector could justify. The printout sweeps three of them for that reason.
 */
const WINDOWS_SECONDS = [3, 5, 10];

/** The wire's own typed flags — no name matching, no invented list. */
function disableKind(event: DerivedModifierEvent): string | undefined {
  if (event.stunDuration !== undefined && event.stunDuration > 0) return "stun";
  if (event.rootModifier === true) return "root";
  if (event.silenceModifier === true) return "silence";
  if (event.motionControllerModifier === true) return "motion";
  return undefined;
}

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);
const replays = createPostgresDerivedReplayReader(db);

const rows = await db.execute<{ match_id: string }>(
  sql`select match_id::text from match_replay_derived where raw ? 'modifiers'`,
);
console.log(`${rows.length} banked match(es) carry the modifier stream\n`);

let deaths = 0;
let deathsWithVictimDamage = 0;
const disabledAt = new Map<number, number>();
const kinds = new Map<string, number>();
let bkbOwnedAndUnused = 0;
let bkbOwned = 0;
const bkbOnCooldown = new Map<number, number>();
const damageInWindow: number[] = [];
const sourcesInWindow: number[] = [];

for (const window of WINDOWS_SECONDS) disabledAt.set(window, 0);

for (const row of rows) {
  const matchId = Number(row.match_id);
  const cached = await cache.getMatch(matchId);
  if (cached === undefined || cached === null) continue;
  const match = mapStratzMatch(cached);
  const parsed = readParsedReplay(await replays.getDerived(matchId), match);
  if (parsed?.modifiers === undefined || parsed.heroDeaths === undefined)
    continue;

  // Indexed once per match: 40,000 events against 100 deaths is a scan per
  // death otherwise, and this loop already reads a whole corpus.
  const damageByVictim = new Map<number, DerivedDamageEvent[]>();
  for (const event of parsed.damage ?? []) {
    if (event.targetHeroId === undefined || event.targetIsSelf === true)
      continue;
    const list = damageByVictim.get(event.targetHeroId) ?? [];
    list.push(event);
    damageByVictim.set(event.targetHeroId, list);
  }
  const modifiersByBearer = new Map<number, DerivedModifierEvent[]>();
  for (const event of parsed.modifiers) {
    if (event.bearerHeroId === undefined || event.event !== "add") continue;
    if (disableKind(event) === undefined) continue;
    const list = modifiersByBearer.get(event.bearerHeroId) ?? [];
    list.push(event);
    modifiersByBearer.set(event.bearerHeroId, list);
  }

  for (const death of parsed.heroDeaths) {
    deaths += 1;
    const victim = death.victimHeroId;
    const at = death.timeSeconds;

    for (const window of WINDOWS_SECONDS) {
      const hit = (modifiersByBearer.get(victim) ?? []).some(
        (event) => event.timeSeconds <= at && event.timeSeconds >= at - window,
      );
      if (hit) disabledAt.set(window, (disabledAt.get(window) ?? 0) + 1);
    }
    for (const event of modifiersByBearer.get(victim) ?? []) {
      if (event.timeSeconds > at || event.timeSeconds < at - 5) continue;
      const kind = disableKind(event);
      if (kind !== undefined) kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    }

    const incoming = (damageByVictim.get(victim) ?? []).filter(
      (event) => event.timeSeconds <= at && event.timeSeconds >= at - 5,
    );
    if (incoming.length > 0) {
      deathsWithVictimDamage += 1;
      damageInWindow.push(incoming.reduce((sum, e) => sum + e.value, 0));
      sourcesInWindow.push(
        new Set(incoming.map((e) => e.attackerHeroId ?? -1)).size,
      );
    }

    // §C question 7: the ITEM half, which is what would make step 3 an
    // item-based source. Possession is `bought before the death`, and the pair
    // SPEC-0044 exists for is what makes «and did not use it» answerable.
    const boughtBkb = (parsed.itemPurchases ?? []).some(
      (purchase) =>
        purchase.buyerHeroId === victim &&
        purchase.item === "item_black_king_bar" &&
        purchase.timeSeconds < at,
    );
    if (boughtBkb) {
      bkbOwned += 1;
      const uses = (parsed.itemUses ?? []).filter(
        (use) =>
          use.userHeroId === victim && use.item === "item_black_king_bar",
      );
      const usedRecently = uses.some(
        (use) => use.timeSeconds <= at && use.timeSeconds >= at - 10,
      );
      if (!usedRecently) {
        bkbOwnedAndUnused += 1;
        // **The question that decides whether the finding is real.** «Owned a
        // BKB and did not use it» is not a mistake if the item was on
        // cooldown, and a detector that could not tell the two apart would be
        // the confident counterfactual `analysis-quality.md` bans. The
        // cooldown is patch-volatile, so this measures a SPREAD of candidate
        // values rather than asserting one.
        for (const cooldown of [60, 75, 90]) {
          const onCooldown = uses.some(
            (use) => use.timeSeconds < at && use.timeSeconds >= at - cooldown,
          );
          if (onCooldown)
            bkbOnCooldown.set(cooldown, (bkbOnCooldown.get(cooldown) ?? 0) + 1);
        }
      }
    }
  }
}

const pct = (n: number, of: number): string =>
  of === 0 ? "n/a" : `${((n / of) * 100).toFixed(1)}%`;
const median = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

console.log(`hero deaths: ${deaths}\n`);
console.log(
  "under a DISABLE when they died (any of stun/root/silence/motion):",
);
for (const window of WINDOWS_SECONDS) {
  const hit = disabledAt.get(window) ?? 0;
  console.log(`  within ${window}s   ${hit}  ${pct(hit, deaths)}`);
}
console.log("\n  by kind, 5s window (one death can carry several):");
for (const [kind, count] of [...kinds].sort((a, b) => b[1] - a[1])) {
  console.log(`    ${kind.padEnd(10)} ${count}`);
}

console.log(`\ndamage taken in the 5s before death:`);
console.log(
  `  deaths with any incoming damage logged  ${deathsWithVictimDamage}  ${pct(deathsWithVictimDamage, deaths)}`,
);
console.log(
  `  median damage                           ${median(damageInWindow)}`,
);
console.log(
  `  median distinct attackers               ${median(sourcesInWindow)}`,
);

console.log(`\nthe item half (§C question 7):`);
console.log(`  deaths where the victim had bought a BKB   ${bkbOwned}`);
console.log(
  `  …and had not used it in the last 10s       ${bkbOwnedAndUnused}  ${pct(bkbOwnedAndUnused, bkbOwned)}`,
);
console.log(
  `  …of THOSE, plausibly on cooldown (used it within N seconds before dying):`,
);
for (const cooldown of [60, 75, 90]) {
  const count = bkbOnCooldown.get(cooldown) ?? 0;
  console.log(
    `      N=${cooldown}s   ${count}  ${pct(count, bkbOwnedAndUnused)}  →  ${bkbOwnedAndUnused - count} deaths left standing`,
  );
}
process.exit(0);
