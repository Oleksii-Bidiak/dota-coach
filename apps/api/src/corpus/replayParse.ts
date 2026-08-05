import { spawn } from "node:child_process";
import { readFile, rm } from "node:fs/promises";

/**
 * Running the Go/manta parser over one `.dem` (SPEC-0037 §C, ADR-0016).
 *
 * A port rather than a direct spawn so the acquisition loop is testable
 * without a 56 MB replay and a compiled binary — the branch that matters most
 * there (a parse that throws must still delete the file) is precisely the one
 * that is impossible to exercise with a real parser that works.
 */

export interface ReplayParser {
  /** Derived output for one replay. Throws when the parse fails. */
  parse(demPath: string): Promise<unknown>;
}

/** One position sample: the parser's own JSONL line, unchanged. */
interface PositionSample {
  timeSeconds: number;
  heroId: number;
  x: number;
  y: number;
}

export function createGoReplayParser(
  binaryPath: string,
  outPathFor: (demPath: string) => string,
): ReplayParser {
  return {
    async parse(demPath) {
      const outPath = outPathFor(demPath);
      try {
        await runBinary(binaryPath, [demPath, "--out", outPath]);
        const lines = (await readFile(outPath, "utf8"))
          .split("\n")
          .filter((line) => line.trim().length > 0);
        return {
          // Named rather than a bare array so the row can grow the 🔴 streams
          // (creep waves, camps, fog) without a migration reshaping what is
          // already stored.
          positions: lines.map((line) => JSON.parse(line) as PositionSample),
        };
      } finally {
        // The intermediate JSONL is as transient as the `.dem` — ~1 MB per
        // match, and nothing reads it after this line.
        await rm(outPath, { force: true });
      }
    },
  };
}

function runBinary(binaryPath: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(binaryPath, args, {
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
