import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  classifyFamilyShape,
  DEFAULT_SHAPE_BAR,
  shuffledEnumerationControl,
  type EnumeratedFamilySample,
  type FamilyShape,
} from "../corpus/entityValueShape";

/**
 * ```
 * pnpm probe:message-samples -- --callback <name> [--sub-group <name>] [--json] [--write]
 * ```
 *
 * The rung-1 batch referee for the message-layer bar
 * (`docs/REPLAY-FIELD-BARS.md` § "The message-layer bar", `01.7-13`),
 * pre-registered BEFORE this script's first run. **0 vendor calls, 0 DB
 * calls** — reads `docs/generated/replay-inventory-messages.json` only, the
 * SAME census `replayDescribe.ts` mints from. Default scope:
 * `OnCDOTAMatchMetadataFile` (the Dota client's own post-match scoreboard
 * payload, 120 leaf paths); `--callback` scopes a run to a different
 * callback.
 *
 * Every leaf path is classified by `classifyFamilyShape`
 * (`apps/api/src/corpus/entityValueShape.ts`) — the SAME classifier
 * `entityValueShapeProbe.ts`/`heroEntityProbe.ts` already reuse unmodified,
 * fed here from the message census's own `{ setOn, sample }` row rather than
 * an entity census's value-count histogram. The classifier NEVER receives a
 * path's name, only its measured profile.
 *
 * **The message-layer census carries no per-player/per-match keying at all
 * (docs/REPLAY-FIELD-BARS.md § "The message-layer bar", Structural finding
 * 2)** — one representative `sample` value per leaf path, merged across
 * whatever callback occurrences the census encountered. A rung-1 tie that
 * needs "this SPECIFIC player's value vs an independently known figure for
 * the SAME player/match" is therefore UNBUILDABLE from this artifact as it
 * exists today, and every collision / `avg_gpm_x16` check below reports
 * `0/0` for that reason rather than a fabricated agreement number.
 *
 * `--write` authors real records into
 * `docs/generated/replay-field-descriptions.json` for the target callback
 * (optionally narrowed by `--sub-group`) — every one `undecidable`, per the
 * pre-registered bar's own kill rule (both structural findings apply to
 * every path in this run).
 */

const SUB_GROUPS = [
  "score",
  "counters",
  "ranking",
  "mvp",
  "matchmakingStats",
  "residual",
] as const;
type SubGroup = (typeof SUB_GROUPS)[number];

// --------------------------------------------------------- OnCDOTAMatchMetadataFile sub-groups
//
// The exact partition pre-registered in `docs/REPLAY-FIELD-BARS.md` §
// "The message-layer bar" — sets, not prefix rules, so no ordering bug can
// silently misclassify a path (`metadata.teams.graph_net_worth`, team-level,
// vs `metadata.teams.players.graph_net_worth`, player-level, share a
// dangerous prefix).

const SCORE_PATHS = new Set<string>([
  "metadata.teams.players.farm_score",
  "metadata.teams.players.fight_score",
  "metadata.teams.players.push_score",
  "metadata.teams.players.support_score",
]);

const COUNTER_PATHS = new Set<string>([
  "metadata.teams.players.camps_stacked",
  "metadata.teams.players.wards_dewarded",
  "metadata.teams.players.couriers_killed",
  "metadata.teams.players.rapiers_purchased",
  "metadata.teams.players.aegis_snatched",
  "metadata.teams.players.rampages",
  "metadata.teams.players.triple_kills",
  "metadata.teams.players.observer_wards_placed",
  "metadata.teams.players.sentry_wards_placed",
  "metadata.teams.players.support_gold_spent",
  "metadata.teams.players.win_streak",
  "metadata.teams.players.best_win_streak",
  "metadata.teams.players.lane_selection_flags",
  "metadata.teams.players.rank_mmr_boost_type",
  "metadata.teams.players.hero_xp",
  "metadata.teams.players.featured_hero_sticker_index",
  "metadata.teams.players.featured_hero_sticker_quality",
  "metadata.teams.players.player_slot",
  "metadata.teams.players.team_slot",
  "metadata.teams.players.team_number",
  "metadata.teams.players.game_player_id",
]);

