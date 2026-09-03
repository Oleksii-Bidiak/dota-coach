import { and, asc, eq, inArray, sql, type SQL } from "drizzle-orm";

import { derivedRowSelection, foldDerivedRow } from "../db/derivedPayload";
import type { createDb } from "../db";
import {
  corpusLabels,
  matchReplayDerived,
  matches,
  replayAcquisitionAttempts,
  replayReachObservations,
} from "../db/schema";
import { assertDerivedShape } from "./readDerivedPlayback";
import { PARSER_VERSION } from "./replayParse";
import type { ReplayAttemptStatus, ReplayStore } from "./replayStore";
import {
  buildStreamManifest,
  DERIVED_STREAMS,
  type DerivedColumnKey,
} from "./streamManifest";

/**
 * The single definition of "parsed", so nothing can hold a second opinion.
 *
 * Exported because SPEC-0052's reach report needs the SAME answer the planner
 * gives: if the report counted a row the planner would still queue, the reach
 * rate would describe a coverage we do not have — which is exactly the split
 * ADR-0019 gate 1 exists to prevent. The comment inside `hasDerived` says this
 * predicate WILL be extended when the next stream lands, so leaving two copies
 * of it was a drift with a date on it rather than ordinary duplication.
 *
 * **Extended by SPEC-0085 (01.3-07) to learn the decomposed shape, in the
 * SAME commit as the write path.** A row now reads "parsed" on any of four
 * arms: the legacy `raw ?| array[...]` key test (unchanged, for rows banked
 * before this migration); a non-null `creep_deaths` column (a decomposed row
 * that carries the stream); the manifest naming `creepDeaths` even with a
 * NULL column (the parser attempted the stream and this match had none); or
 * the legacy `creepDeathsUnavailable` residue marker, which still lives in
 * `raw` on every shape. **What this predicate costs when wrong, with the
 * number:** a decomposed in-window row that reads as unparsed is re-queued
 * by `planReplayAcquisition` for a download of about 56 MB, against a 20 GB
 * total data budget and a vendor quota, every week, forever. SPEC-0085 §
 * Scope licenses exactly this — the predicate learns WHERE to look; it does
 * not learn a new meaning.
 */
export const derivedIsComplete = () =>
  sql`(
    ${matchReplayDerived.raw} ?| array['creepDeaths','creepDeathsUnavailable']
    OR ${matchReplayDerived.creepDeaths} IS NOT NULL
    OR coalesce((${matchReplayDerived.streamManifest} -> 'streams') ? 'creepDeaths', false)
  )`;

/**
 * A SIBLING question to `derivedIsComplete()`, never a second opinion on it
 * (SPEC-0091, 01.4-01): "was this row written by the parser we run TODAY",
 * not "was this match EVER successfully parsed". `IS DISTINCT FROM` rather
 * than `!=` on purpose — `!=` against a NULL `parser_version` returns NULL
 * and silently drops the row from a `WHERE` clause, and 68 rows in the live
 * table hold exactly that NULL (banked before the column existed). Exact
 * string inequality only, never an ordering comparison: the version is an
 * authoring-date label matched by equality, not a sort key
 * (`replayParse.ts:178-183`).
 */
export const derivedIsStale = () =>
  sql`${matchReplayDerived.parserVersion} IS DISTINCT FROM ${PARSER_VERSION}`;

