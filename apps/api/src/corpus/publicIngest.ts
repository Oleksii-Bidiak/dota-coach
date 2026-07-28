import {
  DotaClientError,
  isUsableRankedMatch,
  mapStratzMatch,
  type OpenDotaClient,
} from "@dotacoach/dota-client";

import { BudgetExhaustedError } from "../budget/callBudget";
import type { CorpusIngestDeps, CorpusRunSummary } from "./ingest";
import { MaxCallsReachedError } from "./meteredFetch";

/**
 * Dev-corpus ingest (SPEC-0004), cohorts "public" and "high-mmr". Ids come
 * from OpenDota's public-match feed, payloads from STRATZ — one vendor
 * mapping path, as with cohort "account".
 *
 * Both cohorts share this one code path because they differ only in which
 * rank bands they read: "public" spreads across the bracket pairs so the
 * corpus is not one-bracket, "high-mmr" reads the top band alone.
 */
export interface PublicIngestDeps extends CorpusIngestDeps {
  openDota: OpenDotaClient;
}

/** A rank window of the OpenDota feed, labelled by the bracket pair it maps to. */
export interface RankBand {
  /** Cohort suffix — mirrors STRATZ's RankBracketBasicEnum naming. */
  pair: string;
  /** Inclusive `avg_rank_tier` bounds (medal×10 + stars). */
  minRank: number;
  maxRank: number;
}

/**
 * The bracket pairs benchmarks already use (ADR-0005), so corpus matches line
 * up with the aggregates detectors compare against. Immortal is absent on
 * purpose: the feed clamps at Divine 5 (live-verified 2026-07-27), so the top
 * band is Divine and claiming otherwise would be a lie in the label.
 */
export const PUBLIC_BANDS: readonly RankBand[] = [
  { pair: "HERALD_GUARDIAN", minRank: 10, maxRank: 29 },
  { pair: "CRUSADER_ARCHON", minRank: 30, maxRank: 49 },
  { pair: "LEGEND_ANCIENT", minRank: 50, maxRank: 69 },
  { pair: "DIVINE", minRank: 70, maxRank: 79 },
];

/**
 * The etalon cohort does NOT come from this feed. OpenDota clamps at Divine 5
 * (`min_rank=80` and `85` both return tier 75, live-verified 2026-07-27), so
 * labelling its top band "high-mmr" would file Divine games under a name that
 * promises Immortal. Cohort (c) uses the STRATZ Immortal ladder instead —
 * see `highMmrIngest.ts`.
 */

/**
 * Discovery pages to read per band before giving up. One page yields ~50-90
 * usable ids, so this is generous for any realistic `--count`; it exists so a
 * band that returns nothing usable can never loop forever.
 */
const MAX_DISCOVERY_PAGES_PER_BAND = 40;

/**
 * How old a match must be before its id is worth a STRATZ call.
 *
 * OpenDota lists a match as soon as it ends; STRATZ needs time to parse it,
 * and asking too early throws NOT_FOUND — the id is burned and the call is
 * spent for nothing. Measured on the first live run (2026-07-27): 3 of 20
 * freshly-ended matches were still unparsed. Three hours is comfortably past
 * that window without pushing the corpus into stale patches.
 */
const MIN_MATCH_AGE_SECONDS = 3 * 60 * 60;

/**
 * First guess for how far back in match ids three hours sits, and how many
 * times that guess may double.
 *
 * Match ids climb with every game played worldwide, so paging back 100 rows
 * at a time covers minutes of wall-clock, not hours — a live run on
 * 2026-07-27 exhausted 40 pages per band and still found nothing old enough.
 * The cursor therefore JUMPS: probe an offset, and if the matches there are
 * still too fresh, double it. Costs 1-5 discovery calls once per run and is
 * self-correcting when Dota's match volume changes.
 */
const INITIAL_ID_BACKOFF = 200_000;
const MAX_BACKOFF_DOUBLINGS = 6;

export interface PublicIngestRequest {
  /** Matches to collect across all bands of this cohort. */
  count: number;
  /** Print the plan, spend nothing. */
  dryRun?: boolean;
  /** Read one band only (cohort "high-mmr"); defaults to the spread. */
  bands?: readonly RankBand[];
  /** Cohort label prefix — "public" produces `public:LEGEND_ANCIENT`. */
  cohortPrefix?: string;
  /** Injectable clock for the freshness filter (tests pin it). */
  nowSeconds?: number;
}

