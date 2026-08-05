import { readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";

/**
 * Backup retention (SPEC-0037 ⚠ Q4).
 *
 * `pnpm db:backup` writes a FULL gzipped dump every time and nothing pruned
 * them, which Q4's disk analysis identified as the real consumer — not the
 * replays. Today's history is 59 MB across 7 dumps, but the last two were
 * 21 MB and 36 MB as the corpus grew, and every dump from now on carries
 * `match_replay_derived` as well.
 */

/**
 * How many dumps survive a run.
 *
 * `db:backup` is a manual command taken before risky operations (the RUNBOOK
 * tells the operator to run one before the first real erasure), so what it is
 * worth is the last few states of the database, not an archive. Seven is about
 * a week of daily runs and — at the several-hundred-MB dumps Q4 projects once
 * the derived table is in — around 2 GB, a tenth of the 20 GB budget, and
 * bounded instead of growing forever.
 */
export const BACKUP_KEEP = 7;

/** A dump file with the bytes it occupies. */
export interface PrunedBackup {
  name: string;
  bytes: number;
}

/**
 * Deletes all but the `keep` most recent dumps in `directory`, returning what
 * it removed, oldest first.
 *
 * Ordered by FILENAME, not by mtime: `dotacoach-2026-08-03T16-08-41.sql.gz`
 * carries an ISO timestamp that sorts lexicographically, and it records when
 * the dump was taken rather than when the file was last touched by a copy or a
 * restore. Files that do not match the pattern are left alone — a directory the
 * operator put something else in is not this function's to tidy.
 */
export async function pruneBackups(
  directory: string,
  keep: number = BACKUP_KEEP,
): Promise<PrunedBackup[]> {
  const dumps = (await readdir(directory))
    .filter((name) => /^dotacoach-.*\.sql\.gz$/.test(name))
    .sort();
  const doomed =
    keep >= dumps.length ? [] : dumps.slice(0, dumps.length - keep);

  const pruned: PrunedBackup[] = [];
  for (const name of doomed) {
    const path = join(directory, name);
    const { size } = await stat(path);
    await rm(path);
    pruned.push({ name, bytes: size });
  }
  return pruned;
}