/**
 * Splits a validated payload into its per-stream column values (SPEC-0085,
 * 01.3-07). Every `DerivedColumnKey` gets an explicit entry — `null` when the
 * payload does not carry that stream's key — so a re-bank's
 * `onConflictDoUpdate` can always overwrite a stale column rather than
 * leaving one behind (the `fetchedAt` mistake this same module already
 * records having made once, on a different column).
 *
 * **Keyed by `column`, never by `key` (fixed 01.4-07 Task 2).** The payload
 * is read by its `key` (`heals`) but the output object must be keyed by the
 * `matchReplayDerived` TS property the value belongs to (`heal`) — the two
 * diverge on nine streams (`derivedPayload.ts`'s `COLUMN_BY_KEY` already
 * handles this correctly on the READ side). Keying by `key` instead silently
 * built an object with properties `.insert()`/`.onConflictDoUpdate()` do not
 * recognise, which Drizzle drops rather than rejects: no error anywhere, and
 * the real column got its table default (`NULL`) on every write. Measured
 * live on the first real re-bank to reach `putDerived` carrying these
 * streams: `heal`, `abilityCast`, `abilityTrigger`, `teamBuildingKill`,
 * `killStreak`, `multiKill`, `buyback`, `firstBlood` and `gameState` were
 * NULL on both rows despite `stream_manifest` correctly naming all nine as
 * attempted — every prior re-bank of a match carrying these streams
 * (SPEC-0086, 01.3-08/09) has the identical defect.
 */
function streamColumnValues(raw: unknown): Record<DerivedColumnKey, unknown> {
  const payload = raw as Record<string, unknown>;
  const values = {} as Record<DerivedColumnKey, unknown>;
  for (const { key, column } of DERIVED_STREAMS) {
    values[column] = key in payload ? payload[key] : null;
  }
  return values;
}

/**
 * The SET half of `putDerived`'s upsert for every stream column, referencing
 * `excluded."<column>"` — Postgres's own name, inside an `ON CONFLICT DO
 * UPDATE`, for "the row this statement was about to insert" — instead of
 * re-passing the same JS value a second time (fixed 2026-09-02, discovered
 * debugging `--refresh-stale`).
 *
 * Before this fix, `putDerived` spread the SAME `streamValues` object into
 * both `.values()` and `.onConflictDoUpdate({ set })`, so postgres.js had to
 * bind and transmit every jsonb stream TWICE — once per placeholder, and a
 * bound parameter is bytes on the wire regardless of whether the two
 * placeholders happen to hold the same reference. For an ordinary match
 * (a few MB total) that doubling is invisible. For a long, event-heavy one
 * it is not: measured live on match 8896917660 (`--refresh-stale`, both
 * streams-of-record columns combined ≈155 MB raw), the doubled ≈310 MB
 * single INSERT…ON CONFLICT statement reliably OOM-killed the local dev
 * Postgres backend mid-write — byte-identical 318,535,362-byte failures on
 * two separate clean attempts, `the database system is in recovery mode`ing
 * on every retry. `excluded.<col>` costs Postgres nothing extra to read (the
 * row is already materialised for the INSERT arm) and nothing extra to
 * transmit, because it is never sent as a parameter at all.
 */
function excludedStreamValues(): Record<DerivedColumnKey, SQL> {
  const values = {} as Record<DerivedColumnKey, SQL>;
  for (const { column } of DERIVED_STREAMS) {
    values[column] =
      sql`excluded.${sql.identifier(matchReplayDerived[column].name)}`;
  }
  return values;
}

/**
 * The residue that stays in `raw` after every registered stream is moved to
 * its own column — `creepDeathsUnavailable` and anything not a known stream.
 *
 * A JS object cannot carry the same string key twice, so "a stream present
 * in BOTH `raw` and its column" cannot arise from splitting one object this
 * way — the language's own object model is the guarantee, not a runtime
 * check on top of it. What CAN arise, and what the throw below guards
 * against, is an ARRAY surviving under a key this parser version does not
 * register: sweeping it silently into `raw` would recreate the exact
 * un-decomposable blob this plan exists to end, on the very next stream a
 * future parser bump adds.
 */
function residueOf(raw: unknown, matchId: number): Record<string, unknown> {
  const payload = raw as Record<string, unknown>;
  const residue: Record<string, unknown> = { ...payload };
  for (const { key } of DERIVED_STREAMS) delete residue[key];
  for (const [key, value] of Object.entries(residue)) {
    if (Array.isArray(value)) {
      throw new Error(
        `putDerived for match ${matchId}: array under unregistered key "${key}" ` +
          "— register it in DERIVED_STREAMS (streamManifest.ts) before it can be banked",
      );
    }
  }
  return residue;
}

