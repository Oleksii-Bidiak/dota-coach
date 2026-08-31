import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

/**
 * The write-path test for `pnpm replay:field-table` — spawns the REAL script
 * (mirrors `docsFieldAuditGate.test.ts`'s "watch the gate fail" pattern)
 * against a throwaway copy of a fixture tree via the `--root` seam, so
 * nothing here writes into the repo's own `docs/generated/`.
 */

const here = dirname(fileURLToPath(import.meta.url));
const scriptPath = join(here, "replayFieldTable.ts");
const fixtureSource = join(here, "../../testdata/replay-field-table/basic");

const require = createRequire(import.meta.url);
const tsxPackageJsonPath = require.resolve("tsx/package.json");
const tsxPackageJson = require(tsxPackageJsonPath) as { bin: string };
const tsxCliPath = join(dirname(tsxPackageJsonPath), tsxPackageJson.bin);

function run(
  root: string,
  extraArgs: string[] = [],
): { status: number | null; output: string } {
  const result = spawnSync(
    process.execPath,
    [tsxCliPath, scriptPath, "--root", root, ...extraArgs],
    { encoding: "utf8" },
  );
  return {
    status: result.status,
    output: `${result.stdout}\n${result.stderr}`,
  };
}

let tempRoot: string;

beforeEach(() => {
  tempRoot = mkdtempSync(join(tmpdir(), "replay-field-table-test-"));
  cpSync(fixtureSource, tempRoot, { recursive: true });
});

afterEach(() => {
  rmSync(tempRoot, { recursive: true, force: true });
});

describe("replayFieldTable.ts — write path", () => {
  it("writes docs/generated/replay-field-analysis.md with the required sections", () => {
    const { status, output } = run(tempRoot);
    expect(status).toBe(0);
    expect(output).toContain("wrote docs/generated/replay-field-analysis.md");

    const outputPath = join(
      tempRoot,
      "docs/generated/replay-field-analysis.md",
    );
    const content = readFileSync(outputPath, "utf8");
    expect(content).toContain("GENERATED");
    expect(content).toContain("## Summary");
    expect(content).toContain("## Fields");
    expect(content).toContain("## Undecidable");
    expect(content).toContain("fixture_field_a");
    expect(content).toContain("fixture_field_b");
    expect(content).toContain("m_fixtureProperty");
  });

  it("regenerating twice in a row produces byte-identical output", () => {
    const first = run(tempRoot);
    expect(first.status).toBe(0);
    const outputPath = join(
      tempRoot,
      "docs/generated/replay-field-analysis.md",
    );
    const firstContent = readFileSync(outputPath, "utf8");

    const second = run(tempRoot);
    expect(second.status).toBe(0);
    const secondContent = readFileSync(outputPath, "utf8");

    expect(secondContent).toEqual(firstContent);
  });

  it("--check exits 0 on a fresh generation", () => {
    const generate = run(tempRoot);
    expect(generate.status).toBe(0);

    const check = run(tempRoot, ["--check"]);
    expect(check.status).toBe(0);
    expect(check.output).toContain("is up to date");
  });

  it("--check exits non-zero after a hand edit, and 0 again once regenerated", () => {
    const generate = run(tempRoot);
    expect(generate.status).toBe(0);

    const outputPath = join(
      tempRoot,
      "docs/generated/replay-field-analysis.md",
    );
    const original = readFileSync(outputPath, "utf8");
    writeFileSync(
      outputPath,
      original.replace("## Summary", "## Summary (HAND-EDITED)"),
      "utf8",
    );

    const checkAfterEdit = run(tempRoot, ["--check"]);
    expect(checkAfterEdit.status).not.toBe(0);
    expect(checkAfterEdit.output).toContain("stale");

    const regenerate = run(tempRoot);
    expect(regenerate.status).toBe(0);
    const checkAfterRegenerate = run(tempRoot, ["--check"]);
    expect(checkAfterRegenerate.status).toBe(0);
  });

  it("--check fails loudly (not silently) when the output file does not exist yet", () => {
    const check = run(tempRoot, ["--check"]);
    expect(check.status).not.toBe(0);
    expect(check.output).toContain("does not exist yet");
  });
});
