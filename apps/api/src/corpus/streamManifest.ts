/**
 * The stream manifest (ADR-0026, SPEC-0085, 01.3-07) — a PURE module, no
 * `node:` imports, no drizzle, no DOM, deterministic in and out. Follows the
 * `replayReach.ts` / `tradeOutcomeCoverage.ts` split the corpus directory
 * already uses (aggregation/formatting pure, I/O in `apps/api/src/scripts/`).
 *
 * Deliberately NOT named with a `replay` prefix: `replayAcquisitionBoundary.test.ts`
 * enumerates every `src/corpus/replay*.ts` module into its forbidden-imports
 * list, and this module has no acquisition surface to forbid.
 *
 * **The problem this answers (D-20, D-22).** `hasDerived` is a `?|`
 * key-existence test that was never extended when the newer streams landed,
 * so a coverage figure could not separate "this match had no such event"
 * from "this match was parsed before we banked that stream" — the corpus is
 * 974 rows at ~0.5 MB against 16 at 21 MB. `stream_manifest` closes that gap:
 * it records which streams the WRITING parser version ATTEMPTED to write —
 * never which came out non-empty (D-20) — so an empty stream and an unbanked
 * one become distinguishable in one read.
 *
 * **The two permanent populations (D-22).** The corpus has 1,178 rows total,
 * 1,162 of them permanently frozen past ADR-0013's <57-day retention window
 * — 1,082 of those carry episode facts and can never be re-parsed. Every
 * coverage figure over a derived stream must print BOTH halves — "N of M
 * banked this stream / K of M in total" — never one alone. Excluding the
 * awkward half of a denominator is the defect `.claude/rules/analysis-quality.md`'s
 * quote-the-pair doctrine exists to name, applied here to storage.
 */

import { computeCoveragePair, type CoveragePairInput } from "@dotacoach/core";

/**
 * One array stream the parser writes, in the order `assertDerivedShape`
 * validates its OPTIONAL streams, with `positions` (validated unconditionally,
 * outside that loop) first and Plan 06's `itemStateDescriptors` last.
 *
 * `key` is the payload key (`goldLostSteps`); `column` is the schema property
 * name Task 1 (01.3-07) added to `matchReplayDerived` (`goldLostSteps`). They
 * coincide today and are kept as two fields anyway, because the day they
 * diverge is the day a single-field constant becomes a silent bug.
 *
 * **This array is the ONE place a new stream is registered.** Plans 08 and 09
 * (the eleven-stream widening, SPEC-0086) add to it in the SAME COMMIT as
 * their column and their migration — the whole point of Success Criterion 5
 * is that adding a stream becomes a checklist the code enforces rather than a
 * database risk.
 */
