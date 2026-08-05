import { spawn } from "node:child_process";
import { readFile, rm } from "node:fs/promises";

import type { DerivedCreepDeath, DerivedPositionSample } from "@dotacoach/core";

/**
 * Running the Go/manta parser over one `.dem` (SPEC-0037 §C, ADR-0016).
 *
 * A port rather than a direct spawn so the acquisition loop is testable
 * without a 56 MB replay and a compiled binary — the branch that matters most
 * there (a parse that throws must still delete the file) is precisely the one
 * that is impossible to exercise with a real parser that works.
 *
 * **Invoked through `go run`, not as a built binary** (2026-08-05). Windows 11
 * Smart App Control is in ENFORCEMENT on the operator machine
 * (`VerifiedAndReputablePolicyState = 1`) and refuses every freshly built
 * executable of this repo: 13 CodeIntegrity 3077 blocks in one afternoon, on
 * both drives, unaffected by renaming (same hash) or by waiting. Signing does
 * not help — SAC judges reputation, not the presence of a signature, and its
 * policy is Microsoft's own with no room for our signer. `go run` is not
 * blocked, measured over repeated runs, and costs **0.23 s** per match against
 * a 56 MB download, so the parser is spawned that way and the machine keeps a
 * protection that can only be switched off one-way.
 */

export interface ReplayParser {
  /** Derived output for one replay. Throws when the parse fails. */
  parse(demPath: string): Promise<unknown>;
}

/**
 * @param moduleDir the `services/replay-parser` directory — `go run` resolves
 *   its package path against the working directory.
 */
export function createGoReplayParser(
  moduleDir: string,
  outPathFor: (demPath: string) => string,
): ReplayParser {
  return {
    async parse(demPath) {
      const positionsPath = outPathFor(demPath);
      const creepsPath = `${positionsPath}.creeps`;
      try {
        await runParser(moduleDir, [
          demPath,
          "--out",
          positionsPath,
          "--creeps-out",
          creepsPath,
        ]);
        return {
          // Named rather than a bare array so the row can grow the 🔴 streams
          // (creep waves, camps, fog) without a migration reshaping what is
          // already stored.
          positions: await readJsonl<DerivedPositionSample>(positionsPath),
          creepDeaths: await readJsonl<DerivedCreepDeath>(creepsPath),
        };
      } finally {
        // The intermediate JSONL is as transient as the `.dem` — nothing reads
        // either file after this line.
        await rm(positionsPath, { force: true });
        await rm(creepsPath, { force: true });
      }
    },
  };
}

async function readJsonl<T>(path: string): Promise<T[]> {
  const text = await readFile(path, "utf8");
  return text
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T);
}

function runParser(moduleDir: string, parserArgs: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("go", ["run", "./cmd/replay-parser", ...parserArgs], {
      cwd: moduleDir,
      stdio: ["ignore", "ignore", "pipe"],
    });
    let stderr = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(
        new Error(
          `replay-parser exited ${code}${stderr.trim() === "" ? "" : `: ${stderr.trim()}`}`,
        ),
      );
    });
  });
}
