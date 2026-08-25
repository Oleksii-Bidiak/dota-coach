import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Spawns the REAL `docsFieldAudit.ts` script — never re-implements its
 * behaviour — against a fixture tree under `apps/api/testdata/docs-field-audit/`.
 * "A gate nobody has WATCHED fail is a gate nobody knows works" (Plan 14's
 * own text): these assertions run the actual CLI process and read its real
 * exit code and real stdout/stderr, not a mocked call.
 *
 * Resolves `tsx`'s CLI entry via its own `package.json#bin` rather than
 * relying on a shell to find `pnpm`/`tsx` on PATH — avoids OS-specific
 * `.cmd`/shell-escaping differences between this repo's Windows dev machine
 * and its Ubuntu CI runner.
 */
const here = dirname(fileURLToPath(import.meta.url));
const scriptPath = join(here, "docsFieldAudit.ts");
const testdataRoot = join(here, "../../testdata/docs-field-audit");

const require = createRequire(import.meta.url);
const tsxPackageJsonPath = require.resolve("tsx/package.json");
const tsxPackageJson = require(tsxPackageJsonPath) as { bin: string };
const tsxCliPath = join(dirname(tsxPackageJsonPath), tsxPackageJson.bin);

function runAuditAt(fixtureName: string): {
  status: number | null;
  output: string;
} {
  const root = join(testdataRoot, fixtureName);
  const result = spawnSync(
    process.execPath,
    [tsxCliPath, scriptPath, "--root", root],
    { encoding: "utf8" },
  );
  return {
    status: result.status,
    output: `${result.stdout}\n${result.stderr}`,
  };
}

describe("docsFieldAudit.ts (real process)", () => {
  it("a clean tree exits 0", () => {
    const { status, output } = runAuditAt("clean");
    expect(status).toBe(0);
    expect(output).toContain("No doc names a field the dump does not carry.");
  });

  it("a tree whose doc names an invented m_* property exits 1 with the not-in-the-dump header naming that property", () => {
    const { status, output } = runAuditAt("invented-property");
    expect(status).toBe(1);
    expect(output).toContain("name(s) not in the dump:");
    expect(output).toContain("m_iInventedFieldXyz");
  });

  it("a tree whose inventory reports a resurrected ABSENT_BY_RECORD name exits 1 with the resurrection message", () => {
    const { status, output } = runAuditAt("resurrected");
    expect(status).toBe(1);
    expect(output).toContain(
      "ABSENT_BY_RECORD names the inventory NOW REPORTS OBSERVED",
    );
    expect(output).toContain("m_hAbilities");
  });

  it("--root with no flag resolves the repo root and prints it", () => {
    const result = spawnSync(process.execPath, [tsxCliPath, scriptPath], {
      encoding: "utf8",
    });
    const output = `${result.stdout}\n${result.stderr}`;
    expect(output).toMatch(/^root /m);
    // The repo root three levels above apps/api/src/scripts.
    expect(output).toContain(join(here, "../../../.."));
  });

  it("a tree citing a declared-only type WITHOUT the marker exits 1 and prints the availability header naming that type", () => {
    const { status, output } = runAuditAt("declared-only-unmarked");
    expect(status).toBe(1);
    expect(output).toContain("declared-only name(s) cited as available:");
    expect(output).toContain("DOTA_COMBATLOG_FIXTURE_ONLY");
    expect(output).not.toContain("name(s) not in the dump:");
  });

  it("the same tree WITH the marker in the same block exits 0", () => {
    const { status } = runAuditAt("declared-only-marked");
    expect(status).toBe(0);
  });

  it("an ABSENT_BY_RECORD name cited without the marker exits 1 — the skip bypasses existence only", () => {
    const { status, output } = runAuditAt("absent-by-record-unmarked");
    expect(status).toBe(1);
    expect(output).toContain("declared-only name(s) cited as available:");
    expect(output).toContain("DOTA_COMBATLOG_LOCATION");
    // Not a resurrection and not a "not in the dump" finding — this is
    // specifically the availability check firing on a recorded-absent name.
    expect(output).not.toContain("ABSENT_BY_RECORD names the inventory");
    expect(output).not.toContain("name(s) not in the dump:");
  });
});