export const DERIVED_STREAMS = [
  { key: "positions", column: "positions" },
  { key: "creepDeaths", column: "creepDeaths" },
  { key: "heroDeaths", column: "heroDeaths" },
  { key: "ownedUnits", column: "ownedUnits" },
  { key: "itemPurchases", column: "itemPurchases" },
  { key: "itemUses", column: "itemUses" },
  { key: "damage", column: "damage" },
  { key: "modifiers", column: "modifiers" },
  { key: "playerRanks", column: "playerRanks" },
  { key: "goldLostSteps", column: "goldLostSteps" },
  { key: "resourceSamples", column: "resourceSamples" },
  { key: "itemStates", column: "itemStates" },
  { key: "itemStateDescriptors", column: "itemStateDescriptors" },
  // SPEC-0086, D-13 part 1 (01.3-08). The eleven observed-but-unread
  // combat-log types — registered here, in a nullable column on
  // matchReplayDerived, in a migration line and in assertDerivedShape's
  // list, all in this one commit (Plan 07's checklist).
  //
  // Task 2 (01.4-07). `column` corrected to the ACTUAL singular
  // `matchReplayDerived` property name for the nine entries where it
  // silently diverges from `key` — `apps/api/src/db/schema.ts`'s own
  // `heal`/`ability_cast`/etc. columns, and `derivedPayload.ts`'s
  // hand-written `COLUMN_BY_KEY` map already documented this divergence
  // and got it right on the READ side. This array's `column` field had
  // been copy-pasted equal to `key` instead, which cost nothing as long as
  // nothing consumed it — until `streamColumnValues` (postgresReplayStore.ts)
  // started keying its `.values()`/`.set()` object by this field. The
  // exact "day they diverge" the field's own doc comment (above) warned
  // about: found 01.4-07 Task 2, on the first real re-bank of a match
  // carrying these streams to reach `putDerived` end to end.
  { key: "heals", column: "heal" },
  { key: "abilityCasts", column: "abilityCast" },
  { key: "abilityTriggers", column: "abilityTrigger" },
  { key: "criticalDamage", column: "criticalDamage" },
  { key: "playerStats", column: "playerStats" },
  { key: "teamBuildingKills", column: "teamBuildingKill" },
  { key: "killStreaks", column: "killStreak" },
  { key: "multiKills", column: "multiKill" },
  { key: "buybacks", column: "buyback" },
  { key: "firstBloods", column: "firstBlood" },
  { key: "gameStates", column: "gameState" },
  // SPEC-0086 Task 2/3 (01.3-09). The ONE new stream this plan registers.
  // `heroDeaths` above gains 31 FIELDS in this same plan and is deliberately
  // NOT re-registered here — it already has an entry and a column; a second
  // one would give one stream two homes with nothing failing until somebody
  // read the empty one.
  { key: "ownedUnitSamples", column: "ownedUnitSamples" },
  // Phase 1.5, 01.5-03 (D-01/D-04). The Dota client's own post-match
  // scoreboard — key and column coincide here, unlike the eleven above (the
  // 01.4-07 divergence this array's own header warns about). Checked
  // against `schema.ts`'s drizzle PROPERTY name directly rather than
  // assumed equal, per that same warning.
  { key: "matchMetadataPlayers", column: "matchMetadataPlayers" },
  // Phase 1.5, 01.5-04 (D-02). The dynamic game-events key bag — key and
  // column coincide here too, checked against `schema.ts` directly rather
  // than assumed, on `matchMetadataPlayers`'s own precedent.
  { key: "gameEvents", column: "gameEvents" },
] as const;

export type DerivedStreamKey = (typeof DERIVED_STREAMS)[number]["key"];

/**
 * The `matchReplayDerived` TS property name for one stream — what a caller
 * building a `.values()`/`.set()` object for that table must key by, never
 * `DerivedStreamKey` (Task 2, 01.4-07). The two coincide for most entries and
 * silently diverge for nine.
 */
export type DerivedColumnKey = (typeof DERIVED_STREAMS)[number]["column"];

/** The key list alone — what `buildStreamManifest` writes into every row. */
export const ATTEMPTED_STREAMS: readonly DerivedStreamKey[] =
  DERIVED_STREAMS.map((stream) => stream.key);

export interface StreamManifest {
  parserVersion: string;
  streams: readonly DerivedStreamKey[];
}

/**
 * Builds the manifest a `putDerived` write stamps onto a row.
 *
 * Takes **no payload argument**, and that is the whole point (D-20): a
 * manifest built from the payload's own keys would record what came out
 * NON-EMPTY, which is the precise thing the manifest exists not to mean. An
 * empty stream and an unbanked one become indistinguishable again the moment
 * that shortcut is taken. Called with an empty payload, this function still
 * returns every stream in `ATTEMPTED_STREAMS` — because it never looked at
 * the payload to decide.
 */
export function buildStreamManifest(parserVersion: string): StreamManifest {
  return { parserVersion, streams: [...ATTEMPTED_STREAMS] };
}

class StreamManifestShapeError extends Error {
  constructor(detail: string) {
    super(`stored stream_manifest has an unexpected shape: ${detail}`);
    this.name = "StreamManifestShapeError";
  }
}

function isStreamManifestShape(value: object): value is {
  parserVersion: unknown;
  streams: unknown;
} {
  return "parserVersion" in value && "streams" in value;
}

/**
 * Reads a stored `stream_manifest` column value.
 *
 * `undefined`/`null` in, `undefined` out — documented as "banked before this
 * column existed", the same words `parserVersion` uses, because the
 * convention is the point. A value that is neither nullish nor a
 * well-formed manifest throws: a corrupt manifest is corruption, not
 * absence, and the two must not collapse into the same `undefined`.
 *
 * Validated with a narrow hand-written check rather than pulling zod into a
 * pure corpus module — the shape is two fields.
 */
