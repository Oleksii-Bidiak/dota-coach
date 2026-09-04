import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { eq, inArray, sql } from "drizzle-orm";

import { mapStratzMatch } from "@dotacoach/dota-client";
import type { Match, PlayerPerformance } from "@dotacoach/core";

import { derivedStreamColumn } from "../db/derivedPayload";
import { createDb } from "../db";
import { corpusLabels, matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";
import {
  readStreamManifest,
  streamState,
  type DerivedStreamKey,
} from "../corpus/streamManifest";

/**
 * ```
 * pnpm record:ledger -- --account <steam32> [--out <path>]
 * ```
 *
 * Phase 7, D-01 (07-01) — measures the per-field fill rate of every
 * candidate «Табло» record field on ONE account's own banked matches, and
 * writes the source ledger every later plan in this phase cuts against.
 * Answers D-02's first question (BUILD or not) with a measurement, never a
 * guess; D-02's second question (SHOW on THIS match) is the renderer's job,
 * not this script's.
 *
 * **0 vendor calls, structurally**: this file opens no vendor client, no
 * downloader and no call budget, so it cannot spend one — it reads
 * `matches` (the vendor cache), `match_replay_derived`'s per-stream
 * columns, and `corpus_labels`, all already banked.
 *
 * **Never pulls the composed `match_replay_derived` payload into Node.**
 * `matchMetadataPlayers` presence is measured through a targeted `jsonb`
 * SQL aggregate, scoped to the account's own match ids — the same
 * discipline `replayStreams.ts`'s DAMAGE section uses, for the same reason
 * (`derivedPayload()`'s `||`-concatenation of all 24 stream columns OOM-
 * killed Postgres on a fully-banked row, STATE.md 2026-08-29). The eight
 * other-stream fields are read through `derivedStreamColumn`'s narrow,
 * one-column-at-a-time select — the same discipline `replayStreams.ts`
 * uses for HEAL/ABILITY/PLAYERSTATS.
 *
 * **Three families, three provenances** — see `FIELD_SPECS` below:
 * 1. **vendor-cache** — `PlayerPerformance` fields from the `matches` jsonb
 *    cache, mapped through the shipped `mapStratzMatch`. These are the
 *    parity FLOOR (D-05): `floor: true` unconditionally.
 * 2. **matchMetadataPlayers** — the Dota client's own post-match scoreboard,
 *    measured via one SQL aggregate over all candidate fields at once.
 * 3. **stream keys** (`itemPurchases`, `heroDeaths`, `buybacks`,
 *    `abilityCasts`, `itemStates`, `goldLostSteps`, `resourceSamples`,
 *    `playerStats`) — D-04's named sources outside `matchMetadataPlayers`.
 *    Some of these are pinned by a live `*HasNoConsumer` test forbidding a
 *    route/service/analyzer from reading them. **The `pin` column is
 *    COMPUTED from those live test files (`scanLivePins`), never a
 *    hand-written list** — founder ruling, 07-01 Task 3 (2026-09-04): the
 *    first version of this script hardcoded two literals
 *    (`goldLostSteps`, `resourceSamples`) while the live gate already
 *    covered four more of these eight fields (`buybacks`, `abilityCasts`,
 *    `itemStates`, `playerStats`, all pinned by
 *    `resourceSampleHasNoConsumer.test.ts`'s own `STREAMS` array), silently
 *    under-reporting them. This script is the measurement PROBE every pin
 *    exempts by name — it lives in `apps/api/src/scripts/`, which no pin's
 *    test scans (`apps/api/src/routes`, `apps/api/src/services`,
 *    `packages/core/src/analysis` are the forbidden zones).
 *
 * **`BUILD_THRESHOLD` governs families 1 and 2 only, never family 3** —
 * see `isThresholdGoverned` and `BUILD_THRESHOLD`'s own doc comment
 * (founder ruling, 07-01 Task 3, 2026-09-04). A stream field's fill rate
 * measures OUR attribution quality, not the field's own worth.
 *
 * **Every rate stays a pair.** `matchesWithField`/`matchesRead` and
 * `playerRowsWithField`/`playerRowsRead` are counts, never a percentage and
 * never a ratio — `packages/core/src/analysis/coveragePair.ts`'s own "there
 * is no division here" contract, restated for a match-scoped denominator
 * (D-14). A consumer that wants a rate divides for itself.
 *
 * The stream-key family's `playerRowsWithField` is an APPROXIMATION where a
 * stream carries no per-hero attribution field at all (`buybacks` — the
 * dump records no attacker/target name for this type, `replayDerived.ts`'s
 * own comment on `DerivedBuyback`): a present match counts as all ten
 * player rows, because the record cannot say which specific seat the field
 * belongs to. Every other stream-key field attributes by its own named hero
 * id (`buyerHeroId`, `victimHeroId`, `attackerHeroId`, `heroId`), counting
 * DISTINCT attributed heroes per match, capped at ten.
 */

// ---------------------------------------------------------------------------
// The ledger row shape
// ---------------------------------------------------------------------------

/** Where a candidate field's value comes from. */
export type FieldSource =
  "vendor-cache" | "matchMetadataPlayers" | DerivedStreamKey;

/** The metadata half of a ledger row — everything except the measured counts. */
export interface FieldSpec {
  field: string;
  source: FieldSource;
  /** D-05: true when the Dota client's own post-match screen shows this value. */
  floor: boolean;
  /** Path of the live `*HasNoConsumer` test forbidding a route/service/analyzer
   * read of this source, or `null`. */
  pin: string | null;
  /** Which of D-04's named claims this field serves, or `null`. */
  d04Claim: string | null;
}

/**
 * The measured half — two pairs, at match granularity and at ten-player-row
 * granularity. Never a percentage, never a ratio (see module doc comment).
 */
export interface PresenceCounts {
  matchesWithField: number;
  matchesRead: number;
  playerRowsWithField: number;
  playerRowsRead: number;
}

/** One row of the generated ledger — a `FieldSpec` plus its `PresenceCounts`. */
export interface LedgerRow extends FieldSpec, PresenceCounts {}

/** Merges a field's metadata with its measured counts. The pure row-shaping step. */
export function buildLedgerRow(
  spec: FieldSpec,
  counts: PresenceCounts,
): LedgerRow {
  return {
    field: spec.field,
    source: spec.source,
    matchesWithField: counts.matchesWithField,
    matchesRead: counts.matchesRead,
    playerRowsWithField: counts.playerRowsWithField,
    playerRowsRead: counts.playerRowsRead,
    floor: spec.floor,
    pin: spec.pin,
    d04Claim: spec.d04Claim,
  };
}

/**
 * A minimal per-match view for presence counting: whether EACH of this
 * match's player rows carries the field being measured — nothing else. Used
 * both by the real vendor-cache measurement below and by
 * `matchRecordLedger.test.ts`'s synthetic fixtures, so the counting logic
 * itself needs no database to exercise.
 */
export interface PresenceMatch {
  players: readonly boolean[];
}

/**
 * Counts presence across a population of matches, at both granularities.
 * Pure, deterministic, and the ONE place either count is computed — real
 * data and the test's synthetic fixtures both funnel through this.
 */
export function countPresence(
  populationMatches: readonly PresenceMatch[],
): PresenceCounts {
  let matchesWithField = 0;
  let matchesRead = 0;
  let playerRowsWithField = 0;
  let playerRowsRead = 0;
  for (const match of populationMatches) {
    matchesRead += 1;
    playerRowsRead += match.players.length;
    let anyPresent = false;
    for (const present of match.players) {
      if (present) {
        playerRowsWithField += 1;
        anyPresent = true;
      }
    }
    if (anyPresent) matchesWithField += 1;
  }
  return { matchesWithField, matchesRead, playerRowsWithField, playerRowsRead };
}

// ---------------------------------------------------------------------------
// The field roster — enumerated by name, per the plan's three families.
// ---------------------------------------------------------------------------

interface RawFieldSpec {
  field: string;
  source: FieldSource;
  floor?: true;
  pin?: string;
  d04Claim?: string;
}

/**
 * Family 1 — the parity FLOOR, sourced from the vendor cache
 * (`PlayerPerformance`, `packages/core/src/domain/match.ts`).
 */
const VENDOR_CACHE_FIELDS = [
  "kills",
  "deaths",
  "assists",
  "goldPerMinute",
  "experiencePerMinute",
  "lastHits",
  "denies",
  "networth",
  "heroDamage",
  "towerDamage",
  "lane",
  "role",
  "lastHitsByMinute",
] as const;
export type VendorCacheField = (typeof VENDOR_CACHE_FIELDS)[number];

/**
 * Family 2 — sourced from `matchMetadataPlayers`
 * (`DerivedMatchMetadataPlayer`, `packages/core/src/domain/replayDerived.ts`).
 */
const MATCH_METADATA_FIELDS = [
  "farmScore",
  "fightScore",
  "pushScore",
  "supportScore",
  "campsStacked",
  "wardsDewarded",
  "couriersKilled",
  "rapiersPurchased",
  "aegisSnatched",
  "rampages",
  "tripleKills",
  "observerWardsPlaced",
  "sentryWardsPlaced",
  "supportGoldSpent",
  "netWorthRank",
  "stunDuration",
  "abilityUpgrades",
  "graphHeroDamage",
  "graphNetWorth",
  "levelUpTimes",
  "inventorySnapshot",
  "items",
  "kills",
] as const;
export type MatchMetadataField = (typeof MATCH_METADATA_FIELDS)[number];
const MATCH_METADATA_FIELD_SET: ReadonlySet<string> = new Set(
  MATCH_METADATA_FIELDS,
);

/** Family 3 — sourced from other banked streams D-04's table names. */
const STREAM_FIELDS = [
  "itemPurchases",
  "heroDeaths",
  "buybacks",
  "abilityCasts",
  "itemStates",
  "goldLostSteps",
  "resourceSamples",
  "playerStats",
] as const satisfies readonly DerivedStreamKey[];
export type StreamField = (typeof STREAM_FIELDS)[number];

/**
 * The named hero-id key each stream family-3 attributes an event to, or
 * `null` when no such key exists on the wire (`buybacks` — see module doc
 * comment). Read off `packages/core/src/domain/replayDerived.ts` field by
 * field, never guessed.
 */
const ATTRIBUTION_KEY: Record<StreamField, string | null> = {
  itemPurchases: "buyerHeroId",
  heroDeaths: "victimHeroId",
  buybacks: null,
  abilityCasts: "attackerHeroId",
  itemStates: "heroId",
  goldLostSteps: "heroId",
  resourceSamples: "heroId",
  playerStats: "attackerHeroId",
};

/** Dota is 5v5 — fixed, never derived from a roster count that can be absent. */
const PLAYERS_PER_MATCH = 10;

const RAW_SPECS: readonly RawFieldSpec[] = [
  // --- Family 1 — vendor-cache, the parity floor (D-05: floor unconditionally) ---
  { field: "kills", source: "vendor-cache", floor: true },
  { field: "deaths", source: "vendor-cache", floor: true },
  { field: "assists", source: "vendor-cache", floor: true },
  { field: "goldPerMinute", source: "vendor-cache", floor: true },
  { field: "experiencePerMinute", source: "vendor-cache", floor: true },
  { field: "lastHits", source: "vendor-cache", floor: true },
  { field: "denies", source: "vendor-cache", floor: true },
  { field: "networth", source: "vendor-cache", floor: true },
  { field: "heroDamage", source: "vendor-cache", floor: true },
  { field: "towerDamage", source: "vendor-cache", floor: true },
  { field: "lane", source: "vendor-cache", floor: true },
  { field: "role", source: "vendor-cache", floor: true },
  { field: "lastHitsByMinute", source: "vendor-cache", floor: true },

  // --- Family 2 — matchMetadataPlayers ---
  // D-18/D-05 (07-03 Task 2, founder ruling 2026-09-04): Valve's four scores
  // ARE floor — the Dota client's own post-match screen shows them, so D-05's
  // parity floor means hiding them would breach parity, independent of their
  // measured fill rate. Corrected from the original 07-01 ledger, which left
  // these `floor: false` (their measured pair — 22/23, 95.65% — clears
  // `BUILD_THRESHOLD` anyway, so this correction changes WHY they are built,
  // never THAT they are built).
  {
    field: "farmScore",
    source: "matchMetadataPlayers",
    floor: true,
    d04Claim: "could-not-farm",
  },
  { field: "fightScore", source: "matchMetadataPlayers", floor: true },
  { field: "pushScore", source: "matchMetadataPlayers", floor: true },
  { field: "supportScore", source: "matchMetadataPlayers", floor: true },
  {
    field: "campsStacked",
    source: "matchMetadataPlayers",
    d04Claim: "could-not-farm",
  },
  { field: "wardsDewarded", source: "matchMetadataPlayers" },
  { field: "couriersKilled", source: "matchMetadataPlayers" },
  { field: "rapiersPurchased", source: "matchMetadataPlayers" },
  { field: "aegisSnatched", source: "matchMetadataPlayers" },
  { field: "rampages", source: "matchMetadataPlayers" },
  { field: "tripleKills", source: "matchMetadataPlayers" },
  { field: "observerWardsPlaced", source: "matchMetadataPlayers" },
  { field: "sentryWardsPlaced", source: "matchMetadataPlayers" },
  { field: "supportGoldSpent", source: "matchMetadataPlayers" },
  {
    field: "netWorthRank",
    source: "matchMetadataPlayers",
    floor: true,
    d04Claim: "nor-game-overall",
  },
  { field: "stunDuration", source: "matchMetadataPlayers" },
  {
    field: "abilityUpgrades",
    source: "matchMetadataPlayers",
    d04Claim: "radiance-or-build",
  },
  {
    field: "graphHeroDamage",
    source: "matchMetadataPlayers",
    d04Claim: "did-not-dominate-lane",
  },
  {
    field: "graphNetWorth",
    source: "matchMetadataPlayers",
    floor: true,
    d04Claim: "nor-game-overall",
  },
  {
    field: "levelUpTimes",
    source: "matchMetadataPlayers",
    floor: true,
    d04Claim: "radiance-or-build",
  },
  {
    field: "inventorySnapshot",
    source: "matchMetadataPlayers",
    d04Claim: "radiance-or-build",
  },
  { field: "items", source: "matchMetadataPlayers" },
  { field: "kills", source: "matchMetadataPlayers" },

  // --- Family 3 — other banked streams (D-04's table) ---
  {
    field: "itemPurchases",
    source: "itemPurchases",
    d04Claim: "radiance-or-build",
  },
  { field: "heroDeaths", source: "heroDeaths", d04Claim: "died-a-lot" },
  { field: "buybacks", source: "buybacks", d04Claim: "died-a-lot" },
  { field: "abilityCasts", source: "abilityCasts", d04Claim: "could-not-farm" },
  { field: "itemStates", source: "itemStates", d04Claim: "radiance-or-build" },
  {
    field: "goldLostSteps",
    source: "goldLostSteps",
    d04Claim: "died-a-lot",
  },
  {
    field: "resourceSamples",
    source: "resourceSamples",
    d04Claim: "could-not-farm",
  },
  { field: "playerStats", source: "playerStats" },
];

/**
 * `pin` is deliberately absent from `RawFieldSpec` above — see
 * `scanLivePins`/`specsWithLivePins` below. Founder ruling, 07-01 Task 3
 * (2026-09-04): a hand-written pin list is exactly the "hand-written table
 * of results" `.claude/rules/documentation.md` forbids for a generated
 * journal. The first version of this file hardcoded two literals
 * (`goldLostSteps`, `resourceSamples`) while the live gate
 * (`resourceSampleHasNoConsumer.test.ts`'s own `STREAMS` array) already
 * covered fourteen streams, six of which are this ledger's own Family-3
 * fields — the hardcoded list silently under-reported four of them
 * (`buybacks`, `abilityCasts`, `itemStates`, `playerStats`).
 */
export const FIELD_SPECS: readonly FieldSpec[] = RAW_SPECS.map((raw) => ({
  field: raw.field,
  source: raw.source,
  floor: raw.floor === true,
  pin: raw.pin ?? null,
  d04Claim: raw.d04Claim ?? null,
}));

// ---------------------------------------------------------------------------
// The pin column — computed from the live `*HasNoConsumer.test.ts` gates,
// never a hand-written list (founder ruling, 07-01 Task 3, 2026-09-04).
// ---------------------------------------------------------------------------

/**
 * Scans every `*HasNoConsumer.test.ts` file in `corpusDir` and extracts the
 * payload key(s) it forbids a route/service/analyzer from reading — the
 * multi-stream shape (`payloadKey: "..."` entries inside a `STREAMS` array,
 * `resourceSampleHasNoConsumer.test.ts`'s own shape) and the single-stream
 * shape (`const PAYLOAD_KEY = "...";`, every other pin file's shape). Returns
 * a map of payload key -> the pinning file's repo-relative path.
 *
 * A stream this repo pins twice would collide here; none does today, and if
 * one ever does, the FIRST file found (alphabetical, via `readdirSync`'s own
 * sort) wins deterministically rather than the scan throwing.
 */
export function scanLivePins(corpusDir: string): ReadonlyMap<string, string> {
  const pins = new Map<string, string>();
  const files = readdirSync(corpusDir)
    .filter((file) => file.endsWith("HasNoConsumer.test.ts"))
    .sort();
  for (const file of files) {
    const source = readFileSync(join(corpusDir, file), "utf8");
    const keys = new Set<string>();
    for (const match of source.matchAll(/payloadKey:\s*"([^"]+)"/g)) {
      keys.add(match[1]!);
    }
    const single = source.match(/PAYLOAD_KEY\s*=\s*"([^"]+)"/);
    if (single !== null) keys.add(single[1]!);
    for (const key of keys) {
      if (!pins.has(key)) pins.set(key, `apps/api/src/corpus/${file}`);
    }
  }
  return pins;
}

