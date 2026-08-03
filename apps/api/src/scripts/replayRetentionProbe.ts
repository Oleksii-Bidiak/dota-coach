/**
 * SPEC-0033 Stage 0 — replay acquisition + retention probe.
 *
 * Usage:
 *   pnpm probe:replay-retention -- --dry-run   # bucket selection only, 0 calls
 *   pnpm probe:replay-retention                # ≤15 vendor calls, downloads
 *
 * Measures three things the repo records nothing about (ADR-0013:15-18):
 *  1. WHERE a replay salt/cluster comes from (H2) — STRATZ introspected first,
 *     OpenDota `/replays` as the batched fallback; every source lands in the
 *     salt-source table with its cost and the ages it worked at.
 *     MEASURED 2026-08-04: both passive routes are dead (STRATZ serves
 *     `replaySalt: null`; `/api/replays` is removed, 404). The working route
 *     is `POST /request/{id}` → `GET /api/matches/{id}` (2 calls + queue) —
 *     kept OUT of this script on purpose: at 2 calls/match a full matrix
 *     busts the ≤15-call AC, so request-route lookups were spent by hand on
 *     three ages. See SPEC-0033 «Probe report — Stage 0».
 *  2. WHETHER Valve still serves the .dem at a given age (H1/H3) — one download
 *     attempt per match across ~6 age buckets. A 404 is DATA (a retention
 *     point), never a retry loop.
 *  3. WHAT a replay costs on disk — compressed bytes here; unpacked bytes come
 *     from the Go `demsize` helper (spec deviation D1: Node cannot bzip2).
 *
 * Budget discipline: every vendor call goes through the daily counter
 * (`createPostgresCallBudget`) AND a local hard cap of 15 for the whole probe
 * (SPEC-0033 AC). STRATZ verification is deliberately 2 calls (freshest +
 * oldest selected match), not one per match: OpenDota's batched `/replays`
 * covers the full matrix in ~3 calls, so the worst case stays under the cap
 * with room for a fallback in either direction. Valve-host downloads are not
 * vendor-API calls but share the same sequential ≥1.5 s pacing.
 *
 * Writes only `.dem.bz2` files under `data/replays/` (gitignored, never
 * committed) — no cache rows, no state: a re-run re-measures.
 */
import { createWriteStream, mkdirSync, statSync } from "node:fs";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";

import { and, eq, sql } from "drizzle-orm";

import {
  createBudgetedFetch,
  createPostgresCallBudget,
} from "../budget/callBudget";
import { createDb } from "../db";
import { corpusLabels, matchPlayback, matches } from "../db/schema";
import { loadEnv, loadEnvFiles, vendorCaps } from "../env";

const FOUNDER_STEAM32 = 1088267496;
const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";
/** SPEC-0033 AC: vendor calls across the WHOLE probe. */
const PROBE_CALL_CAP = 15;
/** Same pacing for vendors and Valve hosts (SPEC-0033 AC). */
const PACE_MS = 1500;
/** Repo-root `data/replays/` regardless of cwd (house pattern: spaceProbe). */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPLAYS_DIR = path.join(HERE, "../../../../data/replays");

/**
 * Age buckets (days) per the spec's fresh / ~1w / ~2 / ~4 / ~8 / >8w ladder,
 * two matches each, picked nearest the target for determinism. The fresh
 * bucket doubles as the Stage-1 candidate pool, so it additionally requires a
 * `match_playback` row (plan decision D9 — no retention race between
 * sessions).
 */
const BUCKETS = [
  { name: "fresh", min: 0, max: 3, target: 0, needsPlayback: true },
  { name: "~1w", min: 5, max: 9, target: 7, needsPlayback: false },
  { name: "~2w", min: 11, max: 17, target: 14, needsPlayback: false },
  { name: "~4w", min: 23, max: 33, target: 28, needsPlayback: false },
  { name: "~8w", min: 49, max: 63, target: 56, needsPlayback: false },
  { name: ">8w", min: 70, max: 10_000, target: 90, needsPlayback: false },
] as const;
const PER_BUCKET = 2;

interface Candidate {
  matchId: number;
  ageDays: number;
  bucket: string;
}

interface SaltRow {
  matchId: number;
  ageDays: number;
  bucket: string;
  source: "stratz" | "opendota" | "none";
  cluster?: number;
  salt?: number;
}

