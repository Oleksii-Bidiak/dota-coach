import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { heroName, summariseMatchDamage } from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { readParsedReplay } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:referee-disagreement` — which side is wrong when our damage total
 * sits ABOVE Valve's own counter? **0 vendor calls.**
 *
 * SPEC-0055 measured, on the 16 matches whose replay is still on disk, that 42
 * of 160 hero rows read HIGHER than the `m_flHeroDamage` extracted from the
 * replay, and named two candidates without separating them:
 *
 *  1. the entity census SAMPLES every 500 updates, so the extracted counter is
 *     the last sample rather than the final tick — the referee would be low and
 *     our sum right;
 *  2. the SPEC-0048 kill edge over-credits — a summon or dominated creep whose
 *     damage Valve files elsewhere — and our sum would be wrong, on a page whose
 *     entire purpose is agreeing with the client.
 *
 * **A third number separates them and it is already ours.** STRATZ's per-player
 * `heroDamage` is in the match cache, costs nothing, and — unlike the replay —
 * cannot expire. Under (1) it agrees with OUR sum; under (2) it agrees with the
 * CENSUS. It is validated before it is trusted, on the rows of these same
 * matches where our sum and the census already agree: a vendor number that
 * cannot reproduce those cannot arbitrate the rest.
 *
 * Unlike the SPEC-0055 probe, this one deliberately IMPORTS the shipped path
 * (`summariseMatchDamage`, which since SPEC-0058 credits each entry to the hero
 * its own `damageSource` names). It is not judging that rule's internals — it is
 * asking whether the number the product actually shows agrees with two outside
 * counters, so re-deriving it locally would measure the wrong thing.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
/**
 * The replay-extracted counter, as SPEC-0055's probe banked it.
 *
 * Read from the cache rather than re-extracted: the values are frozen in
 * `docs/specs/0055-ownership-census-exclusion.md` too, so this run needs no
 * `.dem` and no Go toolchain — which is the whole point of doing this half
 * first.
 */
const REFEREE_CACHE = join(HERE, "../../../../data/referee-hero-damage.json");

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
if (!existsSync(REFEREE_CACHE)) {
  console.error(
    `no referee cache at ${REFEREE_CACHE} — run \`pnpm probe:census-exclusion\` first ` +
      "(it extracts m_flHeroDamage from the replays still on disk)",
  );
  process.exit(1);
}

const num = (value: number): string => value.toLocaleString("en-US");
const pct = (part: number, whole: number): string =>
  `${((100 * part) / Math.max(whole, 1)).toFixed(1)}%`;

const cache: Record<string, Record<string, number>> = JSON.parse(
  readFileSync(REFEREE_CACHE, "utf8"),
) as Record<string, Record<string, number>>;

interface Row {
  matchId: number;
  heroId: number;
  /** What the product shows: own hand + owned units (SPEC-0048 `total`). */
  ours: number;
  /** `m_flHeroDamage` off the replay entity state (sampled). */
  census: number;
  /** STRATZ's cached per-player number. */
  vendor?: number;
}

const db = createDb(env.DATABASE_URL);

