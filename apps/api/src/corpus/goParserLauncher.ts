import { spawn, spawnSync, type ChildProcessByStdio } from "node:child_process";
import { join } from "node:path";
import type { Readable } from "node:stream";

/**
 * How the Go/manta replay-parser binary is launched — the ONE place that
 * decides which way, shared by every caller that needs to run it.
 *
 * The launch mode is a property of the MACHINE's current policy, not of any
 * one caller. This repo now has two callers that need the same answer
 * (`replayParse.ts`'s bulk acquisition loop and
 * `apps/api/src/scripts/replaySchemaDump.ts`'s census generator), and a third
 * copy of the decision is exactly how one of them ended up hardcoding a mode
 * that had already inverted once — `replaySchemaDump.ts` hardcoded `go run`
 * and cited this file for a claim this file no longer makes (D-11a). One
 * module, both callers import it.
 *
 * **Built binary first, `go run` as the fallback — and the choice is
 * MEASURED, not assumed** (2026-08-22, superseding the 2026-08-05 note
 * below).
 *
 * The 2026-08-05 reading was: Smart App Control refuses every freshly built
 * executable of this repo (13 CodeIntegrity 3077 blocks in one afternoon, both
 * drives, unaffected by renaming or waiting), while `go run` is not blocked —
 * so the parser was spawned through `go run`.
 *
 * **That inverted.** Measured 2026-08-22 on the same machine: `go run` is now
 * refused 16/16, at `fork/exec`, and moving the link target off `%TEMP%` does
 * not help — for `go run` the block is not path-dependent. A `go build`
 * binary, meanwhile, runs fine, from `D:\tmp` and from inside the module. So
 * SAC's verdict on this repo's executables is not stable across time, and any
 * code that hardcodes ONE launch mode is one policy refresh from a parser that
 * cannot start.
 *
 * Hence: build once, **smoke-test the result**, and fall back to `go run` when
 * the built binary will not exec. The smoke test is what makes this a
 * measurement — a clean link proves nothing, because the failure happens after
 * it. Neither mode is trusted on reputation; the one that runs is the one used.
 *
 * `go test` is a THIRD case with its own answer: its binaries are refused from
 * `%TEMP%` and allowed from a `D:` path, so `GOTMPDIR` fixes those where it
 * does nothing for `go run` (see `docs/RUNBOOK.md`).
 */

/**
 * How the parser process is started. Injected so the timeout and the marker
 * protocol can be tested at all: the real one needs the Go toolchain, a 56 MB
 * replay, and — for the branch that matters most — a parse that never ends.
 */
export type SpawnParser = (
  moduleDir: string,
  parserArgs: string[],
  // stdin is `ignore`d — the parser takes a path and reads a file, and giving
  // it a pipe nobody writes to is a handle waiting to be forgotten.
) => ChildProcessByStdio<null, Readable, Readable>;

/**
 * Where the built parser lands. Inside the module, on the same drive as the
 * repo, and gitignored — NOT `os.tmpdir()`, which is the one location the
 * blocking policy is known to treat differently (`go test` binaries are
 * refused from `%TEMP%` and allowed from a `D:` path, measured 2026-08-22).
 */
export const BUILT_PARSER_RELATIVE = join(".bin", "replay-parser.exe");

/**
 * Which launch mode works on THIS machine, decided once per process by
 * measurement rather than by assumption, then reused.
 *
 * `null` means "not yet decided". Deliberately process-scoped: the answer is a
 * property of the machine's current policy, and re-deciding it per replay
 * would pay a build per match on a loop whose whole point is bulk. Kept
 * module-private — every caller asks `spawnGoParser` to run the parser; none
 * of them gets to see or set which mode was chosen, so the
 * decide-once-per-process property survives however many callers this module
 * gains.
 */
let launchMode: "built" | "go-run" | null = null;

/**
 * The string the parser prints when asked how to be used. Proof that OUR
 * binary answered — the only thing a smoke test can honestly check.
 */
export const PARSER_USAGE_MARKER = "usage: replay-parser";

/**
 * Did the smoke run prove the built binary is allowed to execute?
 *
 * Pure, and split out from the spawning for one reason: this predicate is
 * where the mistake lives. The first version demanded `status === 0` — but
 * `--help` prints usage and exits **2**, so the check failed on a working
 * binary, every run silently fell back to `go run`, and the output was
 * indistinguishable from the policy still blocking. An exit code cannot
 * answer «were you allowed to run»; only output that could not exist unless
 * our code ran can.
 */
export function smokeRunProvesBinaryRuns(smoke: {
  error?: unknown;
  stdout?: string | null;
  stderr?: string | null;
}): boolean {
  if (smoke.error !== undefined) return false;
  return `${smoke.stdout ?? ""}${smoke.stderr ?? ""}`.includes(
    PARSER_USAGE_MARKER,
  );
}

/**
 * Build the parser and prove the result actually runs.
 *
 * The smoke test is the point: the failure mode is at `fork/exec`, AFTER a
 * clean link, so a successful build says nothing. Without running it, a
 * blocked binary would be discovered once per replay, mid-bulk-run.
 */
export function builtParserWorks(moduleDir: string): boolean {
  const built = spawnSync(
    "go",
    ["build", "-o", BUILT_PARSER_RELATIVE, "./cmd/replay-parser"],
    {
      cwd: moduleDir,
      stdio: "ignore",
    },
  );
  if (built.status !== 0) return false;
  return smokeRunProvesBinaryRuns(
    spawnSync(join(moduleDir, BUILT_PARSER_RELATIVE), ["--help"], {
      cwd: moduleDir,
      encoding: "utf8",
    }),
  );
}

/**
 * Spawns the parser through whichever launch mode this process has measured
 * to work — decided once, on first call, and reused for every replay after.
 *
 * The two callers that need this today: `replayParse.ts`'s bulk acquisition
 * loop (which spawns the parser once per replay in a run that can cover
 * hundreds) and `replaySchemaDump.ts`'s census generator (a single spawn per
 * invocation). Both need the SAME measured answer, which is the whole reason
 * this function lives in its own module rather than inside either caller.
 */
export const spawnGoParser: SpawnParser = (moduleDir, parserArgs) => {
  launchMode ??= builtParserWorks(moduleDir) ? "built" : "go-run";
  return launchMode === "built"
    ? spawn(join(moduleDir, BUILT_PARSER_RELATIVE), parserArgs, {
        cwd: moduleDir,
        stdio: ["ignore", "pipe", "pipe"],
      })
    : spawn("go", ["run", "./cmd/replay-parser", ...parserArgs], {
        cwd: moduleDir,
        stdio: ["ignore", "pipe", "pipe"],
      });
};
