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

// ============================================================================
// 01.7-14 — the remaining message groups (extends this probe; does NOT
// touch the OnCDOTAMatchMetadataFile logic above, which stays exactly as
// 01.7-13 wrote it).
//
// docs/REPLAY-FIELD-BARS.md § "The message-layer bar" Structural findings 1
// (1-replay census) and 2 (no per-instance keying) are INHERITED, never
// re-derived — every classification below therefore lands `undecidable` via
// classifyFamilyShape's own replayCount<5 branch, exactly like the
// OnCDOTAMatchMetadataFile records above. Nothing here widens the census.
// ============================================================================

type RemainingGroup =
  "projectiles" | "unitEvents" | "serverAndDemo" | "playerActions" | "residual";

const REMAINING_GROUPS: readonly RemainingGroup[] = [
  "projectiles",
  "unitEvents",
  "serverAndDemo",
  "playerActions",
  "residual",
];

/** Already authored (01.7-13): matchMetadata individually, combatEntry via
 * inheritance. Never reprocessed by the --all-remaining walk. */
const ALREADY_HANDLED_CALLBACKS = new Set<string>([
  "OnCDOTAMatchMetadataFile",
  "OnCMsgDOTACombatLogEntry",
]);

const PROJECTILE_CALLBACKS = [
  "OnCDOTAUserMsg_CreateLinearProjectile",
  "OnCDOTAUserMsg_TE_Projectile",
  "OnCDOTAUserMsg_TE_ProjectileLoc",
];

const UNIT_EVENT_CALLBACKS = ["OnCDOTAUserMsg_UnitEvent"];

const SERVER_AND_DEMO_CALLBACKS = [
  "OnCSVCMsg_ServerInfo",
  "OnCDemoFileInfo",
  "OnCDemoFileHeader",
  "OnCDemoFullPacket",
  "OnCSVCMsg_PacketEntities",
  "OnCSVCMsg_CreateStringTable",
  "OnCNETMsg_SpawnGroup_Load",
];

/** `game_info.dota.player_info.*` sub-paths on OnCSVCMsg_ServerInfo identify
 * ONE specific player's own identity (hero_name/player_name/steamid/
 * game_team/is_fake_client) — enemy per the individual-identity default,
 * still with routes: [] since identity is not a performance signal. */
const SERVER_INFO_PLAYER_IDENTITY_PREFIX = "game_info.dota.player_info";

interface PlayerActionCallbackMeta {
  subject: SubjectTag;
  routeId: string;
  routeStatement: string;
  subjectNote: string;
}

const PLAYER_ACTION_CALLBACK_META: Record<string, PlayerActionCallbackMeta> = {
  OnCDOTAUserMsg_SpectatorPlayerUnitOrders: {
    subject: "enemy",
    routeId: "unit-order-decision-view",
    routeStatement:
      "A per-player unit-order stream (move/attack/hold orders, target selection, queueing, ping) — the closest artifact this product has to one specific player's own micro decision-making, currently unreachable by any other banked stream.",
    subjectNote:
      "Describes ONE specific OTHER player's own unit-order decisions — enemy per the individual-identity default (D-13).",
  },
  OnCDOTAUserMsg_LocationPing: {
    subject: "enemy",
    routeId: "ping-communication-view",
    routeStatement:
      "A per-player location-ping stream (where and when a player pinged the map, and what kind of ping) — a proxy for map awareness and team communication, currently unreachable by any other banked stream.",
    subjectNote:
      "Describes ONE specific OTHER player's own ping action (player_id) — enemy per the individual-identity default (D-13).",
  },
  OnCDOTAUserMsg_ChatEvent: {
    subject: "team",
    routeId: "chat-announcement-view",
    routeStatement:
      "A team-wide chat/kill-streak announcement stream naming up to six involved player slots (playerid_1..6) — content only available here.",
    subjectNote:
      "Names up to six player slots in one event (a team-wide chat-wheel/kill-streak announcement) — team, since the event is not about one specific player.",
  },
  OnCDOTAUserMsg_ProjectionAbility: {
    subject: "pair",
    routeId: "projection-ability-cast-view",
    routeStatement:
      "A per-cast caster-to-victim targeting record for server-tracked projection abilities (e.g. a channelled disable naming its own victim) — reachable once tied to the banked ability-cast stream for the SAME cast.",
    subjectNote:
      "Names a caster (caster_ent_index) and a victim (victim_ent_index) — pair, a caster/victim relationship between two named units, per the attacker/target-name precedent (docs/REPLAY-FIELD-BARS.md § The record shapes).",
  },
  OnCDOTAUserMsg_CourierKilledAlert: {
    subject: "pair",
    routeId: "courier-death-view",
    routeStatement:
      "A per-courier-kill record naming the killer (killer_player_id) and the owning player/team (owning_player_id/team) — a decision-relevant event (courier sniping) with no other banked source.",
    subjectNote:
      "Names a killer and the owning player/team — pair, a killer/victim-like relationship between two named players, per the matchMetadata kill-feed precedent (docs/REPLAY-FIELD-BARS.md § The record shapes).",
  },
};
const PLAYER_ACTION_CALLBACKS = Object.keys(PLAYER_ACTION_CALLBACK_META);