/**
 * Merges live-scanned pins onto `FIELD_SPECS`. Only `vendor-cache` and
 * `matchMetadataPlayers` rows are left untouched — no `*HasNoConsumer` pin
 * has ever named a vendor-cache or `matchMetadataPlayers` field, since a pin
 * forbids reading a STREAM (a `DerivedStreamKey`), and those two families
 * are not streams. Kept as a separate function (rather than folded into
 * `FIELD_SPECS` itself) so the pure spec list stays importable and testable
 * without touching the filesystem.
 */
export function specsWithLivePins(
  specs: readonly FieldSpec[],
  livePins: ReadonlyMap<string, string>,
): readonly FieldSpec[] {
  return specs.map((spec) =>
    spec.source === "vendor-cache" || spec.source === "matchMetadataPlayers"
      ? spec
      : { ...spec, pin: livePins.get(spec.field) ?? null },
  );
}

// ---------------------------------------------------------------------------
// D-02's BUILD threshold — a calibrated threshold, category 3 of
// `.claude/rules/analysis-quality.md` § "Relative beats absolute".
// ---------------------------------------------------------------------------

/**
 * D-02 (07-01): a fill-rate threshold deciding whether to **BUILD** a column
 * at all on the parity record. Presence on **this** match decides whether to
 * **SHOW** a value once the column exists — that second decision lives in
 * the renderer (07-03), never here.
 *
 * **Candidate threshold:** BUILD a column when
 * `matchesWithField >= BUILD_THRESHOLD * matchesRead`, measured on the
 * founder's own banked matches (`docs/generated/match-record-ledger.json`).
 *
 * **Rejected value: 0.90** — this repo's habitual bar (`01.5-07` ran three
 * ties against it). Rejected here because a >=90% bar on a stream banked
 * forward-only would kill columns whose absence is the ROW's age (a field
 * banked only after some parser version) rather than Valve's silence.
 *
 * **Kill rule:** a field below the threshold is not built as a column. It is
 * not a hole and gets no dash — it simply has no column, because a column
 * that can never fill is the permanently-dead column D-02 exists to prevent.
 *
 * **D-05 override:** `floor: true` (see `FieldSpec`) beats this threshold
 * unconditionally. A floor field is built at any fill rate and renders `—`
 * when absent on THIS match. The threshold may only cut what sits ABOVE
 * parity, never the parity floor itself.
 *
 * **Scope ruling (07-01 Task 3, founder, 2026-09-04): `BUILD_THRESHOLD`
 * governs `vendor-cache` and `matchMetadataPlayers` fields ONLY. It must
 * NEVER cut a Family-3 `STREAM_FIELDS` row** — «вимір ішов за частотою
 * появи, але не відповідає на питання, яку інформацію несе це поле» ("the
 * measurement went by frequency of appearance, but doesn't answer what
 * information this field carries"). The founder's own example: `AttackerHeroID`
 * read 64.5% unattributed on a probe of 10 real matches, and that number is a
 * RESOLVER gap (a pure string-equality lookup of `attacker_name` against
 * rostered hero class names misses every ability/item/modifier source name),
 * not a measure of whether Valve recorded the underlying event — 17 of 18
 * checkable "silent" players had real activity per `match_metadata_players`
 * itself. A stream field's fill rate is a report on OUR attribution quality,
 * never on the field's own worth, so this threshold does not apply to it.
 * See `isThresholdGoverned` below — every future plan reading this ledger
 * calls it rather than re-deriving "is this a stream field" ad hoc.
 *
 * **Measured fire rate — of all 44 candidate rows in the committed ledger,
 * by each row's OWN measured `matchesWithField / matchesRead` against the
 * bar, independent of the D-05 floor override above (that override is a
 * separate mechanism, already recorded per-row as `floor`; folding it into
 * this count would hide exactly the gap the rejected value creates):**
 *
 * Fire rate at 0.50: 44 of 44
 * Fire rate at the rejected 0.90: 42 of 44
 *
 * The two rows the 0.90 bar would have missed on their own fill rate —
 * `role` (1463/1667, 87.8%) and `lastHitsByMinute` (1187/1667, 71.2%) — are
 * both `floor: true` and so are built either way; a non-floor field at the
 * same fill rate would have been killed outright by 0.90 and saved only by
 * 0.50. This is the shape D-02's rejection of 0.90 predicted, on this
 * account's own 1,667-match cohort.
 *
 * Measured 2026-09-03 against account 1088267496 (the founder's own banked
 * matches, `docs/generated/match-record-ledger.json`). Reproduce both
 * counts with `pnpm record:ledger -- --account <steam32>`.
 *
 * **Kept unchanged by the 2026-09-04 scope ruling above, per the founder's
 * own instruction** ("keep BUILD_THRESHOLD and its recorded fire rates").
 * Both counts include the 8 Family-3 rows (all of which clear both bars on
 * this cohort, so neither count moves if they are excluded) — recorded here
 * so a later reader does not need to re-derive that the scope ruling does
 * not change what was already measured, only what a future renderer may DO
 * with a stream row's own number.
 */