export async function ingestPublicCohort(
  deps: PublicIngestDeps,
  request: PublicIngestRequest,
): Promise<CorpusRunSummary> {
  const bands = request.bands ?? PUBLIC_BANDS;
  const prefix = request.cohortPrefix ?? "public";
  const perBand = Math.ceil(request.count / bands.length);
  const summary: CorpusRunSummary = {
    cohort: `${prefix}:*`,
    discovered: 0,
    alreadyCached: 0,
    fetched: 0,
    skipped: 0,
  };

  if (request.dryRun === true) {
    deps.log(
      `dry run — would read ${bands.length} rank band(s) × ~${perBand} matches ` +
        `(${bands.map((b) => b.pair).join(", ")}).`,
    );
    deps.log(
      `estimate: ~${request.count} STRATZ match calls + ~${bands.length * Math.ceil(perBand / 50)} OpenDota discovery calls. No calls were made.`,
    );
    return summary;
  }

  const nowSeconds = request.nowSeconds ?? Math.floor(Date.now() / 1000);
  // One entry point for every band: the feed is a single global timeline, so
  // finding "three hours ago" once saves repeating the probe per band.
  let startCursor: number | undefined;
  try {
    startCursor = await findParsedEntryPoint(deps, nowSeconds);
  } catch (error) {
    return stopOrThrow(error, summary, deps);
  }

  for (const band of bands) {
    const cohort = prefix === band.pair ? band.pair : `${prefix}:${band.pair}`;
    let ids: number[];
    try {
      ids = await discoverBandIds(deps, band, perBand, nowSeconds, startCursor);
    } catch (error) {
      return stopOrThrow(error, summary, deps);
    }
    summary.discovered += ids.length;
    deps.log(`${band.pair}: ${ids.length} ranked ids discovered`);

    const cached = await deps.cache.hasMatches(ids);
    summary.alreadyCached += cached.size;
    // Provenance for already-cached matches costs nothing and must survive a
    // run that stops at its ceiling (same rule as cohort "account").
    for (const matchId of ids) {
      if (cached.has(matchId)) await deps.corpus.label(matchId, cohort);
    }

    for (const matchId of ids) {
      if (cached.has(matchId)) continue;
      try {
        const raw = await deps.dotaClient.fetchMatchRaw(matchId);
        mapStratzMatch(raw);
        await deps.cache.putMatch(matchId, raw);
        await deps.corpus.label(matchId, cohort);
        summary.fetched += 1;
        if (summary.fetched % 25 === 0) {
          deps.log(`… ${summary.fetched} fetched`);
          deps.onProgress?.(summary);
        }
      } catch (error) {
        if (error instanceof DotaClientError) {
          deps.log(`skipped match ${matchId}: ${error.message}`);
          summary.skipped += 1;
          continue;
        }
        return stopOrThrow(error, summary, deps);
      }
    }
  }
  return summary;
}

/**
 * Pages the public feed backwards until `wanted` usable ids are collected.
 *
 * Paging backwards is not an optimization: called without a cursor the feed
 * returns matches minutes old — unfinished, and only ~3% ranked
 * (live-verified 2026-07-27). Rows that are unranked, Turbo or still running
 * are discarded here, and the discard count is logged: a band that mostly
 * yields nothing is worth knowing about, not hiding.
 */
/**
 * Finds a match id old enough that STRATZ has parsed everything below it.
 *
 * Returns undefined only when the feed is empty; otherwise the caller starts
 * paging from here instead of from "now", which is what makes the freshness
 * filter cheap rather than a wall the run never gets past.
 */
async function findParsedEntryPoint(
  deps: PublicIngestDeps,
  nowSeconds: number,
): Promise<number | undefined> {
  const latest = await deps.openDota.fetchPublicMatches({});
  if (latest.length === 0) return undefined;
  const newestId = Math.max(...latest.map((row) => row.matchId));

  let backoff = INITIAL_ID_BACKOFF;
  for (let attempt = 0; attempt < MAX_BACKOFF_DOUBLINGS; attempt += 1) {
    const cursor = newestId - backoff;
    const rows = await deps.openDota.fetchPublicMatches({
      lessThanMatchId: cursor,
    });
    const oldEnough = rows.some(
      (row) => row.startTimeSeconds <= nowSeconds - MIN_MATCH_AGE_SECONDS,
    );
    if (oldEnough) {
      deps.log(
        `entry point: ${backoff} ids back from the newest match (${attempt + 1} probe call(s))`,
      );
      return cursor;
    }
    backoff *= 2;
  }
  deps.log(
    "could not find matches older than 3h within the id backoff range — proceeding from the newest, some ids may be unparsed",
  );
  return undefined;
}

async function discoverBandIds(
  deps: PublicIngestDeps,
  band: RankBand,
  wanted: number,
  nowSeconds: number,
  startCursor: number | undefined,
): Promise<number[]> {
  const ids: number[] = [];
  let cursor: number | undefined = startCursor;
  let discarded = 0;
  let tooFresh = 0;

  for (let page = 0; page < MAX_DISCOVERY_PAGES_PER_BAND; page += 1) {
    if (ids.length >= wanted) break;
    const rows = await deps.openDota.fetchPublicMatches({
      minRank: band.minRank,
      maxRank: band.maxRank,
      lessThanMatchId: cursor,
    });
    if (rows.length === 0) break;

    for (const row of rows) {
      if (!isUsableRankedMatch(row)) {
        discarded += 1;
        continue;
      }
      if (row.startTimeSeconds > nowSeconds - MIN_MATCH_AGE_SECONDS) {
        tooFresh += 1;
        continue;
      }
      ids.push(row.matchId);
    }
    cursor = Math.min(...rows.map((row) => row.matchId));
  }

  if (discarded > 0) {
    deps.log(
      `${band.pair}: discarded ${discarded} rows (unranked, Turbo or unfinished)`,
    );
  }
  if (tooFresh > 0) {
    deps.log(
      `${band.pair}: skipped ${tooFresh} matches younger than 3h (STRATZ has not parsed them yet)`,
    );
  }
  return ids.slice(0, wanted);
}

/** Same clean-stop contract as cohort "account": a ceiling is not an error. */
function stopOrThrow(
  error: unknown,
  summary: CorpusRunSummary,
  deps: PublicIngestDeps,
): CorpusRunSummary {
  if (error instanceof MaxCallsReachedError) {
    deps.log(error.message);
    return { ...summary, stoppedEarly: "max-calls" };
  }
  if (error instanceof BudgetExhaustedError) {
    deps.log(error.message);
    return { ...summary, stoppedEarly: "budget" };
  }
  // OpenDota's free tier is per-minute limited and shared with everyone else
  // using it. Hitting that is an expected condition for a bulk discovery run,
  // not a bug: stop cleanly, keep what was stored, say when to resume.
  if (error instanceof DotaClientError && error.code === "RATE_LIMITED") {
    deps.log(
      `${error.message} — discovery stopped; everything already fetched is stored, re-run to continue.`,
    );
    return { ...summary, stoppedEarly: "rate-limit" };
  }
  throw error;
}