interface DownloadRow extends SaltRow {
  status: string;
  bytes?: number;
}

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    "dry-run": { type: "boolean" },
    "max-calls": { type: "string" },
  },
});
const account = Number(args.values.account ?? FOUNDER_STEAM32);
const dryRun = args.values["dry-run"] === true;
// A malformed --max-calls must fall back to the cap, never to NaN — a NaN
// here makes every ">= callCap" check false and silently disables the one
// guarantee this script owes SPEC-0033.
const requestedCap = Number(args.values["max-calls"] ?? PROBE_CALL_CAP);
const callCap = Number.isFinite(requestedCap)
  ? Math.min(requestedCap, PROBE_CALL_CAP)
  : PROBE_CALL_CAP;

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — the probe selects from the corpus");
  process.exit(1);
}
const token = env.STRATZ_API_TOKEN;
if (!dryRun && (token === undefined || token === "")) {
  console.error(
    "STRATZ_API_TOKEN is not set — run with --dry-run to select only",
  );
  process.exit(1);
}

const db = createDb(env.DATABASE_URL);
const budget = createPostgresCallBudget(db, vendorCaps(env));
const budgeted = {
  stratz: createBudgetedFetch(fetch, budget, "stratz"),
  opendota: createBudgetedFetch(fetch, budget, "opendota"),
};

/** One shared counter across both vendors — the probe's own hard cap. */
const spent = { stratz: 0, opendota: 0 };
async function vendorFetch(
  vendor: "stratz" | "opendota",
  url: string,
  init?: RequestInit,
): Promise<Response> {
  if (spent.stratz + spent.opendota >= callCap) {
    throw new Error(
      `probe call cap reached (${callCap}) — refusing further vendor calls`,
    );
  }
  await sleep(PACE_MS);
  spent[vendor] += 1;
  return budgeted[vendor](url, init);
}

/** Selection is one SQL pass over the cached corpus — 0 vendor calls. */
async function selectCandidates(): Promise<Candidate[]> {
  const rows = await db
    .select({
      matchId: corpusLabels.matchId,
      ageDays: sql<number>`floor(extract(epoch from now() - to_timestamp((${matches.raw}->>'startDateTime')::bigint)) / 86400)::int`,
      hasPlayback: sql<boolean>`(${matchPlayback.matchId} is not null)`,
    })
    .from(corpusLabels)
    .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
    .leftJoin(matchPlayback, eq(matchPlayback.matchId, corpusLabels.matchId))
    .where(and(eq(corpusLabels.cohort, `account:${account}`)));

  const picked: Candidate[] = [];
  for (const bucket of BUCKETS) {
    const eligible = rows
      .filter(
        (row) =>
          row.ageDays >= bucket.min &&
          row.ageDays <= bucket.max &&
          (!bucket.needsPlayback || row.hasPlayback),
      )
      .sort(
        (a, b) =>
          Math.abs(a.ageDays - bucket.target) -
            Math.abs(b.ageDays - bucket.target) || a.matchId - b.matchId,
      )
      .slice(0, PER_BUCKET);
    for (const row of eligible) {
      picked.push({
        matchId: row.matchId,
        ageDays: row.ageDays,
        bucket: bucket.name,
      });
    }
    if (eligible.length < PER_BUCKET) {
      console.log(
        `bucket ${bucket.name}: only ${eligible.length}/${PER_BUCKET} matches in range ${bucket.min}–${bucket.max}d`,
      );
    }
  }
  return picked;
}

/**
 * H2, STRATZ half. One introspection call names the real fields (the local
 * schema references document none — "introspect rather than guess"), then the
 * probe verifies on exactly two matches: the freshest and the oldest selected.
 * Age coverage in between comes from the cheaper batched OpenDota source.
 */
async function introspectStratzSaltFields(): Promise<string[]> {
  const response = await vendorFetch("stratz", STRATZ_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
      // STRATZ rejects the default node UA on this endpoint.
      "user-agent": "STRATZ_API",
    },
    body: JSON.stringify({
      query: `{ __type(name: "MatchType") { fields { name } } }`,
    }),
  });
  const body = (await response.json()) as {
    data?: { __type?: { fields?: { name: string }[] } };
    errors?: { message: string }[];
  };
  if (body.errors !== undefined && body.errors.length > 0) {
    console.log(
      `stratz introspection refused: ${body.errors.map((e) => e.message).join(" | ")}`,
    );
    return [];
  }
  const fields = body.data?.__type?.fields ?? [];
  return fields
    .map((field) => field.name)
    .filter((name) => /salt|cluster/i.test(name));
}

