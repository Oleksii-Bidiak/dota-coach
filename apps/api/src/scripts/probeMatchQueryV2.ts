/**
 * SPEC-0022 §A — the probe that runs BEFORE the corpus refetch.
 *
 * Usage:
 *   pnpm probe:query-v2 -- --dry-run     # selection only, 0 vendor calls
 *   pnpm probe:query-v2                  # 10 matches, 10 calls
 *
 * Why it exists: the widened query is worth ~1549 calls exactly once, and a
 * field that is always null would ride along for every one of them. Ten calls
 * buys the answer. A field empty across all ten is dropped from the shipped
 * query — that decision is the whole point of this script.
 *
 * It also answers the two questions the frozen payloads cannot, because those
 * payloads only ever contained the fields we already selected:
 *
 *  1. Do `rank`, `averageRank` and `actualRank` diverge on the same match?
 *  2. Are `lane`/`role`/`roleBasic` populated where `position` is not? 192 of
 *     1749 corpus matches are skipped as ROLE_UNRESOLVED today, so this one has
 *     a number riding on it.
 *
 * Deliberately samples BOTH kinds — half from the unresolved-position pile,
 * half from ordinary matches — because a fill rate measured only on healthy
 * matches would answer a question nobody asked.
 *
 * Writes nothing. No cache row, no file: this is a measurement, and a probe
 * that mutates state cannot be re-run to check itself.
 */
import { parseArgs } from "node:util";

import { eq } from "drizzle-orm";

import { createDb } from "../db";
import { corpusLabels, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

const FOUNDER_STEAM32 = 1088267496;
const SAMPLE_SIZE = 10;
const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";

/**
 * The CANDIDATE query (SPEC-0022 §B). Not the shipped one — that is written
 * after this probe reports, with the empty fields removed. Keeping it here
 * rather than in `queries.ts` keeps the shipped query honest: nothing enters it
 * unmeasured.
 */
const CANDIDATE_QUERY = /* GraphQL */ `
  query ProbeMatchV2($matchId: Long!) {
    match(id: $matchId) {
      id
      gameVersionId
      endDateTime
      firstBloodTime
      gameMode
      regionId
      numHumanPlayers
      bracket
      rank
      averageRank
      actualRank
      averageImp
      analysisOutcome
      towerStatusRadiant
      towerStatusDire
      barracksStatusRadiant
      barracksStatusDire
      topLaneOutcome
      midLaneOutcome
      bottomLaneOutcome
      radiantNetworthLeads
      radiantExperienceLeads
      radiantKills
      direKills
      pickBans {
        isPick
        heroId
        order
        bannedHeroId
        isRadiant
        playerIndex
        wasBannedSuccessfully
        isCaptain
        baseWinRate
        adjustedWinRate
      }
      towerDeaths {
        time
        npcId
        isRadiant
        attacker
      }
      towerStatus {
        towers {
          npcId
          hp
        }
      }
      laneReport {
        radiant {
          midLane {
            meleeCount
            rangeCount
            siegeCount
            denyCount
            neutralCount
          }
        }
      }
      players {
        steamAccountId
        position
        lane
        role
        roleBasic
        leaverStatus
        level
        gold
        goldSpent
        heroHealing
        isRandom
        award
        behavior
        playerSlot
        invisibleSeconds
        intentionalFeeding
        streakPrediction
        item0Id
        neutral0Id
        gameVersionId
        stats {
          deniesPerMinute
          goldPerMinute
          networthPerMinute
          experiencePerMinute
          actionsPerMinute
          campStack
          itemPurchases {
            time
            itemId
          }
          killEvents {
            time
            target
            byAbility
            byItem
            gold
            xp
            positionX
            positionY
            assist
            isSolo
            isGank
            isInvisible
            isSmoke
            isTpRecently
          }
          wardDestruction {
            time
            gold
            experience
            isWard
          }
        }
      }
    }
  }
`;

/** Every field the probe reports a fill rate for, addressed from the match root. */
const MATCH_FIELDS = [
  "gameVersionId",
  "endDateTime",
  "firstBloodTime",
  "gameMode",
  "regionId",
  "numHumanPlayers",
  "bracket",
  "rank",
  "averageRank",
  "actualRank",
  "averageImp",
  "analysisOutcome",
  "towerStatusRadiant",
  "towerStatusDire",
  "barracksStatusRadiant",
  "barracksStatusDire",
  "topLaneOutcome",
  "midLaneOutcome",
  "bottomLaneOutcome",
  "radiantNetworthLeads",
  "radiantExperienceLeads",
  "radiantKills",
  "direKills",
  "pickBans",
  "towerDeaths",
  "towerStatus",
  "laneReport",
] as const;

const PLAYER_FIELDS = [
  "position",
  "lane",
  "role",
  "roleBasic",
  "leaverStatus",
  "level",
  "gold",
  "goldSpent",
  "heroHealing",
  "isRandom",
  "award",
  "behavior",
  "playerSlot",
  "invisibleSeconds",
  "intentionalFeeding",
  "streakPrediction",
  "item0Id",
  "neutral0Id",
  "gameVersionId",
] as const;

const STATS_FIELDS = [
  "deniesPerMinute",
  "goldPerMinute",
  "networthPerMinute",
  "experiencePerMinute",
  "actionsPerMinute",
  "campStack",
  "itemPurchases",
  "killEvents",
  "wardDestruction",
] as const;

/** Present = not null, and not an empty array. An empty list carries nothing. */
const filled = (value: unknown): boolean =>
  value !== null &&
  value !== undefined &&
  !(Array.isArray(value) && value.length === 0);

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    "dry-run": { type: "boolean" },
    // Explicit ids skip the corpus entirely. The first thing worth knowing
    // about a new query is whether it PARSES, and that question needs one
    // match id — not a database.
    match: { type: "string", multiple: true },
  },
});
const account = Number(args.values.account ?? FOUNDER_STEAM32);
const dryRun = args.values["dry-run"] === true;
const explicitIds = (args.values.match ?? []).map(Number);