try {
  const rows: Row[] = [];
  const missing: number[] = [];

  for (const matchId of Object.keys(cache).map(Number)) {
    const [record] = await db
      .select({ derived: derivedPayload(), matchRaw: matches.raw })
      .from(matchReplayDerived)
      .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId))
      .where(eq(matchReplayDerived.matchId, matchId))
      .limit(1);
    if (record === undefined) {
      missing.push(matchId);
      continue;
    }
    const match = mapStratzMatch(record.matchRaw);
    const parsed = readParsedReplay(record.derived, match);
    if (parsed?.damage === undefined) {
      missing.push(matchId);
      continue;
    }
    const summary = summariseMatchDamage(
      parsed.damage,
      match.players.map((player) => player.heroId),
    );
    const perHero = cache[String(matchId)] ?? {};
    for (const hero of summary.heroes) {
      const census = perHero[String(hero.heroId)];
      if (census === undefined) continue;
      const vendor = match.players.find(
        (player) => player.heroId === hero.heroId,
      )?.heroDamage;
      rows.push({
        matchId,
        heroId: hero.heroId,
        ours: hero.total,
        census,
        ...(vendor === undefined ? {} : { vendor }),
      });
    }
  }

  console.log(
    "# Who is wrong when our damage total sits above Valve's counter?\n",
  );
  console.log(
    "`pnpm probe:referee-disagreement`, **0 vendor calls**, no `.dem` and no Go " +
      "toolchain — the replay-extracted counter is read from the cache " +
      "SPEC-0055 banked, and the third number is the STRATZ `heroDamage` " +
      "already in the match cache.\n",
  );
  console.log(
    `${rows.length} hero rows over ${Object.keys(cache).length} matches` +
      `${missing.length === 0 ? "" : ` (${missing.length} match(es) unreadable: ${missing.join(", ")})`}.\n`,
  );

  // -------------------------------------------------------------- validation
  const agreeing = rows.filter((row) => row.ours === row.census);
  const withVendor = agreeing.filter((row) => row.vendor !== undefined);
  const vendorMatches = withVendor.filter((row) => row.vendor === row.ours);
  console.log("## The vendor number, validated before it arbitrates\n");
  console.log(
    "The rows where our sum and the replay's counter ALREADY agree. On these " +
      "there is nothing to arbitrate, so they measure the arbitrator: a " +
      "`heroDamage` that cannot reproduce a number both other sources agree on " +
      "has no standing on the rows where they differ.\n",
  );
  console.log(
    `- rows where ours == census: **${agreeing.length}** of ${rows.length}\n` +
      `- of those, the vendor carries a number: **${withVendor.length}**\n` +
      `- of those, the vendor reproduces it EXACTLY: **${vendorMatches.length}** ` +
      `(${pct(vendorMatches.length, withVendor.length)})\n`,
  );
  const arbiterMisses = withVendor.filter((row) => row.vendor !== row.ours);
  if (arbiterMisses.length > 0) {
    // Named, not summarised into a rate: these are the rows where the
    // arbitrator is demonstrably wrong, and whoever reads a verdict below has
    // to know what it is capable of.
    console.log("Where the arbitrator itself missed:\n");
    console.log("| match | hero | ours == census | vendor | off by |");
    console.log("| ---: | --- | ---: | ---: | ---: |");
    for (const row of arbiterMisses) {
      console.log(
        `| ${row.matchId} | ${heroName(row.heroId)} (${row.heroId}) | ${num(row.ours)} | ` +
          `${num(row.vendor ?? 0)} | ${num((row.vendor ?? 0) - row.ours)} |`,
      );
    }
    console.log("");
  }

  // --------------------------------------------------------------- the 42
  const above = rows.filter((row) => row.ours > row.census);
  const below = rows.filter((row) => row.ours < row.census);
  console.log("## The disputed rows\n");
  console.log(
    `**${above.length}** rows read above the replay's counter and ` +
      `**${below.length}** below it. For each, the vendor either sides with our ` +
      "sum (the census sampled low) or with the census (we over-credit).\n",
  );

  const verdictOf = (row: Row): string => {
    if (row.vendor === undefined) return "vendor silent";
    if (row.vendor === row.ours) return "ours";
    if (row.vendor === row.census) return "census";
    return "neither";
  };

  console.log(
    "| match | hero | ours | census (replay) | vendor (STRATZ) | vendor sides with |",
  );
  console.log("| ---: | --- | ---: | ---: | ---: | :-- |");
  for (const row of [...above, ...below].sort(
    (a, b) => Math.abs(b.ours - b.census) - Math.abs(a.ours - a.census),
  )) {
    console.log(
      `| ${row.matchId} | ${heroName(row.heroId)} (${row.heroId}) | ${num(row.ours)} | ` +
        `${num(row.census)} | ${row.vendor === undefined ? "—" : num(row.vendor)} | ` +
        `${verdictOf(row)} |`,
    );
  }
  console.log("");

  /**
   * The arbitrator's standing is PER MATCH, not pooled.
   *
   * A vendor that reproduces every undisputed row of match X and misses three
   * of match Y has full standing on X and none on Y — pooling those into one
   * rate would either discard fifteen good matches or launder one bad one.
   */
  const trusted = new Set<number>();
  for (const matchId of Object.keys(cache).map(Number)) {
    const undisputed = withVendor.filter((row) => row.matchId === matchId);
    if (undisputed.length === 0) continue;
    if (undisputed.every((row) => row.vendor === row.ours))
      trusted.add(matchId);
  }
  console.log(
    `**The arbitrator's standing is per match**: it reproduces every undisputed ` +
      `row on **${trusted.size} of ${Object.keys(cache).length}** matches. The ` +
      "tally below counts only those; rows from the rest are listed above but " +
      "carry no verdict, because a source that is wrong on a match it should " +
      "know cannot settle that match's disputes.\n",
  );

  const tally = new Map<string, number>();
  for (const row of [...above, ...below]) {
    if (!trusted.has(row.matchId)) continue;
    const verdict = verdictOf(row);
    tally.set(verdict, (tally.get(verdict) ?? 0) + 1);
  }
  console.log("| vendor sides with | rows |");
  console.log("| --- | ---: |");
  for (const [verdict, count] of [...tally].sort((a, b) => b[1] - a[1])) {
    console.log(`| ${verdict} | ${count} |`);
  }
  console.log("");

  const forOurs = tally.get("ours") ?? 0;
  const forCensus = tally.get("census") ?? 0;
  const neither = tally.get("neither") ?? 0;
  console.log("## Reading\n");
  console.log(
    `- **census sampled low** (our sum is right): ${forOurs} rows\n` +
      `- **we over-credit** (a real defect in the shipped view): ${forCensus} rows\n` +
      `- **neither** — three different numbers, so this row is a separate ` +
      `question: ${neither} rows\n`,
  );
  const decided = forOurs + forCensus;
  console.log(
    forCensus === 0
      ? "Every decided row says the census sampled low. Nothing here accuses " +
          "the shipped sum.\n"
      : `**${forCensus} of ${decided} decided rows say the shipped sum is too ` +
          "high**, and that is a defect claim about a page whose whole purpose " +
          "is agreeing with the client — it needs its own line, not a footnote " +
          "here. What this probe canNOT do is say WHY: it compares three " +
          "totals and never opens a single damage entry.\n",
  );
  console.log(
    neither > 0
      ? `${neither} row(s) have three different numbers and belong to neither ` +
          "explanation. They are named above rather than dropped.\n"
      : "",
  );
  console.log(
    "**The remaining route, and it is the one with a deadline**: an un-sampled " +
      "`m_flHeroDamage` (the `censusSampleEvery` knob in " +
      "`services/replay-parser/internal/parse/census.go`) read off a match rich " +
      "in «census» verdicts would settle the halves against each other without " +
      "a vendor at all. It needs a `.dem` on disk, which these matches still " +
      "have and cannot get back.\n",
  );
} finally {
  await db.$client.end();
}
