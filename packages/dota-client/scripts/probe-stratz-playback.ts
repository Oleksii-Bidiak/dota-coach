/**
 * Measures whether `playbackData` is real for OUR matches, and what it costs.
 *
 * Usage: pnpm --filter @dotacoach/dota-client probe:stratz-playback [matchId]
 *
 * Introspection (2026-07-28) found `MatchPlayerType.playbackData` with 25 event
 * streams including `playerUpdatePositionEvents`. Positions over time are
 * TIER-3 on the insight ladder (`.claude/rules/analysis-quality.md`) — the rung
 * we have been reserving for a Go/manta replay parser we never built. If this
 * field is populated for ordinary ranked matches, ADR-0013's premise changes
 * before it is written.
 *
 * Schema presence is not availability, which is the whole point of this script.
 * Three things decide whether it is usable and none are visible from the type:
 *
 *  1. Is it populated for a normal ranked pub, or only for parsed/pro matches?
 *  2. How big is the payload? ADR-0006 stores raw match JSON in Postgres and
 *     never re-fetches; a per-player event stream is a different order of size
 *     from what that table holds today.
 *  3. What resolution do positions have — every tick, or something coarse?
 *
 * Prints counts and byte sizes ONLY. The payload is never printed and never
 * written to the repo: raw match data stays out of terminals and AI contexts
 * (CLAUDE.md), and this one would be the largest we have ever handled.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";

/** The frozen eval case — a real ranked pub, which is the population we serve. */
const DEFAULT_MATCH_ID = "8879735392";

for (const candidate of [
  ".env.local",
  ".env",
  "../../.env.local",
  "../../.env",
]) {
  const path = resolve(process.cwd(), candidate);
  if (existsSync(path)) process.loadEnvFile(path);
}

const token = process.env["STRATZ_API_TOKEN"];
if (token === undefined || token === "") {
  console.error("FAIL: STRATZ_API_TOKEN not found in env / .env.local / .env");
  process.exit(1);
}

const matchId =
  process.argv.slice(2).find((a) => !a.startsWith("--")) ?? DEFAULT_MATCH_ID;

// One player only. Ten would multiply a payload of unknown size by ten before
// we know what one costs.
const query = `query ProbePlayback($matchId: Long!) {
  match(id: $matchId) {
    id
    durationSeconds
    players {
      steamAccountId
      heroId
      playbackData {
        playerUpdatePositionEvents { time x y }
        csEvents { time }
        buyBackEvents { time }
        runeEvents { time }
        purchaseEvents { time itemId }
      }
    }
  }
}`;

const started = Date.now();
const response = await fetch(STRATZ_GRAPHQL_URL, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "user-agent": "STRATZ_API",
    authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({ query, variables: { matchId: Number(matchId) } }),
});

const text = await response.text();
console.log(
  `HTTP ${response.status}, ${text.length} bytes, ${Date.now() - started}ms`,
);

if (!response.ok) {
  console.error(`FAIL: ${text.slice(0, 400)}`);
  process.exit(1);
}

interface Streams {
  playerUpdatePositionEvents?: unknown[] | null;
  csEvents?: unknown[] | null;
  buyBackEvents?: unknown[] | null;
  runeEvents?: unknown[] | null;
  purchaseEvents?: unknown[] | null;
}

const body = JSON.parse(text) as {
  data?: {
    match?: {
      durationSeconds?: number;
      players?: { heroId?: number; playbackData?: Streams | null }[];
    } | null;
  };
  errors?: { message: string }[];
};

if (body.errors !== undefined && body.errors.length > 0) {
  // A field rejected here is itself the answer: the stream is not offered to us.
  console.error("GraphQL errors:");
  for (const e of body.errors) console.error(`  ${e.message}`);
  process.exit(1);
}

const match = body.data?.match;
if (match === null || match === undefined) {
  console.log("no match returned");
  process.exit(1);
}

const size = (v: unknown[] | null | undefined): string =>
  v === null || v === undefined ? "null" : String(v.length);

console.log(`match ${matchId}, ${match.durationSeconds ?? "?"}s\n`);
for (const [i, player] of (match.players ?? []).entries()) {
  const pb = player.playbackData;
  if (pb === null || pb === undefined) {
    console.log(
      `  player[${i}] hero ${player.heroId ?? "?"}: playbackData = null`,
    );
    continue;
  }
  console.log(
    `  player[${i}] hero ${player.heroId ?? "?"}: positions=${size(pb.playerUpdatePositionEvents)} cs=${size(pb.csEvents)} buyback=${size(pb.buyBackEvents)} runes=${size(pb.runeEvents)} purchases=${size(pb.purchaseEvents)}`,
  );
}

const first = (match.players ?? [])[0]?.playbackData
  ?.playerUpdatePositionEvents;
if (
  Array.isArray(first) &&
  first.length > 1 &&
  match.durationSeconds !== undefined
) {
  console.log(
    `\nposition resolution: ${first.length} samples over ${match.durationSeconds}s ` +
      `= one per ~${(match.durationSeconds / first.length).toFixed(1)}s`,
  );
}

console.log(
  `\n1 call. Payload ${(text.length / 1024).toFixed(0)} KB for ONE match.`,
);
console.log(
  "Compare against what ADR-0006 stores per match today before planning a refetch.",
);
