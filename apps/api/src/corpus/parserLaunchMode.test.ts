import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { BUILT_PARSER_RELATIVE, PARSER_USAGE_MARKER } from "./goParserLauncher";

/**
 * «The parser chooses its launch mode by measurement» — this is that sentence
 * turned into a property a test can fail on.
 *
 * `apps/api/src/corpus/goParserLauncher.ts` decides once per process whether
 * to run a built binary or fall back to `go run`, and it decides by SMOKE-
 * TESTING the result rather than by belief — because Smart App Control's
 * verdict on this machine is not stable across time. It INVERTED once
 * already: on 2026-08-05 built binaries were refused and `go run` was fine;
 * measured again on 2026-08-22, exactly the reverse — `go run` refused
 * 16/16, at `fork/exec`, and a built binary running cleanly. Any code that
 * assumes one mode is one policy refresh away from a parser that cannot
 * start, which is precisely how `replaySchemaDump.ts` once hardcoded `go run`
 * and cited a claim `goParserLauncher.ts` no longer makes.
 *
 * Two independent properties are pinned here, for two independent reasons:
 *
 * Part A (this task) — the CHOOSER itself (`goParserLauncher.ts`, read-only
 * in this phase) still builds, still smoke-tests the built binary against
 * `PARSER_USAGE_MARKER` rather than trusting a clean link, still caches the
 * verdict privately, and exposes no way for a caller to force one.
 *
 * Part B — no CALLER, anywhere under `apps/api/src/corpus` or
 * `apps/api/src/scripts`, has grown a second, hand-written opinion about
 * which mode to use. That caller set — and the set of files that spawn the
 * Go toolchain directly instead of asking the chooser — is DERIVED from the
 * directory rather than written down, the same technique
 * `replayAcquisitionBoundary.test.ts` uses for HTTP routes: a rule that lives
 * only in a document is a rule that gets refactored away by someone who
 * never read it.
 */

const launcherPath = resolve(process.cwd(), "src/corpus/goParserLauncher.ts");
const launcherSource = readFileSync(launcherPath, "utf8");

