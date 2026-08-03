import { DotaClientError, type PlaybackSource } from "@dotacoach/dota-client";

import type { PlaybackStore } from "./playbackStore";
import { stopOrThrow } from "./runStop";

/**
 * Capture-while-fresh (SPEC-0026, ADR-0013): store the raw playback of every
 * in-window corpus match that does not have one yet. Sequential, budgeted,
 * resumable — the SPEC-0004 ingest discipline, applied to the perishable
 * tier-3 slice. An empty response writes NOTHING: absence of a row is what
 * makes the weekly re-run retry a match until it ages out of the window,
 * which absorbs both STRATZ's parse lag on fresh games and its patchy
 * coverage without any extra state.
 */

/**
 * Measured vendor property, not a game constant: STRATZ served full playback
 * for 0/16 corpus matches older than ~2 months and most (not all) newer ones
 * (ADR-0013 coverage table, 39 calls, 2026-07-28). The boundary is patchy, so
 * this is a candidate filter, not a truth about any single match — matches
 * outside it are certainly gone; matches inside it may still come back empty
 * and be retried. Re-measure if in-window empties ever dominate a run.
 */
export const PLAYBACK_WINDOW_DAYS = 60;

export interface PlaybackCaptureDeps {
  playbackSource: PlaybackSource;
  playback: PlaybackStore;
  log: (message: string) => void;
  /** Injectable clock so the window edge is testable. */
  now?: () => number;
}

/**
 * How long an empty answer suppresses the next attempt (SPEC-0036 §c.5). One
 * UTC week, and it is load-bearing arithmetic rather than a preference: the
 * capacity formula's `f·W` term prices the empty-retry pass as WEEKLY, so a
 * daily drain without this would cost ×7 what §d says it does.
 */
export const EMPTY_RETRY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export interface PlaybackCaptureRequest {
  /** Corpus cohort label, e.g. "account:<steam32>" or "high-mmr". */
  cohort: string;
  /** Print the plan, spend nothing. */
  dryRun?: boolean;
  /**
   * Skip matches that answered empty more recently than this many ms ago.
   * Set by the daily drain; the weekly operator CLI leaves it unset and
   * retries every empty, exactly as SPEC-0026 always did.
   */
  retryEmptyAfterMs?: number;
}

export interface PlaybackCaptureSummary {
  cohort: string;
  /** In-window corpus matches for the cohort. */
  candidates: number;
  alreadyStored: number;
  captured: number;
  /** In-window matches the vendor answered with no playback — retried next run. */
  empty: number;
  /**
   * Matches not asked about because they answered empty inside the retry
   * interval. Counted rather than merged into `empty`: a drain that skipped
   * everything must not read as a drain that found nothing.
   */
  emptySkipped: number;
  /** Vendor refusals (per-match errors) — never stored, never fatal. */
  skipped: number;
  stoppedEarly?: "max-calls" | "budget";
}

export async function capturePlayback(
  deps: PlaybackCaptureDeps,
  request: PlaybackCaptureRequest,
): Promise<PlaybackCaptureSummary> {
  const now = deps.now ?? (() => Date.now());
  const since = Math.floor(now() / 1000) - PLAYBACK_WINDOW_DAYS * 24 * 60 * 60;

  const candidates = await deps.playback.listCandidates(request.cohort, since);
  const stored = await deps.playback.hasPlayback(candidates);
  const cooling =
    request.retryEmptyAfterMs === undefined
      ? new Set<number>()
      : await deps.playback.recentEmptyAttempts(
          candidates,
          now() - request.retryEmptyAfterMs,
        );
  const summary: PlaybackCaptureSummary = {
    cohort: request.cohort,
    candidates: candidates.length,
    alreadyStored: stored.size,
    captured: 0,
    empty: 0,
    emptySkipped: 0,
    skipped: 0,
  };

  if (request.dryRun === true) {
    deps.log(
      `dry run — ${candidates.length} in-window matches for ${request.cohort}, ` +
        `${candidates.length - stored.size - cooling.size} without stored playback ` +
        `(~1 call each). No calls were made.`,
    );
    return summary;
  }

  for (const matchId of candidates) {
    if (stored.has(matchId)) continue;
    if (cooling.has(matchId)) {
      summary.emptySkipped += 1;
      continue;
    }
    try {
      const raw = await deps.playbackSource.fetchMatchPlaybackRaw(matchId);
      if (countPopulatedPlayers(raw) === 0) {
        // Still no playback row on purpose — see the module comment. The
        // attempt is recorded elsewhere so a DAILY drain does not re-ask about
        // the same never-parsing match every single day (SPEC-0036 §c.5).
        await deps.playback.markEmptyAttempt(matchId, now());
        summary.empty += 1;
        continue;
      }
      await deps.playback.putPlayback(matchId, raw);
      summary.captured += 1;
      if (summary.captured % 25 === 0) {
        deps.log(
          `… ${summary.captured} captured, ${
            candidates.length - stored.size - cooling.size - summary.captured
          } to go`,
        );
      }
    } catch (error) {
      if (error instanceof DotaClientError) {
        // One bad match must not end the run — skip it, count it, keep going.
        deps.log(`skipped match ${matchId}: ${error.message}`);
        summary.skipped += 1;
        continue;
      }
      // Ceiling and budget stops are clean: stored captures stay stored and
      // the next run resumes. Same contract as the ingest (shared runStop).
      return stopOrThrow(error, summary, deps.log);
    }
  }
  return summary;
}

/** Structural peek at the raw payload — mapping stays out of this module. */
function countPopulatedPlayers(raw: unknown): number {
  const players =
    (raw as { players?: { playbackData?: unknown }[] } | null)?.players ?? [];
  return players.filter((player) => player.playbackData != null).length;
}
