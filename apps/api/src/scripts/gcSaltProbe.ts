import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { desc, eq } from "drizzle-orm";

import { createPostgresCallBudget } from "../budget/callBudget";
import { createDb } from "../db";
import { matchPlayback, matches } from "../db/schema";
import { loadEnv, loadEnvFiles, vendorCaps } from "../env";

/**
 * SPEC-0038 Stage A2 — the oracle. Asks OUR OWN Game Coordinator session for
 * the replay salt of a match whose salt is already recorded, and compares.
 *
 * Why an oracle first, before anything else about the route is measured: the
 * GC's failure mode is SILENCE — no error packet, no reason code — so an
 * unattributable timeout is the default outcome of any first attempt. Checking
 * against a known-good answer turns the whole decode path (login, handshake,
 * protobuf, cluster resolution, eResult) into one pass/fail, and it costs no
 * download: SPEC-0033 already proved this salt fetches HTTP 200.
 *
 * Ground truth, from SPEC-0033's Stage 0 report (2026-08-04):
 *   match 8925566573 → salt 1473825276, cluster 274
 *
 * A mismatch is a HARD STOP for the whole probe, not a retry: it would mean
 * salts are per-request nonces rather than stable values, which contradicts
 * «the salt outlives the file» and changes what SPEC-0037 is allowed to cache.
 *
 * Credentials are prompted for and passed to the Go binary over STDIN. They
 * are never written to `.env`, never placed in argv (visible in process
 * listings) and never put in the environment. The cadence is manual by founder
 * decision, so there is no automation case for storing them.
 *
 * Budget: the whole batch is checked against the cap BEFORE the session opens,
 * and charged per answer that actually came back. Charging up front looked
 * safer and was worse — when a run died before the GC welcomed us it had
 * already burned six calls on zero requests, overstating how hard the account
 * had been worked. What this protects is not a quota but a bannable account,
 * so the count has to be true in both directions.
 */

/** SPEC-0033 Stage 0 report — the recorded ground truth this stage checks. */
const ORACLE = {
  matchId: 8_925_566_573,
  salt: 1_473_825_276,
  cluster: 274,
} as const;

const HERE = dirname(fileURLToPath(import.meta.url));
const SALT_BINARY = join(
  HERE,
  "../../../../services/replay-parser/bin/salt.exe",
);

interface SaltResult {
  matchId: number;
  salt?: number;
  cluster?: number;
  result?: number;
  error?: string;
}

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { stage: { type: "string" } },
});
const stage = args.values.stage ?? "a2";

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

if (!existsSync(SALT_BINARY)) {
  console.error(
    `salt binary not found at ${SALT_BINARY}\n` +
      "build it first:  cd services/replay-parser && go build -o bin/salt.exe ./cmd/salt",
  );
  process.exit(1);
}

/** Reads a line without echoing it. The password never reaches the terminal
 * scrollback, the shell history, or any file. */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const output = rl as unknown as {
      output: NodeJS.WriteStream;
      _writeToOutput: (text: string) => void;
    };
    process.stdout.write(question);
    output._writeToOutput = (): void => {};
    rl.question("", (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

function ask(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

/** Runs the Go client for one batch of FINISHED match ids. */
function mintSalts(
  username: string,
  password: string,
  matchIds: number[],
): Promise<SaltResult[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(SALT_BINARY, [], {
      stdio: ["pipe", "pipe", "inherit"],
    });
    let stdout = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => (stdout += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      const results = stdout
        .split("\n")
        .filter((line) => line.trim().length > 0)
        .map((line) => JSON.parse(line) as SaltResult);
      if (code !== 0 && results.length === 0) {
        reject(new Error(`salt exited ${code} with no results`));
        return;
      }
      resolve(results);
    });
    // The credential crosses exactly one boundary: this pipe.
    child.stdin.write(`${JSON.stringify({ username, password, matchIds })}\n`);
    child.stdin.end();
  });
}

const db = createDb(env.DATABASE_URL);
const budget = createPostgresCallBudget(db, vendorCaps(env));

/**
 * Stage A3's population: corpus matches OpenDota reports as having NO GC data.
 * Chosen oldest-first from what we already hold, because the question is about
 * the flag's meaning rather than about freshness, and older matches make the
 * answer stronger — GC data outlives the replay file (ADR-0013), so a salt
 * returned for an old match is a fact about Valve's retention, not ours.
 */
const A3_SAMPLE_SIZE = 6;
/** Cap on the passive scan. Amended from the spec's original opendota budget
 * of 8 once the first run measured the hit rate at 2/6: finding SIX matches
 * with has_gcdata:false needs roughly three times that many checks. Amended in
 * the open, with the number that forced it, rather than quietly overrun. */