describe("the parser launch mode", () => {
  describe("Part A — the chooser is intact (goParserLauncher.ts, read-only)", () => {
    it("reads the launcher source at all — a pin over nothing proves nothing", () => {
      expect(launcherSource.length).toBeGreaterThan(500);
      expect(launcherSource).toContain("export const spawnGoParser");
    });

    it("builds AND smoke-tests the built binary — a clean link alone is never trusted", () => {
      const builtParserWorksBody = launcherSource.slice(
        launcherSource.indexOf("export function builtParserWorks"),
        launcherSource.indexOf("export const spawnGoParser"),
      );
      expect(builtParserWorksBody).not.toBe("");
      // The build step.
      expect(builtParserWorksBody).toMatch(
        /spawnSync\(\s*"go",\s*\[\s*"build"/,
      );
      // A clean link is not the verdict — a failed build short-circuits...
      expect(builtParserWorksBody).toContain(
        "if (built.status !== 0) return false;",
      );
      // ...and a successful one is still routed through the smoke test.
      expect(builtParserWorksBody).toContain("smokeRunProvesBinaryRuns(");

      // The regression this pin exists to catch: `--help` exits non-zero, so
      // a bare status-code check rejects a perfectly working binary and
      // falls back forever, indistinguishable from the policy still
      // blocking. `builtParserWorks` must route through the predicate that
      // actually consults the marker, not merely call something named for it.
      const smokeRunBody = launcherSource.slice(
        launcherSource.indexOf("export function smokeRunProvesBinaryRuns"),
        launcherSource.indexOf("export function builtParserWorks"),
      );
      expect(smokeRunBody).toContain("PARSER_USAGE_MARKER");
    });

    it("resolves through builtParserWorks and caches the verdict on the module-private binding", () => {
      const spawnGoParserBody = launcherSource.slice(
        launcherSource.indexOf("export const spawnGoParser"),
      );
      expect(spawnGoParserBody).toContain(
        "launchMode ??= builtParserWorks(moduleDir)",
      );
    });

    it("keeps a fallback branch — a machine that refuses the built binary still gets a parser", () => {
      const spawnGoParserBody = launcherSource.slice(
        launcherSource.indexOf("export const spawnGoParser"),
      );
      expect(spawnGoParserBody).toContain('launchMode === "built"');
      expect(spawnGoParserBody).toMatch(/spawn\(\s*"go",\s*\[\s*"run"/);
    });

    it("exposes no exported launchMode binding and no setter/override reachable from outside", () => {
      // The cache exists (module-private)...
      expect(launcherSource).toContain("let launchMode:");
      // ...but nothing exports it, and nothing exports a way to set it. A
      // caller that can force the mode is a caller that can hardcode one at
      // a distance — the same defect wearing an argument.
      expect(launcherSource).not.toMatch(
        /export\s+(let|const|var)\s+launchMode\b/,
      );
      expect(launcherSource).not.toMatch(
        /export\s+function\s+\w*(?:set|Set|override|Override)\w*\s*\(/,
      );
    });

    it("PARSER_USAGE_MARKER and BUILT_PARSER_RELATIVE are the values every caller relies on", () => {
      expect(PARSER_USAGE_MARKER).toBe("usage: replay-parser");
      // Cross-platform: `join(".bin", "replay-parser.exe")` uses the host's
      // path separator, so only the leading segment is asserted.
      expect(BUILT_PARSER_RELATIVE.startsWith(".bin")).toBe(true);
    });
  });

  describe("Part B — no caller hardcodes a mode, and the debt is recorded honestly", () => {
    const corpusDir = resolve(process.cwd(), "src/corpus");
    const scriptsDir = resolve(process.cwd(), "src/scripts");
    const LAUNCHER_FILE = "goParserLauncher.ts";

    /**
     * Line-oriented, not a real parser — good enough because every doc
     * comment and prose aside in this codebase already puts `*` or `//` at
     * the start of its line. Without this, `goParserLauncher.ts`'s own
     * header (which discusses both launch modes at length) and the prose
     * several probes carry about which mode they use would turn this pin
     * into one that fires on EXPLANATION rather than on code — which would
     * teach the next author to delete the explanation, not the hardcoding.
     */
    function stripComments(source: string): string {
      return source.replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    }

    interface ScannedFile {
      /** e.g. `"corpus/replayParse.ts"` or `"scripts/goldEntryProbe.ts"`. */
      path: string;
      strippedSource: string;
    }

    function scanDirectory(dir: string, prefix: string): ScannedFile[] {
      return readdirSync(dir)
        .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
        .filter((file) => file !== LAUNCHER_FILE)
        .map((file) => ({
          path: `${prefix}/${file}`,
          strippedSource: stripComments(
            readFileSync(resolve(dir, file), "utf8"),
          ),
        }));
    }

    // WALKED, never written down: `01.4-RESEARCH.md` §5 names two callers
    // and the directory holds five, and this phase adds more `scripts/`
    // files after that research was written. A file this phase adds later
    // is read here without anyone remembering to add it.
    const allFiles: ScannedFile[] = [
      ...scanDirectory(corpusDir, "corpus"),
      ...scanDirectory(scriptsDir, "scripts"),
    ];

    /**
     * The launcher module, its exported spawn function, or the
     * `createGoReplayParser` factory (`replayParse.ts`) that wraps it for
     * `replayAcquire.ts` / `replayReparseLocal.ts`. A file naming any of
     * these is a caller that must not ALSO hold an opinion about which mode
     * to use.
     */
    const LAUNCHER_NAMES = [
      "goParserLauncher",
      "spawnGoParser",
      "createGoReplayParser",
    ];

    const callers = allFiles.filter(({ strippedSource }) =>
      LAUNCHER_NAMES.some((name) => strippedSource.includes(name)),
    );

    it("names every real caller — six today (replayParse, replayAcquire, replayReparseLocal, replayInventory, replaySchemaDump, entityCensusWiden — 01.7-04), not the two RESEARCH §5 named", () => {
      expect(callers.map((c) => c.path).sort()).toEqual(
        [
          "corpus/replayParse.ts",
          "scripts/entityCensusWiden.ts",
          "scripts/replayAcquire.ts",
          "scripts/replayInventory.ts",
          "scripts/replayReparseLocal.ts",
          "scripts/replaySchemaDump.ts",
        ].sort(),
      );
    });

    it("no caller hardcodes a launch mode as a string literal", () => {
      // Quoted, not bare: the launcher's own union type and cached values
      // are the only legitimate holders of these two literals. Bare "built"
      // would false-fire on ordinary English ("was the binary built before").
      const LAUNCH_MODE_LITERALS = ['"built"', '"go-run"'];
      const offenders = callers.flatMap(({ path, strippedSource }) =>
        LAUNCH_MODE_LITERALS.filter((mode) =>
          strippedSource.includes(mode),
        ).map((mode) => `${path} contains ${mode}`),
      );
      expect(offenders).toEqual([]);
    });

    /**
     * Pre-existing files that spawn the Go toolchain DIRECTLY, bypassing
     * `goParserLauncher.ts` entirely, found while grounding this plan and
     * NOT hidden. All three are one-off probes on closed routes, written
     * before the launcher existed, outside the acquisition and parse paths
     * criterion 3 names — and each carries its own comment stating the
     * PRE-INVERSION Smart App Control verdict as a standing fact:
     * `goldEntryProbe.ts:109-110`, `censusExclusionProbe.ts:231-233` and
     * `cooldownRefereeProbe.ts:255-257` all say, in effect, "go run, not a
     * built binary — Smart App Control refuses freshly built ones".
     *
     * That verdict has since INVERTED. `goParserLauncher.ts:28` measured, on
     * 2026-08-22, that `go run` is now refused 16/16, at `fork/exec`, on the
     * same machine — and all three of these probes spawn EXCLUSIVELY
     * through `go run`, with no fallback. So they may not run at all today.
     * That is recorded as the UNVERIFIED claim it is — nobody has run any of
     * the three since the inversion — in `docs/BACKLOG.md`, not asserted
     * here as fact.
     */
    const KNOWN_DIRECT_GO_SPAWNS = [
      "scripts/goldEntryProbe.ts",
      "scripts/censusExclusionProbe.ts",
      "scripts/cooldownRefereeProbe.ts",
    ];

    // A `spawn`/`spawnSync` call whose first argument is the toolchain
    // binary itself (`"go"`) or a command string beginning with it
    // (`` `go run ...` ``), allowing for the multi-line argument formatting
    // this repo uses between the call and its first argument.
    const DIRECT_GO_SPAWN_PATTERN = /\bspawn(?:Sync)?\(\s*(?:"go"|`go run\b)/;

    const directSpawnOffenders = allFiles
      .filter(({ strippedSource }) =>
        DIRECT_GO_SPAWN_PATTERN.test(strippedSource),
      )
      .map(({ path }) => path);

    it("no file outside the allowlist spawns the Go toolchain directly — EQUAL, not a subset", () => {
      // Equality, not `toContain`/subset: a NEW offender must go red, and so
      // must a FIXED one — an allowlist that silently accepts a repaired
      // file is an allowlist that has stopped meaning anything.
      expect([...directSpawnOffenders].sort()).toEqual(
        [...KNOWN_DIRECT_GO_SPAWNS].sort(),
      );
    });

    it("every allowlisted probe still exists on disk — the exemption cannot silently rot", () => {
      for (const relative of KNOWN_DIRECT_GO_SPAWNS) {
        expect(existsSync(resolve(process.cwd(), "src", relative))).toBe(true);
      }
    });

    it("reads enough files that this pin could actually fail — a renamed directory must not go quietly green", () => {
      // Without this, a moved/renamed `corpus/` or `scripts/` directory
      // would turn every assertion above into a vacuous truth over an empty
      // array — exactly what `replayAcquisitionBoundary.test.ts:131-135`
      // guards against, in its own words.
      expect(callers.length).toBeGreaterThanOrEqual(4);
      expect(allFiles.length).toBeGreaterThan(20);
    });
  });
});