loadEnvFiles();
const env = loadEnv();
if (explicitIds.length === 0 && env.DATABASE_URL === undefined) {
  console.error(
    "DATABASE_URL is not set — pass --match <id> to probe without the corpus",
  );
  process.exit(1);
}
const token = process.env["STRATZ_API_TOKEN"];
if (!dryRun && (token === undefined || token === "")) {
  console.error(
    "STRATZ_API_TOKEN is not set — run with --dry-run to select only",
  );
  process.exit(1);
}

// Explicit ids mean "I already know which matches" — the corpus is not opened
// at all then, so the probe works with the database down.
const db =
  explicitIds.length > 0 || env.DATABASE_URL === undefined
    ? undefined
    : createDb(env.DATABASE_URL);

/**
 * Splits the cohort by whether the SUBJECT player's position resolved, reading
 * the cached payload only. This is the 192-match pile, identified without
 * spending anything.
 */
function selectSample(rows: { matchId: number; raw: unknown }[]): {
  unresolved: number[];
  resolved: number[];
  /** Of the unresolved, how many carry no per-player `stats` at all. */
  unresolvedAndUnparsed: number;
} {
  const unresolved: number[] = [];
  const resolved: number[] = [];
  let unresolvedAndUnparsed = 0;
  for (const row of rows) {
    const match = row.raw as {
      players?: {
        steamAccountId?: number;
        position?: string | null;
        stats?: Record<string, unknown> | null;
      }[];
    };
    const player = match.players?.find((p) => p.steamAccountId === account);
    if (player === undefined) continue;
    const position = player.position;
    const known =
      position !== null &&
      position !== undefined &&
      position !== "POSITION_NONE";
    if (known) {
      resolved.push(row.matchId);
      continue;
    }
    unresolved.push(row.matchId);
    // The probe's finding, checkable offline: an unresolved position is not a
    // missing LABEL, it is an unparsed match. A role fetched for one of these
    // buys nothing, because there is no series and no event to analyse either.
    const stats = player.stats;
    const parsed =
      stats !== null &&
      stats !== undefined &&
      Object.values(stats).some(
        (value) =>
          value !== null &&
          value !== undefined &&
          !(Array.isArray(value) && value.length === 0),
      );
    if (!parsed) unresolvedAndUnparsed += 1;
  }
  return { unresolved, resolved, unresolvedAndUnparsed };
}

