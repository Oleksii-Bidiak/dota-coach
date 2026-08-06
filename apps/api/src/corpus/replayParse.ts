import { spawn } from "node:child_process";
import { readFile, rm } from "node:fs/promises";

import type {
  DerivedCreepDeath,
  DerivedOwnedUnit,
  DerivedPositionSample,
} from "@dotacoach/core";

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
/**
 * How many times to launch the parser before giving up on a `.dem`.
 *
 * Not tuning: Windows Application Control refuses a freshly linked binary
 * NON-DETERMINISTICALLY, and on 2026-08-06 it did so six times in a row
 * mid-run — exit `0xC0000142`, "the process could not start". Each refusal
 * threw away a fully downloaded replay, which on the operator's link is ten
 * minutes of transfer, while a second launch of the same command succeeds in
 * seconds.
 *
 * Retrying every failure rather than matching that exit code is deliberate:
 * the parse is deterministic, so a genuinely broken replay fails again the same
 * way and costs one extra spawn, whereas a table of Windows status codes is
 * knowledge this repo has no way to verify.
 */
const PARSER_ATTEMPTS = 3;

/**
 * Runs `attempt` up to `attempts` times, returning the first success and
 * rethrowing the last failure. Exported for its test: the branch that matters
 * cannot be reached with a real parser, because it only exists for a failure
 * the machine produces at random.
 */
export async function runWithRetries<T>(
  attempts: number,
  attempt: (index: number) => Promise<T>,
  log: (message: string) => void = () => {},
): Promise<T> {
  let last: unknown;
  for (let index = 1; index <= attempts; index += 1) {
    try {
      return await attempt(index);
    } catch (error) {
      last = error;
      if (index < attempts) {
        log(
          `parser attempt ${index}/${attempts} failed, retrying: ` +
            `${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }
  throw last;
}

export function createGoReplayParser(
  moduleDir: string,
  outPathFor: (demPath: string) => string,
  log: (message: string) => void = () => {},
): ReplayParser {
  return {
    async parse(demPath) {
      const positionsPath = outPathFor(demPath);
      const creepsPath = `${positionsPath}.creeps`;
      try {
        const markers = await runWithRetries(
          PARSER_ATTEMPTS,
          () =>
            runParser(moduleDir, [
              demPath,
              "--out",
              positionsPath,
              "--creeps-out",
              creepsPath,
            ]),
          log,
        );
        // Named rather than a bare array so the row can grow the 🔴 streams
        // (creep waves, camps, fog) without a migration reshaping what is
        // already stored.
        const positions = await readJsonl<DerivedPositionSample>(positionsPath);
        // Spread rather than assigned so a parser that predates the census
        // stores no key at all, which is the difference between "nobody
        // looked" and "nobody owned anything".
        const owned =
          markers.ownedUnits === undefined
            ? {}
            : { ownedUnits: markers.ownedUnits };
        // A withheld creep stream is a PARTIAL parse, not a failed one: the
        // positions are complete and are the reason the acquisition loop
        // exists, while the reason is stored so nobody has to re-derive it
        // from a replay that will not be there.
        return markers.creepDeathsUnavailable === undefined
          ? {
              positions,
              ...owned,
              creepDeaths: await readJsonl<DerivedCreepDeath>(creepsPath),
            }
          : {
              positions,
              ...owned,
              creepDeathsUnavailable: markers.creepDeathsUnavailable,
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

/**
 * Reads the parser's stdout markers.
 *
 * A malformed census THROWS rather than being dropped: the acquisition loop
 * records a failed parse and keeps the `.dem` for the next run, which is the
 * honest outcome — silently storing a match without a census would be
 * indistinguishable from a match parsed before the census existed.
 */
function readMarkers(stdout: string): ParserMarkers {
  const markers: ParserMarkers = {};
  for (const line of stdout.split("\n")) {
    if (line.startsWith(CREEP_DEATHS_UNAVAILABLE_PREFIX)) {
      markers.creepDeathsUnavailable = line
        .slice(CREEP_DEATHS_UNAVAILABLE_PREFIX.length)
        .trim();
    } else if (line.startsWith(OWNED_UNITS_PREFIX)) {
      markers.ownedUnits = JSON.parse(
        line.slice(OWNED_UNITS_PREFIX.length),
      ) as DerivedOwnedUnit[];
    }
  }
  return markers;
}

async function readJsonl<T>(path: string): Promise<T[]> {
  const text = await readFile(path, "utf8");
  return text
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T);
}

/**
 * The parser's marker for "positions are sound, creep deaths could not be
 * attributed", on stdout with exit code 0.
 *
 * An exit code would be the obvious protocol and it does not survive: `go run`
 * does not propagate the child's code, exiting 1 for any non-zero child and
 * printing "exit status N" to its own stderr (measured 2026-08-05, after
 * shipping exactly that and watching it read as a plain failure). Stdout passes
 * through untouched, so the marker lives there.
 */
const CREEP_DEATHS_UNAVAILABLE_PREFIX = "creep-deaths-unavailable: ";

/**
 * The ownership census, on the same channel and for the same reason — one JSON
 * array on one line. It is emitted even when the creep stream is withheld,
 * because that is the case where it explains the most.
 */
const OWNED_UNITS_PREFIX = "owned-units: ";

interface ParserMarkers {
  /** Present only when the parser withheld the creep stream, and says why. */
  creepDeathsUnavailable?: string;
  /** Absent when the parser predates the census; `[]` when nobody owned one. */
  ownedUnits?: DerivedOwnedUnit[];
}

/** Resolves with whatever the parser said on stdout beyond its two files. */
function runParser(
  moduleDir: string,
  parserArgs: string[],
): Promise<ParserMarkers> {
  return new Promise((resolve, reject) => {
    const child = spawn("go", ["run", "./cmd/replay-parser", ...parserArgs], {
      cwd: moduleDir,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stderr = "";
    let stdout = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => (stderr += chunk));
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => (stdout += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        try {
          resolve(readMarkers(stdout));
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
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
