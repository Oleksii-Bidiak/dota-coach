/**
 * Which combat-log field carries a PURCHASED ITEM? — the field probe.
 *
 * ```
 * pnpm probe:item-field -- --match <id>          # ~2 OpenDota calls, keeps the .dem
 * pnpm probe:item-field -- --match <id> --expect # 0 calls: print STRATZ's answer only
 * ```
 *
 * **Why this exists.** `probe:item-decisions` (2026-08-08) showed item purchases
 * clear the banality gate — 161 of 178 frequent ids sit below |r| 0.3 against
 * GPM, against SPEC-0039's 0.801. The open half was the COMPARISON axis, and on
 * 2026-08-09 that turned out to be blocked rather than merely unmeasured:
 * STRATZ serves `stats.itemPurchases` only for matches IT parsed, and it parses
 * essentially none of a rank-stratified public sample (measured: the whole deep
 * payload — `itemPurchases`, `laneReport`, `towerDeaths`, `pickBans`,
 * `radiantNetworthLeads` — is present on 1137/1615 account matches, 300/300
 * etalon matches, and 5 of 521 public ones, all four fields moving as one
 * block). A refetch cannot fix it: every cached match already carries the v2
 * marker, so `refetch:v2` has an empty pending set and would re-request the
 * same nulls.
 *
 * The replay does not have that problem. `DOTA_COMBATLOG_PURCHASE` (type 11) is
 * in every `.dem` we can download, and our parser reads none of it — so item
 * purchases from the replay would work on any match, exactly as the lane duel
 * does, and that is what makes a bracket axis reachable.
 *
 * **What is NOT known, and is the whole question.** `CMsgDOTACombatLogEntry`
 * has 78 fields and none of them is named for an item
 * (`dota_shared_enums.proto:792`). So the field that carries it is a fact about
 * this build, and the repo has already paid for guessing at one: SPEC-0037 read
 * a DEATH entry's `value` as gold, and it is not gold — it agreed with STRATZ's
 * bounty on 1.1% of 1,415 aligned events. This probe therefore prints every
 * candidate field both raw and name-resolved (`--dump-combatlog`, extended
 * 2026-08-09) and decides nothing by inspection.
 *
 * **The verdict comes from the join.** The chosen match must be one STRATZ DID
 * parse, so the replay's decoded sequence can be checked against
 * `stats.itemPurchases` for the same ten players — the cross-source shape §F
 * used to decode 101 npcIds. Agreement is the evidence; a plausible-looking
 * dump is not.
 *
 * **Keeps the `.dem`.** `replay:acquire` deletes it after a successful parse and
 * asserts `deleted === parsed`; a flag that broke that invariant for a
 * diagnostic would be trading a safety mechanism for convenience, so this probe
 * downloads its own copy and leaves it for the operator to `rm`. It is an
 * operator CLI and never an endpoint — same fair-play boundary as SPEC-0037 §A.
 */
import { createWriteStream, statSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";

import { createOpenDotaClient } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createPostgresCallBudget } from "../budget/callBudget";
import { createDb } from "../db";
import { matches } from "../db/schema";
import { loadEnv, loadEnvFiles, vendorCaps } from "../env";

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    match: { type: "string" },
    expect: { type: "boolean" },
  },
});

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const matchId = Number(values.match);
if (!Number.isInteger(matchId) || matchId <= 0) {
  fail("Usage: pnpm probe:item-field -- --match <id> [--expect]");
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail("DATABASE_URL is not set — the expected purchases come from the cache");
}

const db = createDb(env.DATABASE_URL!);