export function readStreamManifest(value: unknown): StreamManifest | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== "object") {
    throw new StreamManifestShapeError(
      `expected an object, got ${typeof value}`,
    );
  }
  if (!isStreamManifestShape(value)) {
    throw new StreamManifestShapeError(
      "missing parserVersion or streams field",
    );
  }
  if (typeof value.parserVersion !== "string") {
    throw new StreamManifestShapeError("parserVersion is not a string");
  }
  if (
    !Array.isArray(value.streams) ||
    !value.streams.every((s) => typeof s === "string")
  ) {
    throw new StreamManifestShapeError("streams is not an array of strings");
  }
  return {
    parserVersion: value.parserVersion,
    streams: value.streams as DerivedStreamKey[],
  };
}

/**
 * The three-state answer a manifest (or its absence) makes possible for one
 * (row, stream) pair — the vocabulary `tradeOutcomeCoverage.ts`'s three
 * buckets already use (`unattempted` is its `pre-stream`), so a consumer of
 * both is obviously reading the SAME idea, not a second one.
 *
 * The truth table, all four rows:
 *
 * | manifest present? | stream in manifest? | payload has key? | state         |
 * | ------------------ | -------------------- | ----------------- | ------------- |
 * | no (legacy row)     | n/a                   | no                 | `unattempted` |
 * | no (legacy row)     | n/a                   | **yes**            | `empty`/`present`, from the count — the key being there is itself the evidence the parser looked |
 * | yes                 | no                    | (n/a — column NULL)| `unattempted` |
 * | yes                 | yes                   | (n/a — column state)| `empty` (count 0) or `present` (count > 0) |
 *
 * The interesting row is the second: a LEGACY row (no manifest) whose
 * payload still carries the key is `empty` or `present` on the array's
 * length, never `unattempted` — absence of a manifest is not absence of
 * evidence when the key itself is there.
 */
export type StreamState = "unattempted" | "empty" | "present";

export function streamState(
  manifest: StreamManifest | undefined,
  key: DerivedStreamKey,
  payloadHasKey: boolean,
  rowCount: number,
): StreamState {
  if (manifest === undefined) {
    if (!payloadHasKey) return "unattempted";
    return rowCount > 0 ? "present" : "empty";
  }
  if (!manifest.streams.includes(key)) return "unattempted";
  return rowCount > 0 ? "present" : "empty";
}

export type { CoveragePairInput };

/**
 * Renders SPEC-0085's literal coverage pair — "N of M rows banked <stream> /
 * K of M in total" — with thousands separators, so it reads as `1,178` the
 * way every measured figure in this phase's documents does.
 *
 * **The English CLI string, over the shared core computation (01.5-06,
 * D-21).** The four raw counts are computed once, by
 * `computeCoveragePair` in `@dotacoach/core` — the SAME function the «Шкода»
 * match view's Ukrainian formatter reads. This function only turns that
 * structured pair into words; it must never diverge from the numbers the
 * core function returns, which is what keeps this CLI line and the web's
 * Ukrainian line unable to disagree about a figure.
 *
 * The parameter object is deliberately TOTAL: there is no overload that
 * omits a denominator, because a half-quote must be IMPOSSIBLE rather than
 * discouraged. Never divides and never renders a percentage —
 * `replayReach.ts`'s `rate` already records why a rate over an empty
 * denominator is unanswerable rather than zero, and the same reasoning
 * applies here: `population: 0` renders `0 of 0` on both halves rather than
 * dividing or throwing.
 *
 * The reason both halves are load-bearing (D-22): the corpus has TWO
 * populations forever — 1,162 rows are past ADR-0013's <57-day window and
 * can never be re-parsed, and 1,082 of them carry episode facts (the
 * report's centre, ADR-0020). Excluding the awkward half of a denominator is
 * the defect `.claude/rules/analysis-quality.md` exists to name.
 */
export function formatCoveragePair(input: CoveragePairInput): string {
  const { stream, banked, bankedAny, population } = computeCoveragePair(input);
  const fmt = (n: number): string => n.toLocaleString("en-US");
  return (
    `${fmt(banked)} of ${fmt(population)} rows banked ${stream} / ` +
    `${fmt(bankedAny)} of ${fmt(population)} in total`
  );
}