/** Postgres adapter for the replay acquisition store (SPEC-0037). */
export function createPostgresReplayStore(
  db: ReturnType<typeof createDb>,
): ReplayStore {
  return {
    async listCandidates(cohort, sinceEpochSeconds) {
      // `startDateTime` lives inside the cached raw payload (epoch seconds),
      // exactly as the playback candidate query reads it. A row without the
      // field fails the comparison and is simply not a candidate.
      const rows = await db
        .select({ matchId: corpusLabels.matchId })
        .from(corpusLabels)
        .innerJoin(matches, eq(corpusLabels.matchId, matches.matchId))
        .where(
          and(
            eq(corpusLabels.cohort, cohort),
            sql`(${matches.raw}->>'startDateTime')::bigint >= ${sinceEpochSeconds}`,
          ),
        )
        // Oldest first — the match nearest the retention edge is the one a
        // stopped run loses forever, and a replay cannot be re-requested.
        .orderBy(
          asc(sql`(${matches.raw}->>'startDateTime')::bigint`),
          asc(corpusLabels.matchId),
        );
      return rows.map((row) => row.matchId);
    },

    async matchesInWindow(matchIds, sinceEpochSeconds) {
      if (matchIds.length === 0) return new Set<number>();
      // Plain `matches`, no `corpus_labels` join — the `--match` door (SPEC-
      // 0089) supplies ids directly, not through a cohort, and this is the
      // same window predicate `listCandidates` applies, without the join
      // that predicate needs only to resolve a cohort's members.
      const rows = await db
        .select({ matchId: matches.matchId })
        .from(matches)
        .where(
          and(
            inArray(matches.matchId, matchIds),
            sql`(${matches.raw}->>'startDateTime')::bigint >= ${sinceEpochSeconds}`,
          ),
        );
      return new Set(rows.map((row) => row.matchId));
    },

    async hasDerived(matchIds) {
      if (matchIds.length === 0) return new Set<number>();
      const rows = await db
        .select({ matchId: matchReplayDerived.matchId })
        .from(matchReplayDerived)
        .where(
          and(
            inArray(matchReplayDerived.matchId, matchIds),
            // "Parsed" means parsed by a parser that produced everything today's
            // one does. The 149 rows banked before SPEC-0037 §F carry positions
            // and no creep deaths, and treating them as done would make the
            // decode table impossible to build on the very corpus it needs —
            // while their replays are still inside the retention window.
            // The key check, not a version column, because it says the true
            // thing directly; the next stream added will extend this predicate.
            //
            // `creepDeathsUnavailable` counts as done: the parser DID look and
            // recorded why it withheld the stream. Without this arm such a
            // match would be re-downloaded every week forever, which is a
            // 56 MB tax for an answer that will not change until the parser
            // itself does.
            //
            // Which is exactly what happened once already: the parser learned
            // hero-owned units and the two withheld matches had to be
            // re-queued by hand. The recipe is in the RUNBOOK — drop the key,
            // keep the positions, let the planner see an unfinished row.
            derivedIsComplete(),
          ),
        );
      return new Set(rows.map((row) => row.matchId));
    },

    async staleDerived(matchIds) {
      if (matchIds.length === 0) return new Set<number>();
      const rows = await db
        .select({ matchId: matchReplayDerived.matchId })
        .from(matchReplayDerived)
        .where(
          and(inArray(matchReplayDerived.matchId, matchIds), derivedIsStale()),
        );
      return new Set(rows.map((row) => row.matchId));
    },

    async lastAttempts(matchIds) {
      if (matchIds.length === 0) {
        return new Map<number, ReplayAttemptStatus>();
      }
      const rows = await db
        .select({
          matchId: replayAcquisitionAttempts.matchId,
          status: replayAcquisitionAttempts.status,
        })
        .from(replayAcquisitionAttempts)
        .where(inArray(replayAcquisitionAttempts.matchId, matchIds));
      return new Map(
        rows.map((row) => [row.matchId, row.status as ReplayAttemptStatus]),
      );
    },

    async putDerived(matchId, raw) {
      // Checked BEFORE the insert, not on read, and BEFORE the split below —
      // `ReplayParser.parse` returns `unknown` and this port takes `unknown`,
      // so until now a parser regression banked silently into a corpus whose
      // replays expire — and surfaced one report at a time, long after
      // re-acquisition stopped being possible. A throw here becomes a failed
      // attempt that KEEPS the `.dem`, on the WHOLE payload, before any
      // stream is moved to its own column.
      assertDerivedShape(raw, matchId);
      // SPEC-0085 (01.3-07): split the validated payload into its per-stream
      // columns plus the `raw` residue, and stamp the manifest of what THIS
      // parser version attempted — built from the version alone, never from
      // the payload's own keys (D-20).
      const streamValues = streamColumnValues(raw);
      const residue = residueOf(raw, matchId);
      const streamManifest = buildStreamManifest(PARSER_VERSION);
      await db
        .insert(matchReplayDerived)
        .values({
          matchId,
          raw: residue,
          parserVersion: PARSER_VERSION,
          streamManifest,
          ...streamValues,
        })
        // Last write wins, changed from first-write-wins by SPEC-0037 §F. The
        // old rule rested on "re-parsing cannot happen anyway, the .dem is gone
        // by then", which §F made false by re-downloading. ADR-0006's
        // store-once rule governs VENDOR payloads, which are immutable facts;
        // this row is a function of a replay and OUR parser, and the parser
        // improved. Overwriting only ever happens after a parse succeeded, so a
        // failed re-acquisition leaves the older row intact.
        .onConflictDoUpdate({
          target: matchReplayDerived.matchId,
          // `fetchedAt` too, and it was forgotten here exactly as
          // `refetchCorpusV2` once forgot it on `matches`: a column named "when
          // this was fetched" that silently keeps the FIRST insert's timestamp
          // through every overwrite is not a stale value, it is a false one.
          // Caught on the 2026-08-08 re-parse, where freshly rewritten rows
          // still read two days old and the run looked stalled.
          //
          // Every stream column is in this `set`, every time — a PARTIAL set
          // on a re-bank would leave a stream that disappeared from a newer
          // parse stale beside a fresh manifest that no longer claims it,
          // which is the same class of bug as the `fetchedAt` mistake above.
          //
          // The stream columns reference `excluded.<col>` rather than
          // `...streamValues` a second time — see `excludedStreamValues`'s
          // own comment for why re-spreading the same values here doubles
          // the wire payload of every upsert, harmlessly for an ordinary
          // match and catastrophically for a large one.
          set: {
            raw: residue,
            parserVersion: PARSER_VERSION,
            fetchedAt: new Date(),
            streamManifest,
            ...excludedStreamValues(),
          },
        });
    },

    async getDerived(matchId) {
      // Per-column select + JS fold, never the composed SQL payload — see
      // `derivedPayload()`'s own note (2026-09-03) for the measured reason.
      const rows = await db
        .select(derivedRowSelection())
        .from(matchReplayDerived)
        .where(eq(matchReplayDerived.matchId, matchId))
        .limit(1);
      const row = rows[0];
      return row === undefined
        ? undefined
        : foldDerivedRow(row as Record<string, unknown>);
    },

    async observeCluster(matchId, cluster) {
      // DO NOTHING, not DO UPDATE: re-observing a cluster restates a fact, and
      // an `observed_at` that crept forward on every wave would turn "when we
      // learned this" into "when we last ran", which is not the same question.
      await db
        .insert(replayReachObservations)
        .values({ matchId, cluster })
        .onConflictDoNothing({ target: replayReachObservations.matchId });
    },

    async clearAttempt(matchId) {
      await db
        .delete(replayAcquisitionAttempts)
        .where(eq(replayAcquisitionAttempts.matchId, matchId));
    },

    async markAttempt(matchId, status, detail) {
      const row = { matchId, status, detail: detail ?? null };
      await db
        .insert(replayAcquisitionAttempts)
        .values(row)
        .onConflictDoUpdate({
          target: replayAcquisitionAttempts.matchId,
          set: { status, detail: row.detail, lastAttemptAt: new Date() },
        });
    },
  };
}