/** The vendor's answer for the same match, so the decode has something to agree with. */
async function printExpected(): Promise<number> {
  const [row] = await db
    .select({ raw: matches.raw })
    .from(matches)
    .where(eq(matches.matchId, matchId))
    .limit(1);
  if (row === undefined) {
    fail(`match ${matchId} is not in the cache — pick one that is`);
  }
  const raw = row!.raw as {
    players?: {
      heroId?: number;
      steamAccountId?: number;
      stats?: { itemPurchases?: { time: number; itemId: number }[] | null };
    }[];
  };
  const players = raw.players ?? [];
  console.log(`\n## STRATZ says, for match ${matchId} (0 vendor calls)\n`);
  let total = 0;
  for (const player of players) {
    const purchases = player.stats?.itemPurchases;
    if (!Array.isArray(purchases) || purchases.length === 0) {
      console.log(`  hero ${player.heroId ?? "?"}: NO itemPurchases`);
      continue;
    }
    total += purchases.length;
    const first = purchases
      .slice()
      .sort((a, b) => a.time - b.time)
      .slice(0, 8)
      .map((p) => `${p.itemId}@${p.time}s`)
      .join(" ");
    console.log(
      `  hero ${String(player.heroId ?? "?").padStart(3)}: ` +
        `${String(purchases.length).padStart(3)} purchases — first 8: ${first}`,
    );
  }
  console.log(`\n  total purchase events: ${total}`);
  return total;
}

const repoRoot = path.join(process.cwd(), "../..");
const replaysDir = path.join(repoRoot, "data", "replays");

async function download(): Promise<void> {
  const caps = vendorCaps(env);
  const budget = createPostgresCallBudget(db, caps);
  const openDota = createOpenDotaClient();

  await budget.consume("opendota");
  const facts = await openDota.fetchReplayFacts(matchId);
  if (facts.salt === undefined) {
    console.log("no salt yet — asking OpenDota to mint one (queue is 2-5 min)");
    await budget.consume("opendota");
    await openDota.requestMatchParse(matchId);
    fail(
      "salt requested. Re-run this command in ~5 minutes — the queue is " +
        "asynchronous by design (ADR-0016), so waiting inside the probe would " +
        "just be a sleep nobody can interrupt.",
    );
  }
  if (facts.cluster === undefined) {
    fail("OpenDota returned a salt but no cluster — cannot build the URL");
  }

  const url =
    `http://replay${facts.cluster}.valve.net/570/` +
    `${matchId}_${facts.salt}.dem.bz2`;
  const destination = path.join(replaysDir, `${matchId}.dem.bz2`);
  await mkdir(replaysDir, { recursive: true });

  console.log(`\ndownloading ${url}`);
  const response = await fetch(url);
  if (!response.ok || response.body === null) {
    fail(
      `HTTP ${response.status} — region 2 answers 403/418 forever (SPEC-0040); ` +
        `any other status is worth recording before retrying`,
    );
  }
  // Written straight to its final name rather than `.part`: this probe's file
  // is read by hand, never by the acquisition run's `exists()` check, so the
  // truncation trap SPEC-0037 hit does not apply — but do check the size.
  await pipeline(
    Readable.fromWeb(response.body as import("stream/web").ReadableStream),
    createWriteStream(destination),
  );
  const bytes = statSync(destination).size;
  console.log(
    `\nwrote ${destination} (${(bytes / 1024 / 1024).toFixed(1)} MB; a full ` +
      `replay is 55-75 MB — anything far below that is truncated)`,
  );
  console.log(
    `\nNow dump the log, and read the PURCHASE block rather than trusting a ` +
      `field name:\n\n` +
      `  cd services/replay-parser\n` +
      `  go run ./cmd/replay-parser "${destination}" --dump-combatlog\n\n` +
      `Then check the decoded sequence against the STRATZ table above. ` +
      `Agreement is the evidence.\n\n` +
      `The .dem stays on disk deliberately — delete it yourself when done:\n` +
      `  rm "${destination}"`,
  );
}

const total = await printExpected();
if (values.expect === true) {
  console.log("\n--expect: stopping here, 0 vendor calls made.");
  process.exit(0);
}
if (total === 0) {
  fail(
    "This match has no STRATZ purchases, so a decode could not be checked " +
      "against anything. Pick a match whose slots are covered.",
  );
}
await download();
