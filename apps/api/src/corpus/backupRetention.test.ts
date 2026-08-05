import { mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { BACKUP_KEEP, pruneBackups } from "./backupRetention";

async function fakeBackupsDir(names: string[]): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "dotacoach-backups-"));
  for (const name of names) {
    await writeFile(join(dir, name), name);
  }
  return dir;
}

const dump = (stamp: string): string => `dotacoach-${stamp}.sql.gz`;

describe("pruneBackups", () => {
  it("keeps the N most recent dumps and reports what it removed", async () => {
    const dir = await fakeBackupsDir([
      dump("2026-07-04T14-10-51"),
      dump("2026-07-13T10-10-41"),
      dump("2026-08-03T16-08-41"),
    ]);

    const pruned = await pruneBackups(dir, 2);

    expect(pruned.map((entry) => entry.name)).toEqual([
      dump("2026-07-04T14-10-51"),
    ]);
    expect(pruned[0]?.bytes).toBeGreaterThan(0);
    expect((await readdir(dir)).sort()).toEqual([
      dump("2026-07-13T10-10-41"),
      dump("2026-08-03T16-08-41"),
    ]);
  });

  it("removes nothing when the directory is already within the limit", async () => {
    const dir = await fakeBackupsDir([dump("2026-08-03T16-08-41")]);

    expect(await pruneBackups(dir, BACKUP_KEEP)).toEqual([]);
    expect(await readdir(dir)).toHaveLength(1);
  });

  it("orders by the timestamp in the NAME, not by the order readdir returns", async () => {
    // The dump written last is not necessarily the one listed last, and mtime
    // moves when a file is copied or restored. The name records when the dump
    // was TAKEN, which is the only thing "most recent" can honestly mean here.
    const dir = await fakeBackupsDir([
      dump("2026-08-03T16-08-41"),
      dump("2026-07-04T14-10-51"),
      dump("2026-07-29T17-04-06"),
    ]);

    const pruned = await pruneBackups(dir, 1);

    expect(pruned.map((entry) => entry.name)).toEqual([
      dump("2026-07-04T14-10-51"),
      dump("2026-07-29T17-04-06"),
    ]);
    expect(await readdir(dir)).toEqual([dump("2026-08-03T16-08-41")]);
  });

  it("leaves files that are not dumps alone", async () => {
    // A directory the operator put something into is not ours to tidy — and a
    // prune that deleted an unrelated file would be discovered exactly once.
    const dir = await fakeBackupsDir([
      dump("2026-07-04T14-10-51"),
      dump("2026-08-03T16-08-41"),
      "notes.md",
      "dotacoach-manual-copy.sql",
    ]);

    const pruned = await pruneBackups(dir, 1);

    expect(pruned.map((entry) => entry.name)).toEqual([
      dump("2026-07-04T14-10-51"),
    ]);
    expect((await readdir(dir)).sort()).toEqual([
      dump("2026-08-03T16-08-41"),
      "dotacoach-manual-copy.sql",
      "notes.md",
    ]);
  });
});