export const BUILD_THRESHOLD = 0.5;

/**
 * Whether `BUILD_THRESHOLD` governs a field of this source (07-01 Task 3
 * founder ruling, 2026-09-04 — see `BUILD_THRESHOLD`'s own doc comment).
 * `false` for every Family-3 `StreamField` source: a stream's fill rate
 * measures attribution quality, not the field's worth, so the threshold
 * must never cut it. A future renderer (07-03 onward) calls this rather
 * than re-deriving "is this a stream field" from the source string.
 */
export function isThresholdGoverned(source: FieldSource): boolean {
  return source === "vendor-cache" || source === "matchMetadataPlayers";
}

const ZERO_COUNTS: PresenceCounts = {
  matchesWithField: 0,
  matchesRead: 0,
  playerRowsWithField: 0,
  playerRowsRead: 0,
};

// ---------------------------------------------------------------------------
// Family 1 — vendor-cache measurement
// ---------------------------------------------------------------------------

function presentOnVendorPlayer(
  player: PlayerPerformance,
  field: VendorCacheField,
): boolean {
  switch (field) {
    case "kills":
      return typeof player.kills === "number";
    case "deaths":
      return typeof player.deaths === "number";
    case "assists":
      return typeof player.assists === "number";
    case "goldPerMinute":
      return typeof player.goldPerMinute === "number";
    case "experiencePerMinute":
      return typeof player.experiencePerMinute === "number";
    case "lastHits":
      return typeof player.lastHits === "number";
    case "denies":
      return typeof player.denies === "number";
    case "networth":
      return player.networth !== undefined;
    case "heroDamage":
      return player.heroDamage !== undefined;
    case "towerDamage":
      return player.towerDamage !== undefined;
    case "lane":
      return player.lane !== undefined;
    case "role":
      return player.role !== undefined;
    case "lastHitsByMinute":
      return player.lastHitsByMinute !== undefined;
  }
}