const RANKING_PATHS = new Set<string>([
  "metadata.teams.players.net_worth_rank",
  "metadata.teams.players.avg_gpm_x16",
  "metadata.teams.players.avg_xpm_x16",
  "metadata.teams.players.avg_kills_x16",
  "metadata.teams.players.avg_assists_x16",
  "metadata.teams.players.avg_deaths_x16",
  "metadata.teams.players.best_gpm_x16",
  "metadata.teams.players.best_xpm_x16",
  "metadata.teams.players.best_kills_x16",
  "metadata.teams.players.best_assists_x16",
  "metadata.teams.players.avg_stats_calibrated",
]);

const MVP_PATHS = new Set<string>([
  "metadata.mvp_data",
  "metadata.mvp_data.mvps",
  "metadata.mvp_data.mvps.accolades",
  "metadata.mvp_data.mvps.accolades.detail_value",
  "metadata.mvp_data.mvps.accolades.type",
  "metadata.mvp_data.mvps.player_slot",
]);

const MATCHMAKING_STATS_PATHS = new Set<string>([
  "metadata.matchmaking_stats",
  "metadata.matchmaking_stats.average_queue_time",
  "metadata.matchmaking_stats.behavior_score_variance",
  "metadata.matchmaking_stats.maximum_queue_time",
]);

// Residual's own three named sub-shapes (subject varies within residual).
const RESIDUAL_MATCH_WIDE_PATHS = new Set<string>([
  "match_id",
  "metadata",
  "metadata.lobby_id",
  "metadata.primary_event_id",
  "metadata.primary_event_id_for_display",
  "metadata.report_until_time",
  "version",
]);
const RESIDUAL_TEAM_PATHS = new Set<string>([
  "metadata.teams",
  "metadata.teams.dota_team",
  "metadata.teams.graph_experience",
  "metadata.teams.graph_gold_earned",
  "metadata.teams.graph_net_worth",
]);
const RESIDUAL_PAIR_KILLFEED_PATHS = new Set<string>([
  "metadata.teams.kills",
  "metadata.teams.kills.bounty",
  "metadata.teams.kills.kill_type",
  "metadata.teams.kills.killer_player_slot",
  "metadata.teams.kills.time",
  "metadata.teams.kills.victim_player_slot",
]);

function subGroupOf(path: string): SubGroup {
  if (SCORE_PATHS.has(path)) return "score";
  if (COUNTER_PATHS.has(path)) return "counters";
  if (RANKING_PATHS.has(path)) return "ranking";
  if (MVP_PATHS.has(path)) return "mvp";
  if (MATCHMAKING_STATS_PATHS.has(path)) return "matchmakingStats";
  return "residual";
}

type SubjectTag = "player" | "ally" | "enemy" | "pair" | "team" | "neutral";

function subjectOf(path: string, subGroup: SubGroup): SubjectTag {
  if (
    subGroup === "score" ||
    subGroup === "counters" ||
    subGroup === "ranking" ||
    subGroup === "mvp"
  ) {
    return "enemy";
  }
  if (subGroup === "matchmakingStats") return "neutral";
  // residual
  if (RESIDUAL_MATCH_WIDE_PATHS.has(path)) return "neutral";
  if (RESIDUAL_TEAM_PATHS.has(path)) return "team";
  if (RESIDUAL_PAIR_KILLFEED_PATHS.has(path)) return "pair";
  return "enemy";
}

const SUBJECT_NOTES: Record<SubGroup, string> = {
  score:
    "The per-player farm/fight/push/support role balance, read as one specific OTHER player's own performance — enemy per the individual-identity default (D-13), never a blanket player.",
  counters:
    "A per-player, whole-match counter (wards, camps, kills, streaks, slot identity) about one specific OTHER player — enemy per the individual-identity default (D-13).",
  ranking:
    "A per-player ranking/average figure about one specific OTHER player's performance relative to the match or their own history — enemy per the individual-identity default (D-13). Any *_x16 member's own scaling claim is unverified this run (see the avg_gpm_x16 block).",
  mvp: "Identifies one specific player's own MVP award and accolade — enemy per the individual-identity default (D-13).",
  matchmakingStats:
    "Describes the match's own matchmaking process (queue timing, behavior-score variance) — no side of the match, per the founder's neutral catch-all (docs/REPLAY-FIELD-BARS.md § The record shapes).",
  residual:
    "See the per-path note: a match-wide container (neutral), a per-team container (team), the team-wide kill-feed (pair, a killer/victim relationship between two named players), or per-player nested detail with no rung-1 referee attempted this run (enemy).",
};

