import { readFileSync } from "node:fs";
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
 * Part B (added by the next task in this same plan) — no CALLER, anywhere
 * under `apps/api/src/corpus` or `apps/api/src/scripts`, has grown a second,
 * hand-written opinion about which mode to use. That caller set is DERIVED
 * from the directory rather than written down, the same technique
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
});