function addCounts(a: PresenceCounts, b: PresenceCounts): PresenceCounts {
  return {
    matchesWithField: a.matchesWithField + b.matchesWithField,
    matchesRead: a.matchesRead + b.matchesRead,
    playerRowsWithField: a.playerRowsWithField + b.playerRowsWithField,
    playerRowsRead: a.playerRowsRead + b.playerRowsRead,
  };
}

/**
 * Deviation (Rule 1/3, 07-01 Task 2): the founder's own cohort is 1,667
 * matches, not the handful this script was first measured against. A single
 * `IN (...)` query pulling every match's full vendor-cache `raw` payload at
 * once OOM-killed Node at ~3.6 GB heap on the first real run — the same class
 * of failure this file's own module comment already names for
 * `match_replay_derived` (`report:candidates`, `probe:attribution`), just on
 * the OTHER cache table. `reportCandidates.ts`'s own per-match query is the
 * established discipline; this batches by `VENDOR_CACHE_BATCH_SIZE` instead
 * of one-at-a-time purely for round-trip count, and discards each batch's
 * rows (and the `Match` objects `mapStratzMatch` builds from them) before
 * the next batch is fetched, bounding peak memory to one batch's payloads
 * rather than the whole cohort's.
 */
const VENDOR_CACHE_BATCH_SIZE = 100;