const A3_SCAN_CAP = 30;

async function selectA3Candidates(limit: number): Promise<number[]> {
  const rows = await db
    .select({ matchId: matches.matchId })
    .from(matches)
    .innerJoin(matchPlayback, eq(matchPlayback.matchId, matches.matchId))
    .orderBy(desc(matches.matchId))
    .limit(limit);
  return rows.map((row) => row.matchId);
}

/**
 * Scans corpus matches until SIX report has_gcdata:false, or the scan cap is
 * reached. The first run got this wrong in a way worth recording: it took six
 * arbitrary matches, filtered to the two that happened to carry the flag, and
 * graded 2/2 against a band written for 6 — silently swapping the denominator
 * after seeing the data, which is the exact defect the pre-registration
 * exists to prevent. The population is now built to the design, and a short
 * sample reports INCONCLUSIVE rather than being graded.
 */
async function scanForCandidates(): Promise<{
  found: number[];
  scanned: number;
}> {
  const pool = await selectA3Candidates(A3_SCAN_CAP);
  const found: number[] = [];
  let scanned = 0;
  for (const matchId of pool) {
    if (found.length >= A3_SAMPLE_SIZE) break;
    scanned += 1;
    const flag = await hasGcData(matchId);
    console.log(
      `${matchId}  has_gcdata=${flag === undefined ? "unreadable" : flag}${flag === false ? "   <- candidate" : ""}`,
    );
    if (flag === false) found.push(matchId);
  }
  return { found, scanned };
}

/** Passive OpenDota read — deliberately NOT `POST /request`. The probe must not
 * mint a salt through the very route it is trying to replace. */
async function hasGcData(matchId: number): Promise<boolean | undefined> {
  await budget.consume("opendota");
  const response = await fetch(
    `https://api.opendota.com/api/matches/${matchId}`,
  );
  if (!response.ok) return undefined;
  const body = (await response.json()) as {
    od_data?: { has_gcdata?: boolean };
  };
  return body.od_data?.has_gcdata;
}

