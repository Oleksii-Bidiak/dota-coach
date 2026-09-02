import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { sql } from "drizzle-orm";

import type { createDb } from "../db";
import type { DataConsumer } from "./dataBudget";

/**
 * Measurement half of the data budget (SPEC-0037 ⚠ Q4). Separated from
 * `dataBudget.ts` so the decision — refuse or not, and who to blame — stays
 * testable without a disk or a database.
 *
 * The three consumers are the ones ⚠ Q4 worked through against the founder's
 * 80 GB machine, kept in the spec's own order of danger.
 */

/** Bytes on disk under `path`, or 0 if it does not exist yet. */
export function directoryBytes(path: string): number {
  let total = 0;
  let entries;
  try {
    entries = readdirSync(path, { withFileTypes: true });
  } catch {
    // A missing directory is zero, not an error: `data/replays` does not exist
    // until the first download, and a budget check must not be the thing that
    // fails on a clean checkout.
    return 0;
  }
  for (const entry of entries) {
    const child = join(path, entry.name);
    if (entry.isDirectory()) {
      total += directoryBytes(child);
      continue;
    }
    try {
      total += statSync(child).size;
    } catch {
      // Raced with a delete — the acquisition loop removes `.dem` files while
      // this may be walking. A vanished file is genuinely zero bytes now.
    }
  }
  return total;
}

export async function measureDataUsage(
  db: ReturnType<typeof createDb>,
  paths: { repoRoot: string },
): Promise<DataConsumer[]> {
  const rows = await db.execute<{ bytes: string }>(
    sql`select pg_database_size(current_database())::text as bytes`,
  );
  const databaseBytes = Number(rows[0]?.bytes ?? 0);

  return [
    {
      name: "postgres (database)",
      bytes: databaseBytes,
      remedy:
        "the derived-replay table is the growth here; there is no safe prune, " +
        "so this one means the budget itself needs revisiting.",
    },
    {
      name: "backups/",
      bytes: directoryBytes(join(paths.repoRoot, "backups")),
      remedy:
        "`pnpm db:backup` writes a full dump every time — delete the old ones.",
    },
    {
      name: "data/",
      bytes: directoryBytes(join(paths.repoRoot, "data")),
      remedy:
        "`.dem` files live here. Since D-05 (2026-09-02) a SUCCESSFUL parse " +
        "PRESERVES its replay by default (`--no-preserve-dem` opts out); a " +
        "FAILED one keeps its replay too, so the next run retries it without " +
        "paying for the transfer again either way. A large `data/` is therefore " +
        "mostly the preserved corpus growing on purpose — `pnpm " +
        "replay:preserve-plan` prices it before a pass runs, and the run " +
        "summary's `kept on disk` (retained, not preserved) line is what " +
        "still flags a genuine parser failure.",
    },
  ];
}