/** The one path this plan found shared between two playerActions callbacks
 * (`ability_id`, on both `OnCDOTAUserMsg_SpectatorPlayerUnitOrders` and
 * `OnCDOTAUserMsg_ProjectionAbility` — measured directly against the live
 * artifact). Resolved to the ProjectionAbility reading (a specific ability
 * cast naming a caster and a victim) since that is the more specific fact —
 * stated here rather than silently picked. */
const PLAYER_ACTION_PATH_OVERRIDE: Record<string, string> = {
  ability_id: "OnCDOTAUserMsg_ProjectionAbility",
};

/** messages.residual's own "gameplayEvents" sub-bucket (docs/REPLAY-FIELD-BARS.md
 * § "## Bars", the messages.residual row) — a specific unit/player's own
 * in-game event. Everything NOT in this list (and not in any group above)
 * falls into the transportAndAudio sub-bucket, computed live below. */
const RESIDUAL_GAMEPLAY_CALLBACKS = [
  "OnCDOTAUserMsg_ChatWheel",
  "OnCDOTAUserMsg_DestroyLinearProjectile",
  "OnCDOTAUserMsg_DodgeTrackingProjectiles",
  "OnCDOTAUserMsg_FoundNeutralItem",
  "OnCDOTAUserMsg_GamerulesStateChanged",
  "OnCDOTAUserMsg_GuildChallenge_Progress",
  "OnCDOTAUserMsg_HeroRelicProgress",
  "OnCDOTAUserMsg_HighFiveCompleted",
  "OnCDOTAUserMsg_KillEffect",
  "OnCDOTAUserMsg_MinimapEvent",
  "OnCDOTAUserMsg_OutpostCaptured",
  "OnCDOTAUserMsg_OverheadEvent",
  "OnCDOTAUserMsg_ProjectionEvent",
  "OnCDOTAUserMsg_SelectPenaltyGold",
  "OnCDOTAUserMsg_SendRoshanPopup",
  "OnCDOTAUserMsg_SharedCooldown",
  "OnCDOTAUserMsg_TE_DotaBloodImpact",
  "OnCDOTAUserMsg_TE_UnitAnimation",
  "OnCDOTAUserMsg_TE_UnitAnimationEnd",
];

const GAMEPLAY_EVENT_CANDIDATE_ROUTE: CandidateRoute = {
  id: "misc-gameplay-event-log-view",
  statement:
    "A catch-all per-event gameplay log (kill effects, minimap pings, cooldown shares, item finds, blood-impact/animation ticks) — each event type would need its own scoping before becoming a real, individually-routed view.",
  tier: 3,
  status: "candidate",
};

const PROJECTILE_CANDIDATE_ROUTE: CandidateRoute = {
  id: "projectile-flight-view",
  statement:
    "A per-cast projectile flight view (source, target, speed, dodgeability) tying a UserMsg-level cast to the ability/damage streams already banked — reachable once the message census gains real per-instance keying to compute the source-to-damage tie this run found unbuildable.",
  tier: 3,
  status: "candidate",
};

const UNIT_EVENT_CANDIDATE_ROUTE: CandidateRoute = {
  id: "gesture-speech-view",
  statement:
    "A per-unit animation/gesture/speech-event view (voice lines, attack/cast animations) — currently unreachable by this product on any other stream; buildable once per-instance keying exists to tie a gesture to the ability/attack event that triggered it.",
  tier: 3,
  status: "candidate",
};