async function fetchStratzSalt(
  matchId: number,
  fieldNames: string[],
): Promise<{ cluster?: number; salt?: number; raw: string }> {
  const response = await vendorFetch("stratz", STRATZ_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
      "user-agent": "STRATZ_API",
    },
    body: JSON.stringify({
      query: `query ($id: Long!) { match(id: $id) { ${fieldNames.join(" ")} } }`,
      variables: { id: matchId },
    }),
  });
  const body = (await response.json()) as {
    data?: { match?: Record<string, unknown> | null };
    errors?: { message: string }[];
  };
  if (body.errors !== undefined && body.errors.length > 0) {
    return { raw: body.errors.map((e) => e.message).join(" | ") };
  }
  const match = body.data?.match ?? {};
  const numeric = (name: string): number | undefined => {
    const value = match[name];
    return typeof value === "number" && value > 0 ? value : undefined;
  };
  const saltField = fieldNames.find((name) => /salt/i.test(name));
  const clusterField = fieldNames.find((name) => /cluster/i.test(name));
  return {
    salt: saltField === undefined ? undefined : numeric(saltField),
    cluster: clusterField === undefined ? undefined : numeric(clusterField),
    raw: JSON.stringify(match),
  };
}

/**
 * H2, OpenDota half — MEASURED DEAD 2026-08-04: `GET /api/replays` is removed
 * from the OpenDota API (HTTP 404 `{"error":"Not Found"}`, multi- AND
 * single-id — a structural removal, not flakiness). A re-run must not spend
 * budget rediscovering that, so this is a logged skip, kept as a named
 * function so the salt-source table still carries the row. The WORKING route
 * is active and deliberately NOT wired here: `POST /request/{id}` →
 * `GET /api/matches/{id}` costs 2 calls + parse-queue latency per match,
 * which busts the ≤15-call AC on a full matrix — see SPEC-0033 «Probe
 * report — Stage 0» for the three ages it was spent on by hand.
 */
function fetchOpenDotaSalts(
  matchIds: number[],
): Map<number, { cluster?: number; salt?: number }> {
  console.log(
    `opendota /replays: SKIPPED — endpoint removed (measured 2026-08-04, ` +
      `SPEC-0033 Stage 0); ${matchIds.length} matches not queried. ` +
      `Working route: POST /request/{id} → GET /matches/{id}, 2 calls/match.`,
  );
  return new Map();
}

/**
 * H1: one attempt per match, any status is a data point. H1b: a transport-level
 * failure (not an HTTP status) on the FIRST attempt earns a single https retry;
 * whichever scheme answers is used for the rest of the run.
 */
let valveScheme: "http" | "https" = "http";
let schemeSettled = false;
async function downloadReplay(row: SaltRow): Promise<DownloadRow> {
  if (row.salt === undefined || row.cluster === undefined) {
    return { ...row, status: "no-salt" };
  }
  const url = (scheme: string): string =>
    `${scheme}://replay${row.cluster}.valve.net/570/${row.matchId}_${row.salt}.dem.bz2`;
  const destination = path.join(
    REPLAYS_DIR,
    `${row.matchId}_${row.salt}.dem.bz2`,
  );
  await sleep(PACE_MS);
  let response: Response;
  try {
    response = await fetch(url(valveScheme));
  } catch (error) {
    if (schemeSettled) {
      return { ...row, status: `transport-error (${String(error)})` };
    }
    valveScheme = "https";
    schemeSettled = true;
    console.log(`http transport failed, retrying once over https (H1b)`);
    await sleep(PACE_MS);
    try {
      response = await fetch(url(valveScheme));
    } catch (retryError) {
      return { ...row, status: `transport-error (${String(retryError)})` };
    }
  }
  schemeSettled = true;
  if (!response.ok || response.body === null) {
    return { ...row, status: `HTTP ${response.status}` };
  }
  try {
    await pipeline(
      Readable.fromWeb(response.body as import("stream/web").ReadableStream),
      createWriteStream(destination),
    );
  } catch (error) {
    // A dropped stream leaves a truncated file that demsize would then
    // mis-measure — remove it and record the failure instead.
    await unlink(destination).catch(() => undefined);
    return { ...row, status: `stream-error (${String(error)})` };
  }
  return {
    ...row,
    status: `HTTP ${response.status}`,
    bytes: statSync(destination).size,
  };
}

const formatBytes = (bytes: number | undefined): string =>
  bytes === undefined ? "—" : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

