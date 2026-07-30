import { PLAYBACK_WINDOW_DAYS } from "../corpus/playbackCapture";
import { createPostgresPlaybackStore } from "../corpus/postgresPlaybackStore";
import { createCorpusContext } from "../corpus/run";

/**
 * `pnpm corpus:stats` — what the dev corpus currently holds (SPEC-0004):
 * per-cohort match counts with the last ingest time, plus recent vendor-call
 * usage against the daily budget. Reads only; makes no vendor calls.
 */
const log = (message: string): void => {
  console.log(message);
};

const RECENT_DAYS = 7;

const context = await createCorpusContext({ dryRun: true, log });

try {
  const cohorts = await context.deps.corpus.stats();
  log("Corpus (matches per cohort)");
  if (cohorts.length === 0) {
    log("  empty — run: pnpm corpus:ingest -- --account <steam32>");
  }
  for (const cohort of cohorts) {
    const lastAdded = new Date(cohort.lastAddedAt).toISOString().slice(0, 10);
    log(
      `  ${cohort.cohort.padEnd(24)} ${String(cohort.matches).padStart(6)} matches   last: ${lastAdded}`,
    );
  }

  // Tier-3 coverage (SPEC-0026): how much of the perishable window is banked.
  // "empty" here = in the window but not stored — either awaiting the next
  // weekly retry or permanently uncovered by the vendor.
  const playback = createPostgresPlaybackStore(context.db);
  const since =
    Math.floor(Date.now() / 1000) - PLAYBACK_WINDOW_DAYS * 24 * 60 * 60;
  log(
    `\nPlayback captured (matches in the ${PLAYBACK_WINDOW_DAYS}-day window)`,
  );
  for (const cohort of cohorts) {
    const candidates = await playback.listCandidates(cohort.cohort, since);
    const stored = await playback.hasPlayback(candidates);
    log(
      `  ${cohort.cohort.padEnd(24)} ${String(stored.size).padStart(6)}/${String(candidates.length).padEnd(6)} stored`,
    );
  }

  const usage = await context.budget.usage(RECENT_DAYS);
  log(`\nVendor calls (last ${RECENT_DAYS} days)`);
  if (usage.length === 0) log("  none recorded");
  for (const day of usage) {
    log(
      `  ${day.day}  ${day.vendor.padEnd(10)} ${String(day.calls).padStart(6)} calls`,
    );
  }
} finally {
  await context.close();
}
