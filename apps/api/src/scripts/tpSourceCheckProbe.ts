import { type DerivedItemPurchase, type Match } from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { readDerivedItemPurchases } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * Do WE under-log TP-scroll purchases? (2026-08-10.) **0 vendor calls** — both
 * sides come from rows already banked.
 *
 *   pnpm probe:tp-source
 *
 * Why this exists, and it is a correction to my own conclusion. The item-use
 * measurement found 56 of 56 zero-buyers teleporting anyway (411 teleports on
 * zero purchases) and I recorded that as confirming a free scroll on respawn.
 * Two explanations fit that evidence, not one:
 *
 *   A. the game grants scrolls (the founder's claim), or
 *   B. our purchase stream MISSES some TP purchases.
 *
 * Valve's patch notes do not settle it — 7.07 gives only a STARTING scroll and
 * 7.20 says "You still must purchase Town Portal Scrolls from shops as usual"
 * — so the sanctioned source (ADR-0015 rule 5) leaves B open, and B would also
 * mean the shipped purchase stream is incomplete for every item measurement,
 * not just this one.
 *
 * The test: for a match carrying BOTH our parsed stream and the vendor's
 * `stats.itemPurchases`, compare per-hero TP counts. Our stream missing what
 * the vendor sees is evidence for B; both agreeing while uses still exceed
 * purchases leaves A standing.
 *
 * **This deliberately compares COUNTS across sources, which SPEC-0042 §D bans
 * for a FINDING.** The ban exists because the replay logs components, recipes
 * and the dispenser pseudo-item while the vendor does not. `item_tpscroll` is a
 * component of nothing and has no recipe, and — decisively — this is a
 * diagnostic about our own completeness, never a number shown to anybody. The
 * same shape §F used when it treated STRATZ as ground truth for the decode.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

/** Valve's item id for the scroll, from `data/mechanics-snapshot.json` (7.41d)
 * — the same id space STRATZ uses, verified 6 of 6 in the SPEC-0042 probe. */
const TP_ITEM_ID = 46;
const TP_KEY = "item_tpscroll";

interface VendorPurchase {
  itemId: number;
}

const db = createDb(env.DATABASE_URL);

try {
  const rows = await db
    .select({
      matchId: matchReplayDerived.matchId,
      derived: derivedPayload(),
      matchRaw: matches.raw,
    })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId));

  let bothSides = 0;
  let heroSlots = 0;
  let agree = 0;
  let oursFewer = 0;
  let oursMore = 0;
  let vendorTotal = 0;
  let ourTotal = 0;
  const examples: string[] = [];

  for (const row of rows) {
    const matchId = Number(row.matchId);
    let purchases: DerivedItemPurchase[] | undefined;
    let match: Match;
    try {
      purchases = readDerivedItemPurchases(row.derived, matchId);
      match = mapStratzMatch(row.matchRaw);
    } catch {
      continue;
    }
    if (purchases === undefined) continue;

    const rawPlayers = ((row.matchRaw as Record<string, unknown>).players ??
      []) as Record<string, unknown>[];
    // A match counts only when the VENDOR side exists at all — otherwise an
    // absent payload would read as "the vendor saw zero", which is the
    // fabricated-zero mistake this repo keeps catching.
    const vendorPresent = rawPlayers.some((player) => {
      const stats = player.stats as { itemPurchases?: unknown } | undefined;
      return (
        Array.isArray(stats?.itemPurchases) && stats.itemPurchases.length > 0
      );
    });
    if (!vendorPresent) continue;
    bothSides += 1;

    match.players.forEach((player, index) => {
      const rawPlayer = rawPlayers[index];
      if (rawPlayer === undefined) return;
      const rawAccount = rawPlayer.steamAccountId;
      if (
        typeof rawAccount === "number" &&
        rawAccount !== player.steamAccountId
      ) {
        return;
      }
      const stats = rawPlayer.stats as
        { itemPurchases?: VendorPurchase[] } | undefined;
      const vendorList = stats?.itemPurchases;
      if (!Array.isArray(vendorList)) return;

      const vendorTp = vendorList.filter(
        (purchase) => purchase.itemId === TP_ITEM_ID,
      ).length;
      // Our side counted the way the shipped finder counts it, minus the
      // window filter: this asks what the STREAM contains, not what the
      // finder admits.
      const ourTp = new Set(
        purchases
          .filter(
            (purchase) =>
              purchase.buyerHeroId === player.heroId &&
              purchase.item === TP_KEY,
          )
          .map((purchase) => purchase.timeSeconds),
      ).size;

      heroSlots += 1;
      vendorTotal += vendorTp;
      ourTotal += ourTp;
      if (ourTp === vendorTp) agree += 1;
      else if (ourTp < vendorTp) {
        oursFewer += 1;
        if (examples.length < 10) {
          examples.push(
            `  match ${matchId} hero ${player.heroId}: ours ${ourTp}, vendor ${vendorTp}`,
          );
        }
      } else oursMore += 1;
    });
  }

  console.log(
    "## Probe report — do we under-log TP purchases? (`pnpm probe:tp-source`, 0 vendor calls)\n",
  );
  if (bothSides === 0) {
    console.log(
      "**No match carries BOTH our parsed purchase stream and the vendor's\n" +
        "`stats.itemPurchases`.** That is the expected state and it is itself the\n" +
        "result: STRATZ serves the deep payload only for matches IT parsed (5 of\n" +
        "521 public rows, measured 2026-08-09), and our purchase stream lives\n" +
        "almost entirely on the public draw. So this cross-check cannot run on\n" +
        "today's corpus, and the under-logging hypothesis stays OPEN rather than\n" +
        "refuted — which is the honest state to record.",
    );
  } else {
    console.log(
      `**Frame:** ${bothSides} matches carry both sides; ${heroSlots} hero-slots compared.`,
    );
    console.log(
      `\n| verdict | slots |\n| --- | --- |\n` +
        `| identical counts | ${agree} (${((100 * agree) / heroSlots).toFixed(1)}%) |\n` +
        `| ours FEWER than vendor | ${oursFewer} |\n` +
        `| ours MORE than vendor | ${oursMore} |`,
    );
    console.log(
      `\nTotals: ours ${ourTotal}, vendor ${vendorTotal}` +
        (vendorTotal === 0
          ? ""
          : ` (${((100 * ourTotal) / vendorTotal).toFixed(1)}% of the vendor's).`),
    );
    if (examples.length > 0) {
      console.log(
        "\nSlots where our stream saw fewer:\n" + examples.join("\n"),
      );
    }
    console.log(
      "\n**Reading it:** ours consistently fewer ⇒ the stream under-logs and the\n" +
        "free-grant conclusion is unsupported. Counts agreeing while uses still\n" +
        "exceed purchases ⇒ the scrolls really do arrive from somewhere else.",
    );
  }
} finally {
  await db.$client.end();
}
