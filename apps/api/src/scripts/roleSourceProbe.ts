import { parseArgs } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";

import { asc, desc, eq } from "drizzle-orm";

import { DotaClientError, mapStratzMatch } from "@dotacoach/dota-client";
import { ROLES, type Role } from "@dotacoach/core";

import {
  BudgetExhaustedError,
  createBudgetedFetch,
  createPostgresCallBudget,
} from "../budget/callBudget";
import { createOpenDotaClient } from "@dotacoach/dota-client";
import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { corpusLabels } from "../db/schema";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles, vendorCaps } from "../env";

/**
 * ```
 * pnpm probe:role-source -- --dry-run   # sample composition only, 0 vendor calls
 * pnpm probe:role-source                # ≤263 OpenDota calls, ~11 minutes
 * ```
 *
 * SPEC-0064 §A — does OpenDota's parsed `position_est` agree with the role
 * label we already have, and does it reach the matches where we have none?
 *
 * **It measures a second vendor against a first vendor, not against ground
 * truth.** Our `player.role` comes from STRATZ's `position` field
 * (`roleFromPosition`), so "agreement" here is agreement between two vendors
 * and the bars are set where they are because of it.
 *
 * **The three bars were written before these numbers existed** (spec §A.4) and
 * this file must not invent, widen or re-read one. If any bar fails, no source
 * is adopted and the probe report is the deliverable.
 */

/** Same default viewer as `reportCandidates.ts` — the skipped 203 are his. */
const FOUNDER_STEAM32 = 1088267496;

/**
 * The pre-registered ceiling (spec §A.2): every UNRESOLVED match (203 at
 * writing) plus 10 confident matches per cohort label (6 labels). A run that
 * would exceed it REFUSES rather than truncating — the acceptance criterion is
 * «≤ 263 calls», and a silently shortened sample is the failure mode the
 * kill-rule exists against.
 */
const PROBE_CALL_CAP = 263;

/**
 * Not caution — measured. The VENDOR-INVENTORY Part 5 row-21 run lost its last
 * 16 calls to a 429 and a follow-up 65 s later was STILL 429: the penalty
 * window outlives a minute.
 */
const PACE_MS = 2500;

/** Confident matches sampled per cohort label (spec §A.2). */
const PER_COHORT = 10;

/** Below this a position's agreement is «insufficient sample» (spec §A.4). */
const MIN_POSITION_ROWS = 30;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    "dry-run": { type: "boolean" },
    "max-calls": { type: "string" },
  },
});
const account = Number(args.values.account ?? FOUNDER_STEAM32);
if (!Number.isInteger(account) || account <= 0) {
  console.error("--account must be a positive steam32 id");
  process.exit(1);
}
const dryRun = args.values["dry-run"] === true;
// A malformed --max-calls must fall back to the cap, never to NaN: a NaN makes
// every ">= cap" check false and disables the one guarantee this script owes.
const requestedCap = Number(args.values["max-calls"] ?? PROBE_CALL_CAP);
const callCap = Number.isFinite(requestedCap)
  ? Math.min(requestedCap, PROBE_CALL_CAP)
  : PROBE_CALL_CAP;

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — both populations come from the DB");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);
const budget = createPostgresCallBudget(db, vendorCaps(env));
const openDota = createOpenDotaClient({
  fetchImpl: createBudgetedFetch(fetch, budget, "opendota"),
});

/** Our own label for every player of one match, read off the banked payload. */
interface OurLabels {
  matchId: number;
  /** steam32 → our role, for the rows where we HAVE one. */
  confident: Map<number, Role>;
  /** True when the viewer plays this match and we have no role for them. */
  viewerUnresolved: boolean;
}

async function readOurLabels(matchId: number): Promise<OurLabels | undefined> {
  const raw = await cache.getMatch(matchId);
  if (raw === undefined || raw === null) return undefined;
  const match = mapStratzMatch(raw);
  const confident = new Map<number, Role>();
  for (const player of match.players) {
    if (player.role !== undefined)
      confident.set(player.steamAccountId, player.role);
  }
  const viewer = match.players.find((p) => p.steamAccountId === account);
  return {
    matchId,
    confident,
    // `isRanked === false` is checked because it is checked FIRST on the real
    // path (`reportService.ts`: NOT_RANKED, then PLAYER_NOT_IN_MATCH, then
    // ROLE_UNRESOLVED). Without it this probe re-derives a population that
    // merely looks like the skip set, and an unranked row would count as
    // ROLE_UNRESOLVED here while `report:candidates` files it elsewhere —
    // silently, since nothing compares the two counts.
    viewerUnresolved:
      match.isRanked !== false &&
      viewer !== undefined &&
      viewer.role === undefined,
  };
}