interface CandidateRoute {
  id: string;
  statement: string;
  tier: 1 | 2 | 3 | 4;
  status: "candidate" | "pre-registered" | "shipped-elsewhere";
}

/** Generous, candidate-only routes per sub-group (D-11) — no bar is
 * pre-registered here; that happens only for a route the founder picks at
 * sitting 3 (this plan's own Task 3 action text). */
const CANDIDATE_ROUTES: Record<SubGroup, CandidateRoute[]> = {
  score: [
    {
      id: "role-balance-view",
      statement:
        "A per-player farm/fight/push/support role-balance view — the Dota client's own scoring of how a player split their game between these four dimensions, currently unreachable by this product on any other stream.",
      tier: 3,
      status: "candidate",
    },
  ],
  counters: [
    {
      id: "support-utility-view",
      statement:
        "A per-player support-utility view built from camps_stacked/wards_dewarded/couriers_killed/observer_wards_placed/sentry_wards_placed — a support's own contribution, currently only partially reachable via combat-log ward/camp events.",
      tier: 3,
      status: "candidate",
    },
  ],
  ranking: [
    {
      id: "relative-performance-view",
      statement:
        "A per-player relative-performance view (net_worth_rank against the other nine players, avg/best GPM/XPM/kills/assists/deaths against the player's own history) — reachable once a rung-1 or rung-2 tie exists for the *_x16 scaling claim (see the avg_gpm_x16 block).",
      tier: 3,
      status: "candidate",
    },
  ],
  mvp: [
    {
      id: "mvp-accolade-view",
      statement:
        "A per-match MVP/accolade callout naming which player earned the award and why — content this product has no other source for.",
      tier: 3,
      status: "candidate",
    },
  ],
  matchmakingStats: [],
  residual: [],
};

// ------------------------------------------------------------------- args

const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    callback: { type: "string", default: "OnCDOTAMatchMetadataFile" },
    "sub-group": { type: "string" },
    json: { type: "boolean", default: false },
    write: { type: "boolean", default: false },
    root: { type: "string" },
  },
});

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");
const targetCallback = values.callback as string;
const targetSubGroup = values["sub-group"] as string | undefined;
const asJson = values.json === true;
const shouldWrite = values.write === true;

if (
  targetSubGroup !== undefined &&
  !(SUB_GROUPS as readonly string[]).includes(targetSubGroup)
) {
  console.error(
    `--sub-group "${targetSubGroup}" is not one of: ${SUB_GROUPS.join(", ")}`,
  );
  process.exit(1);
}

// -------------------------------------------------------------- inventory

const messagesPath = join(
  repoRoot,
  "docs/generated/replay-inventory-messages.json",
);
if (!existsSync(messagesPath)) {
  console.error(
    `${messagesPath} is missing — run \`pnpm replay:inventory\` first.`,
  );
  process.exit(1);
}

interface MessageFieldRow {
  setOn: number;
  sample: string;
}
interface MessageInventory {
  observed: { replays: { replay: string }[] };
  messages: Record<string, { fields?: Record<string, MessageFieldRow> }>;
}
const inventory = JSON.parse(
  readFileSync(messagesPath, "utf8"),
) as MessageInventory;

const replayPopulation = inventory.observed.replays.length;

const callbackRow = inventory.messages[targetCallback];
if (callbackRow === undefined) {
  console.error(`callback "${targetCallback}" is not in ${messagesPath}.`);
  process.exit(1);
}
const fields = callbackRow.fields ?? {};

interface PathResult {
  path: string;
  subGroup: SubGroup;
  subject: SubjectTag;
  setOn: number;
  shape: FamilyShape;
}

const allPaths = Object.keys(fields).sort();
const scopedPaths =
  targetSubGroup === undefined
    ? allPaths
    : allPaths.filter((p) => subGroupOf(p) === targetSubGroup);

