/**
 * Samples how many of OUR matches actually carry `playbackData`.
 *
 * Usage: pnpm --filter @dotacoach/dota-client probe:playback-coverage <matchId...>
 *
 * The single-match probe proved tier-3 data exists and survives replay expiry
 * (ADR-0013). It did not prove it exists for the corpus, and one match is one
 * match: a tier-3 detector that silently dies on half the population is worse
 * than no detector, because the silence looks like "nothing to report".
 *
 * Availability is read from the `playbackData` OBJECT being non-null, not from
 * a stream being non-empty — a match with no buybacks is not a match without
 * playback data, and conflating those would report the wrong number in the
 * flattering direction.
 *
 * Streams are kept deliberately small (`{ time }` only, no positions): this
 * asks "is it there", not "what does it say". The full payload is ~576 KB per
 * match and there is no reason to move that to answer a yes/no.
 *
 * Paced at 1.5 s/call — STRATZ allows 150/minute, and bulk reads stay
 * sequential and courteous (ADR-0007).
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";
const THROTTLE_MS = 1500;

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

const ids = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (ids.length === 0) {
  console.error("usage: probe:playback-coverage <matchId> [matchId...]");
  process.exit(1);
}

const query = `query Coverage($matchId: Long!) {
  match(id: $matchId) {
    id
    startDateTime
    durationSeconds
    players {
      heroId
      playbackData {
        csEvents { time }
        buyBackEvents { time }
      }
    }
  }
}`;

interface Player {
  heroId?: number;
  playbackData?: {
    csEvents?: unknown[] | null;
    buyBackEvents?: unknown[] | null;
  } | null;
}

let withPlayback = 0;
let partial = 0;
let none = 0;
let missing = 0;
let bytes = 0;

console.log(`sampling ${ids.length} matches for playbackData coverage\n`);

for (const [index, id] of ids.entries()) {
  if (index > 0) await new Promise((r) => setTimeout(r, THROTTLE_MS));

  const response = await fetch(STRATZ_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": "STRATZ_API",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables: { matchId: Number(id) } }),
  });

  const text = await response.text();
  bytes += text.length;

  if (!response.ok) {
    console.log(`  ${id}: HTTP ${response.status}`);
    missing += 1;
    continue;
  }

  const body = JSON.parse(text) as {
    data?: { match?: { startDateTime?: number; players?: Player[] } | null };
    errors?: { message: string }[];
  };

  if (body.errors !== undefined && body.errors.length > 0) {
    console.log(`  ${id}: error ${body.errors[0]?.message ?? "?"}`);
    missing += 1;
    continue;
  }

  const match = body.data?.match;
  if (match === null || match === undefined) {
    console.log(`  ${id}: no match`);
    missing += 1;
    continue;
  }

  const players = match.players ?? [];
  const populated = players.filter((p) => p.playbackData != null).length;
  const totalCs = players.reduce(
    (sum, p) => sum + (p.playbackData?.csEvents?.length ?? 0),
    0,
  );
  const date =
    match.startDateTime === undefined
      ? "?"
      : new Date(match.startDateTime * 1000).toISOString().slice(0, 10);

  if (populated === players.length && players.length > 0) withPlayback += 1;
  else if (populated > 0) partial += 1;
  else none += 1;

  console.log(
    `  ${id} (${date}): playbackData on ${populated}/${players.length} players, ${totalCs} cs events`,
  );
}

const n = ids.length;
const pct = (v: number): string => `${Math.round((v / n) * 100)}%`;
console.log(
  `\nfull ${withPlayback}/${n} (${pct(withPlayback)}) · partial ${partial} · none ${none} · unreadable ${missing}`,
);
console.log(
  `${n} calls, ${(bytes / 1024).toFixed(0)} KB (streams trimmed to {time})`,
);