const pct = (n: number, of: number): string =>
  of === 0 ? "n/a" : `${((n / of) * 100).toFixed(1)}%`;

try {
  // --- selection: 0 vendor calls ------------------------------------------
  const cohortRows = await db
    .select({ matchId: corpusLabels.matchId, cohort: corpusLabels.cohort })
    .from(corpusLabels)
    .orderBy(asc(corpusLabels.cohort), desc(corpusLabels.matchId));
  const byCohort = new Map<string, number[]>();
  for (const row of cohortRows) {
    const list = byCohort.get(row.cohort) ?? [];
    list.push(row.matchId);
    byCohort.set(row.cohort, list);
  }

  // UNRESOLVED: the matches `report:candidates` skips — cohort account:<id>,
  // viewer row only, because that is the row the skip costs. The unit is the
  // MATCH (spec §A.1); mixing it with the player-row unit below is how a
  // resolution rate gets quoted off an agreement denominator.
  const viewerCohort = `account:${account}`;
  const viewerMatchIds = await db
    .select({ matchId: corpusLabels.matchId })
    .from(corpusLabels)
    .where(eq(corpusLabels.cohort, viewerCohort))
    .orderBy(desc(corpusLabels.matchId));
  console.log(
    `reading ${viewerMatchIds.length} banked payload(s) of cohort ${viewerCohort} to find the ROLE_UNRESOLVED set…`,
  );
  const unresolved: number[] = [];
  const viewerLabels = new Map<number, OurLabels>();
  // One payload at a time: a single SELECT over ~1.6k deep payloads is the
  // shape that has OOM'd this repo before.
  for (const { matchId } of viewerMatchIds) {
    const labels = await readOurLabels(matchId);
    if (labels === undefined) continue;
    viewerLabels.set(matchId, labels);
    if (labels.viewerUnresolved) unresolved.push(matchId);
  }
  console.log(
    `  ${unresolved.length} match(es) with an unresolved VIEWER role`,
  );

  // CONFIDENT: player-rows where our role is defined. Sampled 10 matches per
  // cohort label, newest first, taking only matches that actually carry a
  // confident row — a match with none would spend a call on nothing.
  const confidentSample: { matchId: number; cohort: string }[] = [];
  const confidentLabels = new Map<number, OurLabels>();
  const shortfalls: string[] = [];
  for (const [cohort, ids] of [...byCohort].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    let taken = 0;
    for (const matchId of ids) {
      if (taken >= PER_COHORT) break;
      const labels =
        viewerLabels.get(matchId) ?? (await readOurLabels(matchId));
      if (labels === undefined || labels.confident.size === 0) continue;
      confidentLabels.set(matchId, labels);
      confidentSample.push({ matchId, cohort });
      taken += 1;
    }
    if (taken < PER_COHORT) {
      // Stated, never backfilled from another cohort (spec §A.2).
      shortfalls.push(`${cohort}: ${taken}/${PER_COHORT}`);
    }
  }

  // A match can serve BOTH populations (its viewer row is unresolved while its
  // other rows are labelled), and it is fetched once — which can only lower
  // the call count below the pre-registered ceiling.
  const fetchList = [
    ...new Set([...unresolved, ...confidentSample.map((s) => s.matchId)]),
  ];

  console.log("\n=== planned sample");
  console.log(`  UNRESOLVED matches (viewer-row unit)   ${unresolved.length}`);
  console.log(
    `  CONFIDENT matches (player-row unit)    ${confidentSample.length}`,
  );
  for (const [cohort] of [...byCohort].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    const n = confidentSample.filter((s) => s.cohort === cohort).length;
    const rows = confidentSample
      .filter((s) => s.cohort === cohort)
      .reduce(
        (sum, s) => sum + (confidentLabels.get(s.matchId)?.confident.size ?? 0),
        0,
      );
    console.log(
      `    ${cohort.padEnd(28)} ${n} match(es), ${rows} confident player-row(s)`,
    );
  }
  if (shortfalls.length > 0) {
    console.log(
      `  cohort shortfalls (stated, never backfilled): ${shortfalls.join(", ")}`,
    );
  }
  console.log(
    `  distinct matches to fetch              ${fetchList.length}` +
      ` (a match serving both populations is fetched once)`,
  );
  console.log(
    `  planned OpenDota calls                 ${fetchList.length}/${PROBE_CALL_CAP}`,
  );

  if (fetchList.length > callCap) {
    console.error(
      `\nREFUSING: the planned sample needs ${fetchList.length} calls, above the cap of ${callCap}.` +
        ` The ceiling is pre-registered in SPEC-0064 §A.2 — raising it is a spec change, not a flag.`,
    );
    process.exit(2);
  }
  if (dryRun) {
    console.log("\n--dry-run: selection only, 0 vendor calls made.");
    process.exit(0);
  }

  // --- the fetch: sequential, paced, budgeted ------------------------------
  interface FetchedFacts {
    hasParsed?: boolean;
    /** steam32 → the vendor's row. Anonymous players cannot be joined. */
    byAccount: Map<
      number,
      {
        positionEst?: unknown;
        laneRole?: unknown;
        lane?: unknown;
        isRoaming?: unknown;
      }
    >;
  }
  const fetched = new Map<number, FetchedFacts>();
  let spent = 0;
  let truncatedAt: string | undefined;
  let fetchFailed = 0;

  for (const matchId of fetchList) {
    if (spent >= callCap) {
      truncatedAt = `local call cap ${callCap}`;
      break;
    }
    await sleep(PACE_MS);
    try {
      const facts = await openDota.fetchMatchRoleFacts(matchId);
      spent += 1;
      const byAccount = new Map<
        number,
        {
          positionEst?: unknown;
          laneRole?: unknown;
          lane?: unknown;
          isRoaming?: unknown;
        }
      >();
      for (const player of facts.players) {
        if (player.accountId === undefined) continue;
        byAccount.set(player.accountId, {
          positionEst: player.positionEst,
          laneRole: player.laneRole,
          lane: player.lane,
          isRoaming: player.isRoaming,
        });
      }
      fetched.set(matchId, { hasParsed: facts.hasParsed, byAccount });
    } catch (error) {
      if (error instanceof BudgetExhaustedError) {
        truncatedAt = `QUOTA_BUDGET — ${error.message}`;
        break;
      }
      if (error instanceof DotaClientError && error.code === "RATE_LIMITED") {
        spent += 1;
        truncatedAt = "RATE_LIMITED (429 survived the retry policy)";
        break;
      }
      if (error instanceof DotaClientError) {
        // A refused or unreadable payload is a FETCH failure, not vendor
        // silence about roles — it belongs in neither numerator.
        spent += 1;
        fetchFailed += 1;
        continue;
      }
      throw error;
    }
  }

  // --- CONFIDENT: agreement, per position, plus the full matrix ------------
  let confidentRows = 0;
  let absentUnfetched = 0;
  let absentNoJoin = 0;
  let absentNoValue = 0;
  let absentNoValueUnparsed = 0;
  let agree = 0;
  let disagree = 0;
  /** our role → observed `position_est`, printed verbatim (spec §A.3). */
  const matrix = new Map<Role, Map<string, number>>();
  const perPosition = new Map<Role, { supplied: number; agree: number }>();
  /** The fields adopted by nothing, printed anyway (non-goal 5). */
  const laneRoleValues = new Map<string, number>();
  const laneValues = new Map<string, number>();
  const roamingValues = new Map<string, number>();

  /** The hypothesis under test — `position_est: n → posN`, and nothing else. */
  const hypothesis = (value: unknown): Role | undefined => {
    const slot = `pos${String(value)}`;
    return (ROLES as readonly string[]).includes(slot)
      ? (slot as Role)
      : undefined;
  };

  for (const sample of confidentSample) {
    const ours = confidentLabels.get(sample.matchId);
    const theirs = fetched.get(sample.matchId);
    if (ours === undefined) continue;
    for (const [steamAccountId, role] of ours.confident) {
      confidentRows += 1;
      if (theirs === undefined) {
        absentUnfetched += 1;
        continue;
      }
      const row = theirs.byAccount.get(steamAccountId);
      if (row === undefined) {
        absentNoJoin += 1;
        continue;
      }
      laneRoleValues.set(
        String(row.laneRole),
        (laneRoleValues.get(String(row.laneRole)) ?? 0) + 1,
      );
      laneValues.set(
        String(row.lane),
        (laneValues.get(String(row.lane)) ?? 0) + 1,
      );
      roamingValues.set(
        String(row.isRoaming),
        (roamingValues.get(String(row.isRoaming)) ?? 0) + 1,
      );
      if (row.positionEst === undefined || row.positionEst === null) {
        absentNoValue += 1;
        if (theirs.hasParsed === false) absentNoValueUnparsed += 1;
        continue;
      }
      const observed = String(row.positionEst);
      const cell = matrix.get(role) ?? new Map<string, number>();
      cell.set(observed, (cell.get(observed) ?? 0) + 1);
      matrix.set(role, cell);
      const tally = perPosition.get(role) ?? { supplied: 0, agree: 0 };
      tally.supplied += 1;
      const matched = hypothesis(row.positionEst) === role;
      if (matched) {
        tally.agree += 1;
        agree += 1;
      } else {
        disagree += 1;
      }
      perPosition.set(role, tally);
    }
  }
  const supplied = agree + disagree;

  // --- UNRESOLVED: reach, and whose silence it is --------------------------
  let unresolvedFetched = 0;
  let unresolvedNoJoin = 0;
  let unresolvedSupplied = 0;
  let unresolvedMappable = 0;
  let unresolvedParsedTrue = 0;
  let unresolvedParsedFalse = 0;
  let unresolvedParsedUnknown = 0;
  for (const matchId of unresolved) {
    const theirs = fetched.get(matchId);
    if (theirs === undefined) continue;
    unresolvedFetched += 1;
    if (theirs.hasParsed === true) unresolvedParsedTrue += 1;
    else if (theirs.hasParsed === false) unresolvedParsedFalse += 1;
    else unresolvedParsedUnknown += 1;
    const row = theirs.byAccount.get(account);
    if (row === undefined) {
      unresolvedNoJoin += 1;
      continue;
    }
    if (row.positionEst === undefined || row.positionEst === null) continue;
    unresolvedSupplied += 1;
    if (hypothesis(row.positionEst) !== undefined) unresolvedMappable += 1;
  }

  // --- report ---------------------------------------------------------------
  console.log(`\n=== the run`);
  console.log(`  OpenDota calls spent                   ${spent}/${callCap}`);
  console.log(`  matches fetched successfully           ${fetched.size}`);
  console.log(`  fetch failures (HTTP refusal)          ${fetchFailed}`);
  if (truncatedAt !== undefined) {
    console.log(
      `\n  *** RUN TRUNCATED at ${fetched.size}/${fetchList.length} matches — ${truncatedAt}`,
    );
    console.log(
      `  *** THIS IS NOT A MEASUREMENT. The bars are NOT evaluated below;`,
    );
    console.log(
      `  *** re-run to complete the sample (founder decision, 2026-08-13).`,
    );
  }

  console.log(
    `\n=== CONFIDENT set — unit: the player-row (matchId, steamAccountId)`,
  );
  console.log(`  confident player-rows in the sample    ${confidentRows}`);
  console.log(`  ABSENT — match never fetched           ${absentUnfetched}`);
  console.log(
    `  ABSENT — player not joinable           ${absentNoJoin}  (anonymous profile / not in the vendor's roster)`,
  );
  console.log(
    `  ABSENT — no position_est               ${absentNoValue}  (of which ${absentNoValueUnparsed} on has_parsed:false)`,
  );
  console.log(`  source SUPPLIED a value                ${supplied}`);
  console.log(
    `    agrees with our label                ${agree}  ${pct(agree, supplied)}`,
  );
  console.log(
    `    disagrees                            ${disagree}  ${pct(disagree, supplied)}`,
  );

  console.log(
    `\n=== agreement PER POSITION (never in total alone — spec §A.4 BAR 2)`,
  );
  console.log("  keyed by OUR label, which is the reference being tested.");
  console.log("  position   supplied   agree   rate      note");
  for (const role of ROLES) {
    const tally = perPosition.get(role);
    const n = tally?.supplied ?? 0;
    console.log(
      `  ${role.padEnd(9)} ${n.toString().padStart(8)} ${(tally?.agree ?? 0)
        .toString()
        .padStart(7)}   ${pct(tally?.agree ?? 0, n).padStart(7)}   ` +
        (n < MIN_POSITION_ROWS
          ? `insufficient sample (<${MIN_POSITION_ROWS} rows) — excluded from BAR 2 and never averaged into BAR 1`
          : ""),
    );
  }

  console.log(
    `\n=== the full confusion matrix (rows: our role · columns: observed position_est)`,
  );
  console.log(
    "  every observed value is printed verbatim, including unexpected ones:",
  );
  console.log(
    "  a name is not a meaning, and a systematic off-by-one must show as",
  );
  console.log(
    "  STRUCTURE rather than hide inside a low agreement percentage.",
  );
  const observedValues = [
    ...new Set([...matrix.values()].flatMap((cell) => [...cell.keys()])),
  ].sort();
  console.log(
    `  ${"".padEnd(9)}${observedValues.map((v) => v.padStart(8)).join("")}`,
  );
  for (const role of ROLES) {
    const cell = matrix.get(role);
    if (cell === undefined) continue;
    console.log(
      `  ${role.padEnd(9)}${observedValues
        .map((v) => (cell.get(v) ?? 0).toString().padStart(8))
        .join("")}`,
    );
  }

  console.log(
    `\n=== lane_role / lane / is_roaming — printed, adopted by NOTHING`,
  );
  console.log(
    "  (spec non-goal 5; lane_role has four values against our five roles",
  );
  console.log("  and cannot address the pos4/pos5 cell by construction)");
  const distribution = (label: string, values: Map<string, number>): void =>
    console.log(
      `  ${label.padEnd(11)}${[...values]
        .sort((a, b) => b[1] - a[1])
        .map(([value, n]) => `${value}:${n}`)
        .join("  ")}`,
    );
  distribution("lane_role", laneRoleValues);
  distribution("lane", laneValues);
  distribution("is_roaming", roamingValues);

  console.log(`\n=== UNRESOLVED set — unit: the MATCH, viewer row only`);
  console.log(`  matches skipped as ROLE_UNRESOLVED      ${unresolved.length}`);
  console.log(`  fetched                                ${unresolvedFetched}`);
  console.log(`  viewer not joinable in the payload     ${unresolvedNoJoin}`);
  console.log(
    `  source SUPPLIED a position_est         ${unresolvedSupplied}  ${pct(unresolvedSupplied, unresolved.length)} of the population` +
      ` · ${pct(unresolvedSupplied, unresolvedFetched)} of what was fetched`,
  );
  console.log(
    `    of which map to pos1…pos5            ${unresolvedMappable}  ${pct(unresolvedMappable, unresolved.length)}`,
  );
  console.log(
    `  od_data.has_parsed  true ${unresolvedParsedTrue} · false ${unresolvedParsedFalse} · absent ${unresolvedParsedUnknown}` +
      ` — so a BAR 3 failure is attributable to vendor silence rather than to our join`,
  );

  console.log(
    `\n=== THE BARS (written before these numbers existed — spec §A.4)`,
  );
  if (truncatedAt !== undefined) {
    console.log(
      "  NOT EVALUATED — the run was truncated and a partial sample is not a",
    );
    console.log(
      "  measurement. Re-run to complete it; no bar may be read from this output.",
    );
  } else {
    const bar1 = supplied > 0 && agree / supplied >= 0.95;
    const graded = ROLES.filter(
      (role) => (perPosition.get(role)?.supplied ?? 0) >= MIN_POSITION_ROWS,
    );
    const bar2Failures = graded.filter((role) => {
      const tally = perPosition.get(role)!;
      return tally.agree / tally.supplied < 0.85;
    });
    const bar2 = graded.length > 0 && bar2Failures.length === 0;
    // Against the FULL pre-registered population, not against what we managed
    // to fetch. A match whose fetch failed is not evidence that the source
    // reaches it, and dividing by `unresolvedFetched` would quietly drop those
    // matches out of the denominator — which can only move the rate UP. The
    // two are identical whenever nothing failed, which is the case that
    // produced this run's 9.9%; the guard is for the run that isn't.
    const bar3 =
      unresolved.length > 0 && unresolvedSupplied / unresolved.length >= 0.5;
    console.log(
      `  BAR 1 — agreement ≥95% over supplied rows      ${pct(agree, supplied)}  ${bar1 ? "PASS" : "FAIL"}`,
    );
    console.log(
      `  BAR 2 — ≥85% on every position with ≥30 rows   ${
        graded.length === 0
          ? "no position reached 30 rows"
          : bar2Failures.length === 0
            ? `all ${graded.length} graded position(s) clear it`
            : `below on ${bar2Failures.join(", ")}`
      }  ${bar2 ? "PASS" : "FAIL"}`,
    );
    console.log(
      `  BAR 3 — reach ≥50% of UNRESOLVED viewer-rows   ${pct(unresolvedSupplied, unresolved.length)}  ${bar3 ? "PASS" : "FAIL"}`,
    );
    console.log(
      `\n  ALL THREE MUST PASS → ${bar1 && bar2 && bar3 ? "ADOPT (spec §B is implemented)" : "KILL-RULE: no source is adopted, §B stays unimplemented, no table is created"}`,
    );
    console.log(
      "  No bar may be re-read, swept, widened or re-derived now that the numbers",
    );
    console.log(
      "  exist. A bar that looks wrong in hindsight is a spec change with the",
    );
    console.log("  founder's name on it, written before a second run.");
  }
} finally {
  await db.$client.end();
}