/** Every observed message callback not already handled and not assigned to
 * one of the four other remaining groups above — computed LIVE from the
 * inventory (never hardcoded), so a census widening cannot silently orphan
 * a new callback into no group at all. */
function residualTransportCallbacks(): string[] {
  const handled = new Set<string>([
    ...ALREADY_HANDLED_CALLBACKS,
    ...PROJECTILE_CALLBACKS,
    ...UNIT_EVENT_CALLBACKS,
    ...SERVER_AND_DEMO_CALLBACKS,
    ...PLAYER_ACTION_CALLBACKS,
    ...RESIDUAL_GAMEPLAY_CALLBACKS,
  ]);
  return Object.keys(inventory.messages)
    .filter((name) => inventory.messages[name]?.observed != null)
    .filter((name) => !handled.has(name));
}

function callbacksForGroup(group: RemainingGroup): string[] {
  switch (group) {
    case "projectiles":
      return PROJECTILE_CALLBACKS;
    case "unitEvents":
      return UNIT_EVENT_CALLBACKS;
    case "serverAndDemo":
      return SERVER_AND_DEMO_CALLBACKS;
    case "playerActions":
      return PLAYER_ACTION_CALLBACKS;
    case "residual":
      return [...RESIDUAL_GAMEPLAY_CALLBACKS, ...residualTransportCallbacks()];
  }
}

interface RemainingPathRow {
  path: string;
  setOn: number;
  sample: string;
  owningCallbacks: string[];
}

/** Sums `setOn` across every callback in `cbs` that carries `path` — the
 * SAME accumulation `replayDescribe.ts`'s own `messagePaths` map performs,
 * so the sample count this probe reports and the count the generator later
 * mints agree exactly. */
function pathsForCallbacks(cbs: string[]): RemainingPathRow[] {
  const map = new Map<string, RemainingPathRow>();
  for (const cb of cbs) {
    const fields = inventory.messages[cb]?.fields ?? {};
    for (const [path, row] of Object.entries(fields)) {
      const existing = map.get(path);
      if (existing === undefined) {
        map.set(path, {
          path,
          setOn: row.setOn,
          sample: row.sample,
          owningCallbacks: [cb],
        });
      } else {
        existing.setOn += row.setOn;
        existing.owningCallbacks.push(cb);
      }
    }
  }
  return [...map.values()].sort((a, b) => a.path.localeCompare(b.path));
}

interface RemainingClassification {
  subject: SubjectTag;
  routes: CandidateRoute[];
  subjectNote: string;
}

function classifyRemaining(
  group: RemainingGroup,
  row: RemainingPathRow,
): RemainingClassification {
  switch (group) {
    case "projectiles":
      return {
        subject: "pair",
        routes: [PROJECTILE_CANDIDATE_ROUTE],
        subjectNote:
          "A projectile's own source-to-target relationship — pair, per the attacker/inflictor/target-name precedent (docs/REPLAY-FIELD-BARS.md § The record shapes). No rung-1 tie to the banked ability-cast/damage streams is buildable this run (Structural finding 2, § The message-layer bar) — the census carries no per-instance keying to compute a cast<->damage agreement; recorded 0/0.",
      };
    case "unitEvents":
      return {
        subject: "enemy",
        routes: [UNIT_EVENT_CANDIDATE_ROUTE],
        subjectNote:
          "Describes ONE specific OTHER unit's (entity_index) own animation/gesture/speech event — enemy per the individual-identity default (D-13). No rung-1 tie to the banked entity/combat-log streams is buildable this run for the identical Structural-finding-2 reason as every other message family.",
      };
    case "serverAndDemo": {
      const isPlayerIdentity = row.path.startsWith(
        SERVER_INFO_PLAYER_IDENTITY_PREFIX,
      );
      return {
        subject: isPlayerIdentity ? "enemy" : "neutral",
        routes: [],
        subjectNote: isPlayerIdentity
          ? "Identifies one specific player's own identity/hero/team slot, embedded in the demo's own server-info header — no performance signal, so routes stays empty even though the subject is a specific player."
          : "Transport/container fact describing the demo file or server/session state itself, not a game outcome — a shape-only record with no coaching route is the expected and correct outcome for this group (docs/REPLAY-FIELD-BARS.md § The message-layer bar, messages.serverAndDemo row).",
      };
    }
    case "playerActions": {
      const owner =
        PLAYER_ACTION_PATH_OVERRIDE[row.path] ?? row.owningCallbacks[0]!;
      const meta = PLAYER_ACTION_CALLBACK_META[owner]!;
      return {
        subject: meta.subject,
        routes: [
          {
            id: meta.routeId,
            statement: meta.routeStatement,
            tier: 3,
            status: "candidate",
          },
        ],
        subjectNote: meta.subjectNote,
      };
    }
    case "residual": {
      const isGameplay = RESIDUAL_GAMEPLAY_CALLBACKS.some((cb) =>
        row.owningCallbacks.includes(cb),
      );
      return isGameplay
        ? {
            subject: "enemy",
            routes: [GAMEPLAY_EVENT_CANDIDATE_ROUTE],
            subjectNote:
              "Describes a specific in-game gameplay event tied to one unit/player — enemy per the individual-identity default (D-13); no rung-1 referee attempted this run, same discipline as matchMetadata's own per-player nested detail.",
          }
        : {
            subject: "neutral",
            routes: [],
            subjectNote:
              "Transport/technical/audio fact (demo internals, sound events, net/console state) with no side of the match and no coaching route — the same expected outcome as messages.serverAndDemo.",
          };
    }
  }
}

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
    "all-remaining": { type: "boolean", default: false },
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
  messages: Record<
    string,
    { fields?: Record<string, MessageFieldRow>; observed?: unknown }
  >;
}
const inventory = JSON.parse(
  readFileSync(messagesPath, "utf8"),
) as MessageInventory;