try {
  if (stage !== "a2" && stage !== "a3") {
    console.error(`unknown stage "${stage}" — expected a2 or a3`);
    process.exit(1);
  }

  if (stage === "a3") {
    console.log(
      "==== SPEC-0038 Stage A3: is has_gcdata OpenDota's, or Valve's? ====\n",
    );
    console.log(
      "The hypothesis that decides whether Route A is STRICTLY BETTER than the\n" +
        "status quo rather than merely different. If GC data exists where OpenDota\n" +
        "reports has_gcdata:false, we can mint salts OpenDota cannot serve at all.\n" +
        "If it does not, the GC buys nothing OpenDota does not already sell for 2 calls.\n\n" +
        "Pre-registered: PASS at >=5/6, FAIL at <=1/6, anything between STOPS and\n" +
        "goes to the founder.\n",
    );

    console.log("-- passive OpenDota check (no POST /request) --");
    const { found, scanned } = await scanForCandidates();
    console.log(
      `
scanned ${scanned} matches, found ${found.length}/${A3_SAMPLE_SIZE} with has_gcdata:false
`,
    );

    if (found.length < A3_SAMPLE_SIZE) {
      console.log(
        `INCONCLUSIVE — the pre-registered bands are written for a sample of ${A3_SAMPLE_SIZE}\n` +
          `and only ${found.length} were found within the ${A3_SCAN_CAP}-match scan cap. Grading a\n` +
          "smaller sample against them would be swapping the denominator after\n" +
          "seeing the data, which is the one thing pre-registration exists to stop.\n" +
          "Report the scan, widen the cap or the corpus, and re-run.",
      );
      process.exit(0);
    }

    const username = await ask("Steam username (bot account): ");
    const password = await askHidden(
      "Steam password (not echoed, not stored): ",
    );
    // Refuse UP FRONT if the whole batch will not fit, then charge per answer
    // that actually came back. The first version charged all six before the
    // session opened, and when the GC never welcomed us it had burned six
    // calls on zero requests — a cap that overstates is as useless as one that
    // understates, and here it wrongly said the account had been worked harder
    // than it had.
    const spent = await budget.used("steamgc");
    const cap = budget.caps.steamgc ?? 0;
    const remaining = cap - spent;
    if (remaining < found.length) {
      console.log(
        `steamgc budget: ${spent}/${cap} used, ${remaining} left — this stage needs ${found.length}.\n` +
          "Refusing rather than running a partial sample: a short sample cannot be\n" +
          "graded against bands written for six. Re-run tomorrow, or raise\n" +
          "STEAM_GC_DAILY_CALL_BUDGET knowingly.",
      );
      process.exit(1);
    }
    console.log(
      `
steamgc budget: ${spent}/${cap} used, ${remaining} left; this stage needs ${found.length}
`,
    );

    const answers = await mintSalts(username, password, found);
    for (let i = 0; i < answers.length; i += 1) {
      await budget.consume("steamgc");
    }
    let minted = 0;
    for (const answer of answers) {
      const ok = answer.salt !== undefined && answer.salt !== 0;
      if (ok) minted += 1;
      console.log(
        `${answer.matchId}  ${ok ? `salt ${answer.salt} cluster ${answer.cluster}` : `— ${answer.error ?? "no salt"}`}`,
      );
    }

    // Graded against the PRE-REGISTERED denominator, never against however many
    // answers came back.
    console.log(`\n-- A-H2: ${minted}/${A3_SAMPLE_SIZE} minted --`);
    if (minted >= 5) {
      console.log(
        "PASS — has_gcdata is a property of OPENDOTA'S PIPELINE, not of Valve's\n" +
          "data. We can mint salts OpenDota cannot serve, which makes the GC route\n" +
          "strictly better than the status quo rather than merely different.",
      );
    } else if (minted <= 1) {
      console.log(
        "FAIL — has_gcdata reflects VALVE. The GC buys nothing OpenDota does not\n" +
          "already sell for 2 calls, so the route is not worth its costs: a bannable\n" +
          "account, a credential class, and a general GC client in the tree.",
      );
    } else {
      console.log(
        "STOP — the result sits between the pre-registered bands. Per\n" +
          "docs/WORKFLOW.md §Model capacity this is a Founder-queue question, not a\n" +
          "threshold to pick after seeing the number.",
      );
    }
    process.exit(0);
  }

  console.log("==== SPEC-0038 Stage A2: the oracle ====\n");
  console.log(
    `Checking our own GC against a salt already recorded by SPEC-0033:\n` +
      `  match ${ORACLE.matchId} → salt ${ORACLE.salt}, cluster ${ORACLE.cluster}\n`,
  );
  console.log(
    "Before you continue, three things the GC cannot tell you apart from:\n" +
      "  1. Steam Guard is OFF on this account (logging into the client can re-enable it)\n" +
      "  2. the Steam client is LOGGED OUT of this account (the 'playing' slot is exclusive)\n" +
      "  3. the account can see Dota 2 (the store page says Play, not Install)\n",
  );

  const username = await ask("Steam username (bot account): ");
  const password = await askHidden("Steam password (not echoed, not stored): ");
  if (username === "" || password === "") {
    console.error("username and password are both required");
    process.exit(1);
  }

  // Charged BEFORE the request is sent: a cap that reports after the fact is
  // not a cap. One id, one call.
  await budget.consume("steamgc");
  console.log(
    `\nsteamgc budget: ${await budget.used("steamgc")}/${budget.caps.steamgc ?? 0} used today\n`,
  );

  const started = Date.now();
  const [answer] = await mintSalts(username, password, [ORACLE.matchId]);
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);

  console.log(`\n-- result after ${elapsed}s --`);
  if (answer === undefined) {
    console.log("no result line — see the diagnostics above.");
    console.log(
      "\nA silence is NOT a verdict on the route: the GC never says why.",
    );
    process.exit(1);
  }
  if (answer.error !== undefined) {
    console.log(`error: ${answer.error}`);
    console.log(
      "\nA silence is NOT a verdict on the route: the GC never says why.",
    );
    process.exit(1);
  }

  const saltMatches = answer.salt === ORACLE.salt;
  const clusterMatches = answer.cluster === ORACLE.cluster;
  console.log(
    `salt:    ${answer.salt} ${saltMatches ? "✓ matches SPEC-0033" : `✗ EXPECTED ${ORACLE.salt}`}`,
  );
  console.log(
    `cluster: ${answer.cluster} ${clusterMatches ? "✓ matches SPEC-0033" : `✗ EXPECTED ${ORACLE.cluster}`}`,
  );

  console.log("");
  if (saltMatches && clusterMatches) {
    console.log(
      "A-H1 PASS — we minted our own salt and it is byte-identical to the one\n" +
        "OpenDota's queue produced. Login, handshake, protobuf decode, cluster\n" +
        "resolution and eResult handling are all validated at once, with no\n" +
        "download: SPEC-0033 already proved this salt fetches HTTP 200.",
    );
  } else {
    console.log(
      "A-H1 FAIL — HARD STOP for the whole probe. A different salt for the same\n" +
        "match means salts are per-request nonces, not stable values. That\n" +
        "contradicts «the salt outlives the file» (ADR-0013) and changes what\n" +
        "SPEC-0037 is allowed to cache. Do not proceed to A3; report this.",
    );
    process.exitCode = 1;
  }
} finally {
  await db.$client.end();
}