async function measureVendorCache(
  db: ReturnType<typeof createDb>,
  matchIds: readonly number[],
): Promise<Map<VendorCacheField, PresenceCounts>> {
  const totals = new Map<VendorCacheField, PresenceCounts>();
  for (const field of VENDOR_CACHE_FIELDS)
    totals.set(field, { ...ZERO_COUNTS });

  for (
    let start = 0;
    start < matchIds.length;
    start += VENDOR_CACHE_BATCH_SIZE
  ) {
    const batchIds = matchIds.slice(start, start + VENDOR_CACHE_BATCH_SIZE);
    const rows = await db
      .select({ matchId: matches.matchId, raw: matches.raw })
      .from(matches)
      .where(inArray(matches.matchId, batchIds));

    const perField = new Map<VendorCacheField, PresenceMatch[]>();
    for (const field of VENDOR_CACHE_FIELDS) perField.set(field, []);

    for (const row of rows) {
      let match: Match;
      try {
        match = mapStratzMatch(row.raw);
      } catch {
        continue; // payload doesn't fit the shipped schema — excluded, not a crash
      }
      for (const field of VENDOR_CACHE_FIELDS) {
        const presence = match.players.map((player) =>
          presentOnVendorPlayer(player, field),
        );
        perField.get(field)!.push({ players: presence });
      }
    }

    for (const field of VENDOR_CACHE_FIELDS) {
      totals.set(
        field,
        addCounts(totals.get(field)!, countPresence(perField.get(field)!)),
      );
    }
    // `rows` and `perField` fall out of scope here — eligible for GC before
    // the next batch is fetched.
  }

  return totals;
}