const replayPopulation = inventory.observed.replays.length;

// ---------------------------------------------------------- 01.7-14 dispatch
//
// `--all-remaining` or `--callback <group-name>` route here, BEFORE the
// single-callback OnCDOTAMatchMetadataFile lookup below (which would
// otherwise fail on a group name — inventory.messages["projectiles"] does
// not exist).

function isRemainingGroupName(name: string): name is RemainingGroup {
  return (REMAINING_GROUPS as readonly string[]).includes(name);
}

const allRemainingFlag = values["all-remaining"] === true;

if (allRemainingFlag || isRemainingGroupName(targetCallback)) {
  const groupsToRun: RemainingGroup[] = allRemainingFlag
    ? [...REMAINING_GROUPS]
    : [targetCallback as RemainingGroup];

  if (allRemainingFlag) {
    // Self-guard (D-06 spirit): every observed callback must land in
    // EXACTLY one bucket — already-handled, or one of the five remaining
    // groups. A census widening that adds a new callback nobody has
    // classified yet fails loudly here instead of silently vanishing.
    const accounted = new Set<string>([...ALREADY_HANDLED_CALLBACKS]);
    for (const group of REMAINING_GROUPS) {
      for (const cb of callbacksForGroup(group)) accounted.add(cb);
    }
    const allObserved = Object.keys(inventory.messages).filter(
      (name) => inventory.messages[name]?.observed != null,
    );
    const unaccounted = allObserved.filter((name) => !accounted.has(name));
    if (unaccounted.length > 0) {
      console.error(
        `--all-remaining does not account for: ${unaccounted.join(", ")}`,
      );
      process.exit(1);
    }
  }

  const enumeratedForControl: EnumeratedFamilySample[] = [];
  let totalWritten = 0;
  let totalSkipped = 0;

  let descArtifact:
    | {
        fields: Record<
          string,
          Record<string, unknown> & { provenance?: string }
        >;
        [key: string]: unknown;
      }
    | undefined;
  const descPath = join(
    repoRoot,
    "docs/generated/replay-field-descriptions.json",
  );
  if (shouldWrite) {
    if (!existsSync(descPath)) {
      console.error(
        `${descPath} is missing — run \`pnpm replay:describe\` first.`,
      );
      process.exit(1);
    }
    descArtifact = JSON.parse(readFileSync(descPath, "utf8"));
  }

  for (const group of groupsToRun) {
    const cbs = callbacksForGroup(group);
    const rows = pathsForCallbacks(cbs);

    if (!asJson) {
      console.log(
        `\n# messages.${group} — ${rows.length} distinct path(s) across ${cbs.length} callback(s) (0 vendor calls, 0 DB calls)\n`,
      );
      console.log("| path | subject | setOn | shape |");
      console.log("| --- | --- | --- | ---: |");
    }

    for (const row of rows) {
      const shape = classifyFamilyShape(
        {
          sampleCount: row.setOn,
          replayCount: replayPopulation,
          valueCounts: [{ value: row.sample, count: row.setOn }],
        },
        DEFAULT_SHAPE_BAR,
      );
      const { subject, routes, subjectNote } = classifyRemaining(group, row);
      if (!asJson) {
        console.log(
          `| \`${row.path}\` | ${subject} | ${row.setOn} | ${shapeFigure(shape)} |`,
        );
      }
      if (shape.kind === "enumerated") {
        enumeratedForControl.push({
          family: `${group}:${row.path}`,
          sampleCount: row.setOn,
          valueCounts: shape.values,
        });
      }

      if (shouldWrite && descArtifact !== undefined) {
        const key = `msg:${row.path}`;
        if (descArtifact.fields[key]?.provenance !== undefined) {
          totalSkipped += 1;
          continue;
        }
        descArtifact.fields[key] = {
          ...(descArtifact.fields[key] ?? {}),
          provenance: "undecidable",
          description:
            `MEASURED ATTEMPT, UNDECIDABLE: ${row.setOn} sample(s) across ` +
            `${replayPopulation} replay(s) — below the pre-registered minimum ` +
            'of 100 samples / 5 replays (docs/REPLAY-FIELD-BARS.md § "The ' +
            'message-layer bar"). No independent rung-1 tie is buildable ' +
            "either: the message-layer census carries no per-player/per-match " +
            "keying (Structural finding 2, same section) — one representative " +
            "sample per leaf path, never matched to a specific player or match.",
          evidence: {
            refereeAttempted: `pnpm probe:message-samples, rung 1 (messages.${group} group, docs/generated/replay-inventory-messages.json)`,
            rung: 1,
            number: `${row.setOn} sample(s) / ${replayPopulation} replay(s) vs the pre-registered 100-sample/5-replay minimum`,
            recordedIn: 'docs/REPLAY-FIELD-BARS.md § "The message-layer bar"',
          },
          family: key,
          routes,
          tier: routes.length > 0 ? 3 : null,
          subject,
          subjectNote,
        };
        totalWritten += 1;
      }
    }

    if (!asJson) {
      if (group === "projectiles") {
        console.log("\n## Projectile tie (cast<->projectile<->damage)\n");
        console.log(
          "Referee: the banked ability-cast and damage streams for the SAME " +
            "match, tying a projectile's own source/target to the cast that " +
            "spawned it and the damage event it resolves into. Agreement: " +
            "**0/0 — UNBUILDABLE this run**, per Structural finding 2 (§ The " +
            "message-layer bar): the message-layer census carries no " +
            "per-instance keying, so no per-cast sample survives the merge " +
            "to tie against.",
        );
      }
      if (group === "unitEvents") {
        console.log("\n## UnitEvent tie (entity/combat-log)\n");
        console.log(
          "Referee: the banked entity and combat-log streams for the same " +
            "instant. Agreement: **0/0 — UNBUILDABLE this run**, per the " +
            "identical Structural finding 2.",
        );
      }
    }
  }

  const control = shuffledEnumerationControl(enumeratedForControl);
  if (!asJson) {
    console.log(
      `\nCONTROL — shuffled-enumeration: ${control.shuffledEnumeratedCount}/${control.tested} ` +
        `(${(control.rate * 100).toFixed(1)}%) of paths classified \`enumerated\` also look ` +
        "enumerated under a shuffled draw from every OTHER sampled path's own observations " +
        `— kill threshold 50.0% — ${control.pass ? "PASS" : "FAILED"}.`,
    );
  } else {
    console.log(
      JSON.stringify(
        {
          groups: groupsToRun,
          shuffledEnumerationControl: control,
          written: shouldWrite ? totalWritten : undefined,
          skipped: shouldWrite ? totalSkipped : undefined,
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

  if (shouldWrite && descArtifact !== undefined) {
    writeFileSync(descPath, `${JSON.stringify(descArtifact, null, 2)}\n`);
    console.log(
      `\nwrote ${totalWritten} record(s) across ${groupsToRun.length} group(s), ` +
        `skipped ${totalSkipped} (already provenanced).`,
    );
  }

  process.exit(0);
}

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
