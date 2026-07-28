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
  // The schema itself, not the data. The first run reported every tier-2 field
  // as ABSENT rather than null, which has two very different explanations —
  // the match is unparsed, or OpenDota omits null keys entirely. Printing the
  // key sets distinguishes them, and a missing key name is also how we learn a
  // field was renamed rather than emptied.
  console.log(`  match keys  : ${Object.keys(match).sort().join(" ")}`);
  console.log(`  player keys : ${Object.keys(player).sort().join(" ")}`);
  // The parsed layer is missing even on a pro match, so the question is no
  // longer "is this match parsed" but "does this API still serve parsed data
  // to us at all". `od_data` is OpenDota's own availability record and is the
  // one field that can answer it without guessing from absences.
  console.log(`  od_data     : ${brief(match["od_data"])}`);
  console.log(`  metadata    : ${brief(match["metadata"])}`);
}

/** Small objects printed whole; anything large is truncated, never dumped. */
function brief(value: unknown): string {
  if (value === undefined) return "ABSENT";
  const text = JSON.stringify(value);
  if (text === undefined) return typeof value;
  return text.length > 300
    ? `${text.slice(0, 300)}… (${text.length} chars)`
    : text;
}

/**
 * Parse-rate sample. The cost model of SPEC-0015 turns entirely on this: if
 * our cached matches are mostly unparsed, tier-2 detectors do not need "a
 * vendor key and a budget", they need a parse REQUEST per match plus polling —
 * thousands of jobs on someone else's infrastructure. That is a different
 * feature, and it has to be priced before the spec is written, not after.
 *
 * `lh_t` presence is the test rather than `version`, because the first run
 * showed absent keys where nulls were expected — so the marker has to be a
 * field we actually need, not a flag we hope means something.
 */
async function parseRate(ids: readonly string[]): Promise<void> {
  console.log(`— parse-rate sample over ${ids.length} matches —\n`);
  let parsed = 0;
  let missing = 0;
  for (const id of ids) {
    const { status, body } = await get(`/matches/${id}`);
    if (status !== 200 || typeof body !== "object" || body === null) {
      console.log(`  ${id}: HTTP ${status}`);
      missing += 1;
    } else {
      const players = Array.isArray((body as Json)["players"])
        ? ((body as Json)["players"] as unknown[])
        : [];
      const first = (players[0] ?? {}) as Json;
      const isParsed = first["lh_t"] !== undefined && first["lh_t"] !== null;
      if (isParsed) parsed += 1;
      console.log(`  ${id}: ${isParsed ? "PARSED" : "unparsed"}`);
    }
    // Free tier is 60/min and this is a courtesy as much as a limit.
    await new Promise((r) => setTimeout(r, 1100));
  }
  const rate = ids.length === 0 ? 0 : Math.round((parsed / ids.length) * 100);
  console.log(
    `\nparsed ${parsed}/${ids.length} (${rate}%), ${missing} unreadable`,
  );
  console.log(`Calls used: ${calls}`);
}

async function main(): Promise<void> {
  const positional = args.filter((a) => !a.startsWith("--"));
  if (positional.length > 1) {
    await parseRate(positional);
    return;
  }

  console.log("— OpenDota parsed-match probe (SPEC-0015) —\n");

  // A pro match first, because the first run proved the probe was asking the
  // wrong question: every tier-2 field came back ABSENT on a real ranked match,
  // which teaches us that match is unparsed and teaches us nothing about the
  // field names we have to map. OpenDota parses pro matches automatically, so
  // this is the cheapest payload that is actually PARSED — the one that can
  // confirm or refute `lh_t`, `purchase_log`, `obs_log`, `teamfights` and
  // `lane_efficiency_pct` by name.
  const pro = await get("/proMatches");
  const proRows = Array.isArray(pro.body) ? pro.body : [];
  const proId = ((proRows[0] ?? {}) as Json)["match_id"];
  if (typeof proId === "number") {
    await probeMatch(String(proId), "PRO      ");
  } else {
    console.log(`PRO      : could not read a match_id (HTTP ${pro.status})`);
  }

  console.log("");
  await probeMatch(matchId, "OURS     ");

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