// ---------------------------------------------------------------------------
// Family 2 — matchMetadataPlayers measurement (one SQL aggregate)
// ---------------------------------------------------------------------------

async function measureMatchMetadataPlayers(
  db: ReturnType<typeof createDb>,
  matchIds: readonly number[],
): Promise<Map<MatchMetadataField, PresenceCounts>> {
  const result = new Map<MatchMetadataField, PresenceCounts>();
  for (const field of MATCH_METADATA_FIELDS)
    result.set(field, { ...ZERO_COUNTS });
  if (matchIds.length === 0) return result;

  const idList = sql.join(
    matchIds.map((id) => sql`${id}`),
    sql`, `,
  );

  const populationRows = await db.execute<{
    matches_read: string;
    player_rows_read: string;
  }>(sql`
    select count(*)::text as matches_read,
           coalesce(sum(jsonb_array_length(match_metadata_players)), 0)::text as player_rows_read
    from match_replay_derived
    where match_id in (${idList}) and match_metadata_players is not null
  `);
  const matchesRead = Number(populationRows[0]?.matches_read ?? "0");
  const playerRowsRead = Number(populationRows[0]?.player_rows_read ?? "0");
  for (const field of MATCH_METADATA_FIELDS) {
    result.set(field, { ...ZERO_COUNTS, matchesRead, playerRowsRead });
  }
  if (matchesRead === 0) return result;

  const fieldList = sql.join(
    MATCH_METADATA_FIELDS.map((field) => sql`(${field})`),
    sql`, `,
  );
  const perFieldRows = await db.execute<{
    field: string;
    matches_with_field: string;
    player_rows_with_field: string;
  }>(sql`
    with player_rows as (
      select mrd.match_id, elem
      from match_replay_derived mrd, jsonb_array_elements(mrd.match_metadata_players) elem
      where mrd.match_id in (${idList}) and mrd.match_metadata_players is not null
    ),
    fields(name) as (values ${fieldList}),
    per_match_field as (
      select f.name as field, pr.match_id,
             bool_or(jsonb_exists(pr.elem, f.name)) as has_field,
             count(*) filter (where jsonb_exists(pr.elem, f.name)) as present_rows
      from fields f
      cross join player_rows pr
      group by f.name, pr.match_id
    )
    select field,
           count(*) filter (where has_field)::text as matches_with_field,
           coalesce(sum(present_rows), 0)::text as player_rows_with_field
    from per_match_field
    group by field
  `);
  for (const row of perFieldRows) {
    if (!MATCH_METADATA_FIELD_SET.has(row.field)) continue;
    const field = row.field as MatchMetadataField;
    result.set(field, {
      matchesWithField: Number(row.matches_with_field),
      matchesRead,
      playerRowsWithField: Number(row.player_rows_with_field),
      playerRowsRead,
    });
  }
  return result;
}