async function fetchMatch(matchId: number): Promise<unknown> {
  const response = await fetch(STRATZ_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
      // STRATZ rejects the default node UA on this endpoint.
      "user-agent": "STRATZ_API",
    },
    body: JSON.stringify({
      query: CANDIDATE_QUERY,
      variables: { matchId },
    }),
  });
  // GraphQL reports a bad FIELD as 400 with the reason in the body. Throwing on
  // the status alone would discard the one thing this probe exists to learn.
  const text = await response.text();
  let body: {
    data?: { match?: unknown };
    errors?: { message: string }[];
  };
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    throw new Error(
      `HTTP ${response.status}, unparseable body: ${text.slice(0, 400)}`,
    );
  }
  if (body.errors !== undefined && body.errors.length > 0) {
    throw new Error(
      `HTTP ${response.status} — ${body.errors.map((e) => e.message).join(" | ")}`,
    );
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for match ${matchId}`);
  }
  return body.data?.match;
}

const pct = (n: number, total: number): string =>
  total === 0 ? "—" : `${Math.round((n / total) * 100)}%`;

try {
  const rows =
    db === undefined
      ? []
      : await db
          .select({ matchId: corpusLabels.matchId, raw: matches.raw })
          .from(corpusLabels)
          .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
          .where(eq(corpusLabels.cohort, `account:${account}`));

  const { unresolved, resolved, unresolvedAndUnparsed } = selectSample(rows);
  if (db !== undefined) {
    console.log(
      `corpus ${rows.length} matches · position unresolved for the subject: ` +
        `${unresolved.length} · resolved: ${resolved.length}`,
    );
    console.log(
      `of the unresolved, ${unresolvedAndUnparsed} carry NO per-player stats ` +
        `at all (${Math.round((unresolvedAndUnparsed / Math.max(1, unresolved.length)) * 100)}%)\n`,
    );
  }

  const half = Math.floor(SAMPLE_SIZE / 2);
  const corpusSample = [
    ...unresolved.slice(0, half),
    ...resolved.slice(0, SAMPLE_SIZE - Math.min(half, unresolved.length)),
  ].slice(0, SAMPLE_SIZE);
  const sample = explicitIds.length > 0 ? explicitIds : corpusSample;
  const unresolvedInSample = new Set(
    explicitIds.length > 0 ? [] : unresolved.slice(0, half),
  );

  console.log(
    `sample of ${sample.length}: ${unresolvedInSample.size} unresolved-position, ` +
      `${sample.length - unresolvedInSample.size} ordinary`,
  );
  console.log(sample.join(", "), "\n");

  if (dryRun) {
    console.log("--dry-run: selection only, no vendor calls made.");
    process.exit(0);
  }

  const matchFill = new Map<string, number>();
  const playerFill = new Map<string, number>();
  const statsFill = new Map<string, number>();
  let players = 0;
  let bytes = 0;
  const rankRows: string[] = [];
  const roleRescue: string[] = [];

  for (const matchId of sample) {
    const match = (await fetchMatch(matchId)) as Record<string, unknown> | null;
    if (match === null || match === undefined) {
      console.log(`match ${matchId}: no data`);
      continue;
    }
    bytes += JSON.stringify(match).length;

    for (const field of MATCH_FIELDS) {
      if (filled(match[field])) {
        matchFill.set(field, (matchFill.get(field) ?? 0) + 1);
      }
    }
    rankRows.push(
      `${matchId}  rank=${String(match["rank"])}  average=${String(
        match["averageRank"],
      )}  actual=${String(match["actualRank"])}`,
    );

    for (const player of (match["players"] ?? []) as Record<
      string,
      unknown
    >[]) {
      players += 1;
      for (const field of PLAYER_FIELDS) {
        if (filled(player[field])) {
          playerFill.set(field, (playerFill.get(field) ?? 0) + 1);
        }
      }
      const stats = (player["stats"] ?? {}) as Record<string, unknown>;
      for (const field of STATS_FIELDS) {
        if (filled(stats[field])) {
          statsFill.set(field, (statsFill.get(field) ?? 0) + 1);
        }
      }
      // The question with 192 matches riding on it.
      if (
        unresolvedInSample.has(matchId) &&
        player["steamAccountId"] === account
      ) {
        roleRescue.push(
          `${matchId}  position=${String(player["position"])}  ` +
            `lane=${String(player["lane"])}  role=${String(player["role"])}  ` +
            `roleBasic=${String(player["roleBasic"])}`,
        );
      }
    }
  }

  const report = (
    title: string,
    fields: readonly string[],
    fill: Map<string, number>,
    total: number,
  ): void => {
    console.log(`\n## ${title} (of ${total})`);
    for (const field of fields) {
      const n = fill.get(field) ?? 0;
      const flag = n === 0 ? "  ← DROP: empty on every sample" : "";
      console.log(
        `  ${field.padEnd(24)} ${String(n).padStart(4)}  ${pct(n, total)}${flag}`,
      );
    }
  };

  report("match-level", MATCH_FIELDS, matchFill, sample.length);
  report("per-player", PLAYER_FIELDS, playerFill, players);
  report("per-player stats", STATS_FIELDS, statsFill, players);

  console.log("\n## rank / averageRank / actualRank — do they diverge?");
  for (const line of rankRows) console.log(`  ${line}`);

  console.log("\n## the 192: is a role recoverable where position is not?");
  if (roleRescue.length === 0) {
    console.log("  (no unresolved-position matches in the sample)");
  } else {
    for (const line of roleRescue) console.log(`  ${line}`);
  }

  console.log(
    `\npayload: ~${Math.round(bytes / sample.length / 1024)} KB/match ` +
      `(v1 baseline 25 KB) · calls spent: ${sample.length}`,
  );
} finally {
  await db?.$client.end();
}