const results: PathResult[] = scopedPaths.map((path) => {
  const row = fields[path]!;
  const subGroup = subGroupOf(path);
  const subject = subjectOf(path, subGroup);
  const shape = classifyFamilyShape(
    {
      sampleCount: row.setOn,
      replayCount: replayPopulation,
      valueCounts: [{ value: row.sample, count: row.setOn }],
    },
    DEFAULT_SHAPE_BAR,
  );
  return { path, subGroup, subject, setOn: row.setOn, shape };
});

// ------------------------------------------------------------------ output

function shapeFigure(shape: FamilyShape): string {
  switch (shape.kind) {
    case "constant":
      return `constant \`${shape.value}\` (${shape.sampleCount})`;
    case "enumerated":
      return `enumerated / ${shape.total}`;
    case "counter":
      return `counter, monotone ${(shape.monotoneRate * 100).toFixed(1)}%`;
    case "clock-coupled":
      return `clock-coupled, r=${shape.correlation.toFixed(3)}`;
    case "continuous":
      return `continuous [${shape.min}, ${shape.median ?? "median unavailable"}, ${shape.max}] / ${shape.sampleCount}`;
    case "undecidable":
      return `undecidable — ${shape.reason} (${shape.sampleCount}/${shape.replayCount})`;
  }
}

if (!asJson) {
  console.log(
    `# Message-sample probe — ${targetCallback} (0 vendor calls, 0 DB calls)\n`,
  );
  console.log(
    `Message-layer replay population: **${replayPopulation}** ` +
      "(docs/generated/replay-inventory-messages.json's own observed.replays.length).\n",
  );
  console.log(
    `${results.length} path(s)${targetSubGroup ? ` (sub-group: ${targetSubGroup})` : ""} of ${allPaths.length} total on \`${targetCallback}\`.\n`,
  );
  console.log("| path | sub-group | subject | setOn | shape |");
  console.log("| --- | --- | --- | ---: | --- |");
  for (const r of results) {
    console.log(
      `| \`${r.path}\` | ${r.subGroup} | ${r.subject} | ${r.setOn} | ${shapeFigure(r.shape)} |`,
    );
  }
  console.log("");
}

// -------------------------------------------------------------- collisions
//
// Every leaf-name collision with a combat-log field OUTSIDE the 67
// inheriting paths (docs/REPLAY-FIELD-BARS.md § "The message-layer bar",
// the name-collision clause). Computed structurally (leaf-name match) —
// the AGREEMENT number is 0/0 for every one, per Structural finding 2: no
// per-player sample survives the census merge to compare against.
interface Collision {
  path: string;
  leaf: string;
}
const KNOWN_COLLISIONS: Collision[] = [
  { path: "metadata.teams.players.stun_duration", leaf: "stun_duration" },
  { path: "metadata.mvp_data.mvps.accolades.type", leaf: "type" },
  {
    path: "metadata.teams.players.auto_style_criteria.value",
    leaf: "value",
  },
  {
    path: "metadata.teams.players.inventory_snapshot.last_hits",
    leaf: "last_hits",
  },
];

if (!asJson) {
  console.log("## Collisions\n");
  console.log(
    "Every message leaf name below also exists as a combat-log field name, " +
      "OUTSIDE the 67 paths that inherit under `OnCMsgDOTACombatLogEntry` " +
      '(docs/REPLAY-FIELD-BARS.md § "The message-layer bar"). The two ' +
      "quantities are measured SEPARATELY — never assumed equal — and the " +
      "agreement rate below is 0/0 for every one: the message-layer census " +
      "carries no per-player/per-match keying (Structural finding 2), so " +
      "no per-player scoreboard sample survives the merge to compare " +
      "against the combat-log stream.\n",
  );
  for (const c of KNOWN_COLLISIONS) {
    if (targetCallback !== "OnCDOTAMatchMetadataFile") continue;
    console.log(
      `- \`${c.path}\` (leaf \`${c.leaf}\`) vs the combat-log field \`${c.leaf}\`: agreement 0/0 — unbuildable this run (see docs/REPLAY-FIELD-BARS.md § "The message-layer bar").`,
    );
  }
  console.log("");
}

// ------------------------------------------------------------- avg_gpm_x16