// ---------------------------------------------------------------------------
// Family 3 — other banked streams (narrow one-column-at-a-time select)
// ---------------------------------------------------------------------------

function distinctAttributedHeroes(
  events: readonly unknown[],
  attributionKey: string,
): number {
  const ids = new Set<number>();
  for (const event of events) {
    if (typeof event !== "object" || event === null) continue;
    const value = (event as Record<string, unknown>)[attributionKey];
    if (typeof value === "number" && value !== 0) ids.add(value);
  }
  return Math.min(ids.size, PLAYERS_PER_MATCH);
}

/**
 * Deviation (Rule 1/3, 07-01 Task 2): `itemStates` alone measured 43.71 MB
 * (compressed, `pg_column_size`) on a SINGLE fully-banked match row
 * (STATE.md, 2026-08-24) — an order of magnitude heavier per row than the
 * vendor cache. A batch size this small is deliberate: even a handful of
 * fully-parsed matches in one batch can carry tens of MB apiece across the
 * eight stream columns combined.
 */
const STREAM_FAMILY_BATCH_SIZE = 20;

async function measureStreamFamily(
  db: ReturnType<typeof createDb>,
  matchIds: readonly number[],
): Promise<Map<StreamField, PresenceCounts>> {
  const result = new Map<StreamField, PresenceCounts>();
  for (const field of STREAM_FIELDS) result.set(field, { ...ZERO_COUNTS });
  if (matchIds.length === 0) return result;

  for (
    let start = 0;
    start < matchIds.length;
    start += STREAM_FAMILY_BATCH_SIZE
  ) {
    const batchIds = matchIds.slice(start, start + STREAM_FAMILY_BATCH_SIZE);
    const rows = await db
      .select({
        matchId: matchReplayDerived.matchId,
        streamManifest: matchReplayDerived.streamManifest,
        itemPurchases: derivedStreamColumn("itemPurchases"),
        heroDeaths: derivedStreamColumn("heroDeaths"),
        buybacks: derivedStreamColumn("buybacks"),
        abilityCasts: derivedStreamColumn("abilityCasts"),
        itemStates: derivedStreamColumn("itemStates"),
        goldLostSteps: derivedStreamColumn("goldLostSteps"),
        resourceSamples: derivedStreamColumn("resourceSamples"),
        playerStats: derivedStreamColumn("playerStats"),
      })
      .from(matchReplayDerived)
      .where(inArray(matchReplayDerived.matchId, batchIds));

    for (const row of rows) {
      const manifest = readStreamManifest(row.streamManifest);
      // An explicit homogeneous record — never `row[field]` directly, which
      // resolves each key's own (structurally distinct-to-the-compiler)
      // literal type instead of the single `unknown` this loop needs.
      const columns: Record<StreamField, unknown> = {
        itemPurchases: row.itemPurchases,
        heroDeaths: row.heroDeaths,
        buybacks: row.buybacks,
        abilityCasts: row.abilityCasts,
        itemStates: row.itemStates,
        goldLostSteps: row.goldLostSteps,
        resourceSamples: row.resourceSamples,
        playerStats: row.playerStats,
      };
      for (const field of STREAM_FIELDS) {
        const column = columns[field];
        const events = Array.isArray(column) ? column : undefined;
        const payloadHasKey = events !== undefined;
        const rowCount = events?.length ?? 0;
        const state = streamState(manifest, field, payloadHasKey, rowCount);
        if (state === "unattempted") continue;

        const counts = result.get(field)!;
        counts.matchesRead += 1;
        counts.playerRowsRead += PLAYERS_PER_MATCH;
        if (state === "present") {
          counts.matchesWithField += 1;
          const attributionKey = ATTRIBUTION_KEY[field];
          counts.playerRowsWithField +=
            attributionKey === null || events === undefined
              ? PLAYERS_PER_MATCH // no per-hero attribution field on this stream (see module doc comment)
              : distinctAttributedHeroes(events, attributionKey);
        }
      }
    }
    // `rows` falls out of scope here — eligible for GC before the next batch.
  }

  return result;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

/** The population `report:candidates`' default viewer names — `phaseLinkageProbe.ts`'s own convention. */
const FOUNDER_STEAM32 = 1088267496;

function isConnectionRefused(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: unknown }).code;
  if (code === "ECONNREFUSED") return true;
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" && message.includes("ECONNREFUSED");
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/**
 * All I/O (env, Postgres, filesystem write) lives inside `main()`, invoked
 * only under the `isMainModule` guard below — never at module load. That is
 * what lets `matchRecordLedger.test.ts` import `countPresence`/
 * `buildLedgerRow`/`FIELD_SPECS` without opening a database connection.
 */