try {
  const candidates = await selectCandidates();
  console.log(`\nselected ${candidates.length} matches:`);
  for (const c of candidates) {
    console.log(
      `  ${c.matchId}  age=${String(c.ageDays).padStart(3)}d  ${c.bucket}`,
    );
  }

  if (dryRun) {
    console.log("\n--dry-run: selection only, no vendor calls made.");
    process.exit(0);
  }
  mkdirSync(REPLAYS_DIR, { recursive: true });

  // --- H2: salt sources -----------------------------------------------------
  const stratzFields = await introspectStratzSaltFields();
  console.log(
    `\nstratz MatchType salt/cluster fields: ${
      stratzFields.length > 0 ? stratzFields.join(", ") : "NONE"
    }`,
  );

  const byAge = [...candidates].sort((a, b) => a.ageDays - b.ageDays);
  const stratzProbes: { candidate: Candidate; note: string }[] = [];
  const stratzSalts = new Map<number, { cluster?: number; salt?: number }>();
  if (stratzFields.length > 0 && byAge.length > 0) {
    const freshest = byAge[0] as Candidate;
    const oldest = byAge[byAge.length - 1] as Candidate;
    const verifyOn =
      freshest.matchId === oldest.matchId ? [freshest] : [freshest, oldest];
    for (const candidate of verifyOn) {
      const result = await fetchStratzSalt(candidate.matchId, stratzFields);
      stratzSalts.set(candidate.matchId, result);
      stratzProbes.push({
        candidate,
        note:
          result.salt !== undefined
            ? `salt+cluster at age ${candidate.ageDays}d`
            : `empty at age ${candidate.ageDays}d (${result.raw.slice(0, 120)})`,
      });
    }
  }

  const openDotaSalts = fetchOpenDotaSalts(candidates.map((c) => c.matchId));

  // Prefer whichever source actually produced numbers, per match.
  const saltRows: SaltRow[] = candidates.map((candidate) => {
    const fromStratz = stratzSalts.get(candidate.matchId);
    const fromOpenDota = openDotaSalts.get(candidate.matchId);
    if (fromStratz?.salt !== undefined && fromStratz.cluster !== undefined) {
      return { ...candidate, source: "stratz", ...fromStratz };
    }
    if (
      fromOpenDota?.salt !== undefined &&
      fromOpenDota.cluster !== undefined
    ) {
      return { ...candidate, source: "opendota", ...fromOpenDota };
    }
    return { ...candidate, source: "none" };
  });

  // --- H1/H3: download matrix ------------------------------------------------
  const downloads: DownloadRow[] = [];
  for (const row of saltRows) {
    downloads.push(await downloadReplay(row));
  }

  // --- Report (markdown, pasted into SPEC-0033) ------------------------------
  console.log("\n## Salt-source table (H2)\n");
  console.log("| source | field(s) | cost | result |");
  console.log("| --- | --- | --- | --- |");
  console.log(
    `| STRATZ \`match(id:)\` | ${
      stratzFields.length > 0
        ? stratzFields.map((f) => `\`${f}\``).join(", ")
        : "none on MatchType"
    } | 1 call/match (+1 introspection) | ${
      stratzProbes.length > 0
        ? stratzProbes.map((p) => p.note).join("; ")
        : "not probed"
    } |`,
  );
  const openDotaHits = saltRows.filter((r) => r.source === "opendota").length;
  console.log(
    `| OpenDota \`GET /api/replays\` | — | — | endpoint removed (404, measured 2026-08-04) — skipped, ${openDotaHits} used |`,
  );
  console.log(
    `| OpenDota \`POST /request/{id}\` → \`GET /matches/{id}\` | \`replay_salt\`, \`cluster\`, \`replay_url\` | 2/match + queue | the working route — run by hand within the call cap, see SPEC-0033 Stage 0 report |`,
  );

  console.log("\n## Download matrix (H1/H3)\n");
  console.log("| match | age | bucket | salt source | status | size |");
  console.log("| --- | --- | --- | --- | --- | --- |");
  for (const row of downloads) {
    console.log(
      `| ${row.matchId} | ${row.ageDays}d | ${row.bucket} | ${row.source} | ${row.status} | ${formatBytes(row.bytes)} |`,
    );
  }

  const served = downloads.filter((row) => row.status === "HTTP 200");
  const oldestServed = served.reduce(
    (max, row) => Math.max(max, row.ageDays),
    -1,
  );
  // Valve's measured "gone" is an HTTP 502, not a 404 (Stage 0 report) — any
  // non-200 HTTP status counts as refused here.
  const youngestRefused = downloads
    .filter((row) => row.status.startsWith("HTTP") && row.status !== "HTTP 200")
    .reduce((min, row) => Math.min(min, row.ageDays), Infinity);
  console.log(
    `\nmeasured retention: oldest age still served = ${
      oldestServed < 0 ? "NONE SERVED" : `${oldestServed}d`
    }` +
      (Number.isFinite(youngestRefused)
        ? ` · youngest refused = ${youngestRefused}d`
        : ""),
  );
  console.log(
    `budget: stratz ${spent.stratz} + opendota ${spent.opendota} = ${
      spent.stratz + spent.opendota
    }/${callCap} vendor calls (downloads are not vendor calls)`,
  );
  if (served.length > 0) {
    const sizes = served.map((row) => row.bytes ?? 0).sort((a, b) => a - b);
    const median = sizes[Math.floor(sizes.length / 2)] ?? 0;
    console.log(
      `compressed size: median ${formatBytes(median)} over ${served.length} replays — run demsize for unpacked (spec deviation D1)`,
    );
  }
} finally {
  await db.$client.end();
}