if (!asJson) {
  console.log("## avg_gpm_x16\n");
  console.log(
    "The `_x16` suffix is a scaling CLAIM, not a fact read off the name " +
      '(`.claude/rules/analysis-quality.md` § "Relative beats absolute"). ' +
      "Test: does the sampled value divided by 16 agree with the banked " +
      "gold stream's own GPM for the same player and match? UNBUILDABLE " +
      "this run — the census carries one representative sample " +
      `(\`${fields["metadata.teams.players.avg_gpm_x16"]?.sample ?? "n/a"}\`) ` +
      "with no player attached to compare against a real per-player GPM " +
      "figure. Agreement rate: 0/0 — `undecidable`, per the message-layer " +
      "bar's own avg_gpm_x16 block.\n",
  );
}

// ---------------------------------------------------------------- control

const enumeratedSamples: EnumeratedFamilySample[] = results
  .filter(
    (
      r,
    ): r is PathResult & {
      shape: Extract<FamilyShape, { kind: "enumerated" }>;
    } => r.shape.kind === "enumerated",
  )
  .map((r) => ({
    family: r.path,
    sampleCount: r.setOn,
    valueCounts: r.shape.values,
  }));

const control = shuffledEnumerationControl(enumeratedSamples);

if (!asJson) {
  console.log(
    `CONTROL — shuffled-enumeration: ${control.shuffledEnumeratedCount}/${control.tested} ` +
      `(${(control.rate * 100).toFixed(1)}%) of paths classified \`enumerated\` also look ` +
      "enumerated under a shuffled draw from every OTHER sampled path's own observations " +
      `— kill threshold 50.0% — ${control.pass ? "PASS" : "FAILED"}.`,
  );
}

if (asJson) {
  console.log(
    JSON.stringify(
      {
        callback: targetCallback,
        replayPopulation,
        results,
        collisions: KNOWN_COLLISIONS,
        shuffledEnumerationControl: control,
      },
      null,
      2,
    ),
  );
}

if (!control.pass) {
  console.error(
    "\nCONTROL FAILED — classifications VOID. No records may be authored " +
      "from this run's output.",
  );
  process.exit(1);
}

// -------------------------------------------------------------------- write

if (shouldWrite) {
  const descPath = join(
    repoRoot,
    "docs/generated/replay-field-descriptions.json",
  );
  if (!existsSync(descPath)) {
    console.error(
      `${descPath} is missing — run \`pnpm replay:describe\` first.`,
    );
    process.exit(1);
  }
  interface DescriptionsArtifact {
    fields: Record<string, Record<string, unknown> & { provenance?: string }>;
    [key: string]: unknown;
  }
  const desc = JSON.parse(
    readFileSync(descPath, "utf8"),
  ) as DescriptionsArtifact;

  let written = 0;
  let skipped = 0;
  for (const r of results) {
    const key = `msg:${r.path}`;
    if (desc.fields[key]?.provenance !== undefined) {
      skipped += 1;
      continue;
    }
    const routes = CANDIDATE_ROUTES[r.subGroup];
    desc.fields[key] = {
      ...(desc.fields[key] ?? {}),
      provenance: "undecidable",
      description:
        `MEASURED ATTEMPT, UNDECIDABLE: ${r.setOn} sample(s) across ` +
        `${replayPopulation} replay(s) — below the pre-registered minimum ` +
        'of 100 samples / 5 replays (docs/REPLAY-FIELD-BARS.md § "The ' +
        'message-layer bar"). No independent rung-1 tie is buildable ' +
        "either: the message-layer census carries no per-player/per-match " +
        "keying (Structural finding 2, same section) — one representative " +
        "sample per leaf path, never matched to a specific player or match.",
      evidence: {
        refereeAttempted:
          "pnpm probe:message-samples, rung 1 (message-layer census, docs/generated/replay-inventory-messages.json)",
        rung: 1,
        number: `${r.setOn} sample(s) / ${replayPopulation} replay(s) vs the pre-registered 100-sample/5-replay minimum`,
        recordedIn: 'docs/REPLAY-FIELD-BARS.md § "The message-layer bar"',
      },
      family: key,
      routes,
      tier: routes.length > 0 ? 3 : null,
      subject: r.subject,
      subjectNote: SUBJECT_NOTES[r.subGroup],
    };
    written += 1;
  }

  writeFileSync(descPath, `${JSON.stringify(desc, null, 2)}\n`);
  console.log(
    `\nwrote ${written} record(s), skipped ${skipped} (already provenanced).`,
  );
}

process.exit(0);
