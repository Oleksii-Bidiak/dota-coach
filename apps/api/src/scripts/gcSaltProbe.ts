import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { createPostgresCallBudget } from "../budget/callBudget";
import { createDb } from "../db";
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
 * Budget: every match id is charged to the `steamgc` vendor BEFORE it is sent,
 * so the cap refuses rather than reports. What this protects is not a quota but
 * a bannable account.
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

try {
  if (stage !== "a2") {
    console.error(`unknown stage "${stage}" — only a2 is implemented`);
    process.exit(1);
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
    `\nsteamgc budget: ${await budget.used("steamgc")}/${budget.caps.steamgc} used today\n`,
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
