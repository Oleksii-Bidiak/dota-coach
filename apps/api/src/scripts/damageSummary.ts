import { parseArgs } from "node:util";

import { mapStratzMatch } from "@dotacoach/dota-client";
import { ownedUnitOwners, summariseMatchDamage } from "@dotacoach/core";

import { readParsedReplay } from "../corpus/readDerivedPlayback";
import { createPostgresReplayStore } from "../corpus/postgresReplayStore";
import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm damage:summary -- --match <matchId>
 * ```
 *
 * The banked damage stream of one match, summarised (SPEC-0046 §C). **0 vendor
 * calls** — it reads `match_replay_derived` and the match cache, nothing else.
 *
 * **Why this exists rather than only the route.** The stream is forward-only,
 * so the matches that carry it today are public-cohort games the operator is
 * not in — and the player route is session-scoped by design. Without this
 * command SPEC-0046 would ship a screen with no way to look at it until the
 * weekly run banks a game the operator actually played.
 *
 * It prints the same `summariseMatchDamage` output the route serves, so a
 * disagreement between them is a bug in one of two callers rather than two
 * implementations drifting.
 */
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { match: { type: "string" } },
});

const matchId = Number(values.match);
if (!Number.isSafeInteger(matchId) || matchId <= 0) {
  console.error("usage: pnpm damage:summary -- --match <matchId>");
  process.exit(2);
}

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — the banked rows live there");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);
const replays = createPostgresReplayStore(db);
const cache = createPostgresVendorCache(db);

const cached = await cache.getMatch(matchId);
if (cached === undefined || cached === null) {
  console.error(`match ${matchId} is not in the cache`);
  process.exit(1);
}
const match = mapStratzMatch(cached);
const raw = await replays.getDerived(matchId);
if (raw === undefined) {
  console.error(`match ${matchId} has no derived replay row`);
  process.exit(1);
}

const parsed = readParsedReplay(raw, match);
if (parsed?.damage === undefined) {
  // The distinction the whole read edge exists to keep: this row predates
  // SPEC-0045, which is a different statement from "this match had no damage".
  console.error(
    `match ${matchId} carries no damage stream — the row predates SPEC-0045. ` +
      `If its .dem is still on disk, pnpm replay:reparse-local fixes that.`,
  );
  process.exit(1);
}

const summary = summariseMatchDamage(
  parsed.damage,
  match.players.map((player) => player.heroId),
  ownedUnitOwners(parsed, match.players),
);

const pad = (value: number, width: number): string =>
  String(value).padStart(width);

console.log(`match ${matchId} — ${summary.events} damage entries\n`);
// `TOTAL` leads because it is the number the Dota client shows; the two columns
// behind it say whose hands did the work. Header and row are padded
// independently, so they move together or the table lies.
console.log(
  `  ${"hero".padEnd(6)}${"TOTAL".padStart(9)}${"→heroes".padStart(9)}${"owned".padStart(8)}` +
    `${"←heroes".padStart(9)}${"→bldgs".padStart(9)}${"→other".padStart(9)}${"→illus".padStart(8)}${"self".padStart(8)}  top sources`,
);
for (const hero of summary.heroes) {
  const sources = hero.bySource
    .slice(0, 3)
    .map((source) => `${source.inflictor} ${source.value}`)
    .join(", ");
  console.log(
    `  ${pad(hero.heroId, 4)}  ${pad(hero.total, 9)}${pad(hero.dealtToHeroes, 9)}${pad(hero.fromOwnedUnits, 8)}` +
      `${pad(hero.takenFromHeroes, 9)}` +
      `${pad(hero.dealtToBuildings, 9)}${pad(hero.dealtToOther, 9)}${pad(hero.dealtToIllusions, 8)}${pad(hero.selfInflicted, 8)}  ${sources}`,
  );
}

// Printed always, including when empty, because its SIZE is the point. Since
// SPEC-0048 the summons whose owner the banked edge resolves are NOT here — they
// are in their owner's `owned` column — so what remains is what belongs to
// nobody, plus the summons that never last-hit anything and so never earned a
// banked (name, owner) pair.
console.log(
  `\n  damage by units that resolve to no owner (creeps, towers, unseen summons):`,
);
const shown = summary.unattributed.slice(0, 10);
for (const row of shown) {
  console.log(
    `    ${row.unit.padEnd(44)} ${pad(row.value, 9)}  (${row.events})`,
  );
}
if (summary.unattributed.length > shown.length) {
  console.log(
    `    … and ${summary.unattributed.length - shown.length} more unit(s)`,
  );
}
process.exit(0);