async function main(): Promise<number> {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      account: { type: "string" },
      out: { type: "string" },
    },
  });

  const account = Number(values.account ?? FOUNDER_STEAM32);
  if (!Number.isInteger(account) || account <= 0) {
    fail("--account must be a positive steam32 id");
  }

  const here = dirname(fileURLToPath(import.meta.url));
  const repoRoot = join(here, "../../../..");
  const outPath =
    values.out !== undefined
      ? resolve(process.cwd(), values.out)
      : join(repoRoot, "docs/generated/match-record-ledger.json");

  loadEnvFiles();
  const env = loadEnv();
  if (env.DATABASE_URL === undefined) {
    fail("DATABASE_URL is not set — the banked rows live there");
  }

  const db = createDb(env.DATABASE_URL!);
  try {
    const labelRows = await db
      .select({ matchId: corpusLabels.matchId })
      .from(corpusLabels)
      .where(eq(corpusLabels.cohort, `account:${account}`));
    const matchIds = labelRows.map((row) => row.matchId);
    console.log(
      `account:${account} — ${matchIds.length} banked match id(s) in corpus_labels`,
    );

    const [vendorCounts, metadataCounts, streamCounts] = await Promise.all([
      measureVendorCache(db, matchIds),
      measureMatchMetadataPlayers(db, matchIds),
      measureStreamFamily(db, matchIds),
    ]);

    function countsFor(spec: FieldSpec): PresenceCounts {
      switch (spec.source) {
        case "vendor-cache":
          return (
            vendorCounts.get(spec.field as VendorCacheField) ?? ZERO_COUNTS
          );
        case "matchMetadataPlayers":
          return (
            metadataCounts.get(spec.field as MatchMetadataField) ?? ZERO_COUNTS
          );
        default:
          return streamCounts.get(spec.source as StreamField) ?? ZERO_COUNTS;
      }
    }

    const livePins = scanLivePins(join(repoRoot, "apps/api/src/corpus"));
    const specs = specsWithLivePins(FIELD_SPECS, livePins);
    const fields = specs.map((spec) => buildLedgerRow(spec, countsFor(spec)));

    const output = {
      $comment:
        "Generated by `pnpm record:ledger -- --account <steam32>` — " +
        "see apps/api/src/scripts/matchRecordLedger.ts. Do not hand-edit.",
      measuredAt: new Date().toISOString(),
      account,
      fields,
    };

    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(output, null, 2)}\n`);
    console.log(`wrote ${fields.length} field row(s) to ${outPath}`);

    for (const row of fields) {
      console.log(
        `  ${row.field.padEnd(20)} source=${row.source.padEnd(20)} ` +
          `matches=${row.matchesWithField}/${row.matchesRead}  ` +
          `playerRows=${row.playerRowsWithField}/${row.playerRowsRead}  ` +
          `floor=${row.floor}  pin=${row.pin ?? "-"}`,
      );
    }

    return 0;
  } catch (error) {
    if (isConnectionRefused(error)) {
      fail(
        `Postgres refused the connection at ${env.DATABASE_URL} — start it first ` +
          "(docker compose up -d postgres) and re-run pnpm record:ledger.",
      );
    }
    throw error;
  } finally {
    await db.$client.end();
  }
}

const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  const code = await main();
  process.exit(code);
}
