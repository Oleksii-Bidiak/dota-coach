/**
 * Verify-first probe for the OpenDota parsed-match flow (SPEC-0015).
 *
 * Usage: pnpm --filter @dotacoach/dota-client probe:opendota [matchId]
 *        pnpm --filter @dotacoach/dota-client probe:opendota -- --request
 *
 * `docs/SKILL-CATALOG.md` lists `lh_t`, `purchase_log`, `obs_log`,
 * `teamfights` and `lane_efficiency_pct` as `(verify)` — expected, never
 * live-verified — and says verification happens inside this P2 item. This
 * script is that verification, and it exists as a script rather than a curl
 * so the answer is reproducible and re-runnable when OpenDota changes.
 *
 * Prints ONE compact line per field group. Raw payloads are never printed:
 * they belong in the Postgres cache, not in a terminal or an AI context.
 *
 * Cost: 3 read-only calls by default. `--request` adds a POST that asks
 * OpenDota to PARSE a replay — real work on someone else's infrastructure,
 * so it is opt-in rather than default.
 */
const BASE = "https://api.opendota.com/api";

/** The frozen eval case (SPEC-0001) — a real ranked match with known history. */
const DEFAULT_MATCH_ID = "8879735392";

const args = process.argv.slice(2);
const withRequest = args.includes("--request");
const matchId = args.find((a) => !a.startsWith("--")) ?? DEFAULT_MATCH_ID;

type Json = Record<string, unknown>;

let calls = 0;

async function get(path: string): Promise<{ status: number; body: unknown }> {
  calls += 1;
  const response = await fetch(`${BASE}${path}`);
  const text = await response.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* leave as text — a non-JSON body is itself the finding */
  }
  return { status: response.status, body };
}

/** Describes a value without ever printing it: type, and size if it has one. */
function shape(value: unknown): string {
  if (value === null) return "null";
  if (value === undefined) return "ABSENT";
  if (Array.isArray(value)) return `array[${value.length}]`;
  if (typeof value === "object") return `object{${Object.keys(value).length}}`;
  if (typeof value === "number") return `number(${value})`;
  if (typeof value === "string") return `string(${value.length})`;
  return typeof value;
}

/** Element keys of an array field — the part a mapper actually has to know. */
function elementKeys(value: unknown): string {
  if (!Array.isArray(value) || value.length === 0) return "—";
  const first: unknown = value[0];
  if (typeof first !== "object" || first === null)
    return `scalar:${typeof first}`;
  return Object.keys(first).join(",");
}

async function probeMatch(id: string, label: string): Promise<void> {
  const { status, body } = await get(`/matches/${id}`);
  if (status !== 200 || typeof body !== "object" || body === null) {
    console.log(`${label} ${id}: HTTP ${status} — no payload to inspect`);
    return;
  }
  const match = body as Json;
  const players = Array.isArray(match["players"]) ? match["players"] : [];
  const player = (players[0] ?? {}) as Json;

  // `version` is OpenDota's parsed marker: null means the replay was never
  // parsed, and every time-series field below is null with it.
  console.log(
    `${label} ${id}: version=${shape(match["version"])} duration=${shape(match["duration"])} players=${players.length}`,
  );
  console.log(
    `  match-level : teamfights=${shape(match["teamfights"])} objectives=${shape(match["objectives"])} radiant_gold_adv=${shape(match["radiant_gold_adv"])}`,
  );
  console.log(
    `  player[0]   : lh_t=${shape(player["lh_t"])} gold_t=${shape(player["gold_t"])} xp_t=${shape(player["xp_t"])} lane_efficiency_pct=${shape(player["lane_efficiency_pct"])} lane_role=${shape(player["lane_role"])}`,
  );
  console.log(
    `  purchase_log: ${shape(player["purchase_log"])} keys=[${elementKeys(player["purchase_log"])}]`,
  );
  console.log(
    `  obs_log     : ${shape(player["obs_log"])} keys=[${elementKeys(player["obs_log"])}]`,
  );
  console.log(`  teamfights  : keys=[${elementKeys(match["teamfights"])}]`);
  console.log(
    `  identity    : account_id=${shape(player["account_id"])} hero_id=${shape(player["hero_id"])} isRadiant=${shape(player["isRadiant"])}`,
  );
}

async function main(): Promise<void> {
  console.log("— OpenDota parsed-match probe (SPEC-0015) —\n");

  await probeMatch(matchId, "PARSED?  ");

  // A very recent public match: almost certainly not parsed yet, which is the
  // degradation case every detector has to survive.
  console.log("");
  const recent = await get("/publicMatches");
  const rows = Array.isArray(recent.body) ? recent.body : [];
  const firstRow = (rows[0] ?? {}) as Json;
  const recentId = firstRow["match_id"];
  if (typeof recentId === "number") {
    await probeMatch(String(recentId), "RECENT   ");
  } else {
    console.log(`RECENT   : could not read a match_id (HTTP ${recent.status})`);
  }

  if (withRequest) {
    console.log("\n— request/poll contract (this ASKS OpenDota to parse) —");
    calls += 1;
    const response = await fetch(`${BASE}/request/${matchId}`, {
      method: "POST",
    });
    const body: unknown = await response.json().catch(() => undefined);
    console.log(`POST /request/${matchId}: HTTP ${response.status}`);
    console.log(`  body shape: ${shape(body)}`);
    if (typeof body === "object" && body !== null) {
      console.log(`  top-level keys: [${Object.keys(body).join(",")}]`);
      const job = (body as Json)["job"];
      if (typeof job === "object" && job !== null) {
        console.log(`  job keys: [${Object.keys(job).join(",")}]`);
        const jobId = (job as Json)["jobId"];
        if (jobId !== undefined) {
          const poll = await get(`/request/${String(jobId)}`);
          console.log(
            `  GET /request/${String(jobId)}: HTTP ${poll.status} body=${shape(poll.body)}`,
          );
        }
      }
    }
  } else {
    console.log(
      "\n(skipped POST /request — rerun with --request to verify the parse-job contract)",
    );
  }

  console.log(`\nCalls used: ${calls} (OpenDota free tier: 60/min, no key)`);
}

main().catch((error: unknown) => {
  console.error("PROBE FAILED:", error);
  process.exit(1);
});
