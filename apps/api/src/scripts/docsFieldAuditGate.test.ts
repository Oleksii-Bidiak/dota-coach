import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * SPEC-0090 §F, Plan 16 Task 4 — the half that WATCHES THE GATE FAIL.
 * "A gate nobody has WATCHED fail is a gate nobody knows works" (Plan 14's
 * own text, still true of the third mode this file adds). Spawns the REAL
 * `docsFieldAudit.ts` script against a fixture tree carrying an `inferred`
 * description cited inside an evidence position, and asserts BOTH the
 * non-zero exit code AND that the output names the doc and the name — then
 * moves the SAME citation out of every evidence position and asserts exit
 * zero on the SAME name, proving the check DISCRIMINATES rather than merely
 * fires.
 *
 * **Deviation from the plan's literal text (Rule 1 — plan-instrument,
 * recorded in this plan's SUMMARY):** the plan's action text asks for a NEW
 * "environment variable that overrides the repository ROOT for a spawned
 * process". Plan 14 (which post-dates this plan's authoring) already added
 * exactly that seam as the `--root <dir>` CLI flag, used by
 * `docsFieldAudit.test.ts`. Adding a SECOND, redundant root-override
 * mechanism would be the exact kind of un-narrowed seam SPEC-0090 §F warns
 * against ("no default scan directory changes... the seam cannot quietly
 * become a way to point the gate at nothing"). This file reuses `--root`
 * instead — the third assertion below (no `--root` flag) exercises the
 * SAME "seam is narrow, default stays real" property the plan's own text
 * asks for, through the mechanism that already exists.
 */
const here = dirname(fileURLToPath(import.meta.url));
const scriptPath = join(here, "docsFieldAudit.ts");
const testdataRoot = join(here, "../../testdata/docs-field-audit-gate");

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

describe("docsFieldAudit.ts — the third fatal mode (real process, watched to fail)", () => {
  it("a doc citing an inferred name inside an evidence position exits non-zero, naming the doc and the name", () => {
    const { status, output } = runAuditAt("inferred-in-evidence-position");
    expect(status).not.toBe(0);
    expect(output).toContain("inferred description(s) cited as evidence");
    expect(output).toContain("m_bFixtureFlag");
    expect(output).toContain("docs/specs/fixture.md");
    expect(output).toContain("## Acceptance criteria (testable)");
  });

  it("the SAME name in ordinary prose (outside every evidence position) exits zero — the check discriminates", () => {
    const { status, output } = runAuditAt("inferred-outside-evidence-position");
    expect(status).toBe(0);
    expect(output).not.toContain("inferred description(s) cited as evidence");
  });

  it("with no --root flag the default scan resolves the real repo root — the seam cannot point the gate at nothing", () => {
    const result = spawnSync(process.execPath, [tsxCliPath, scriptPath], {
      encoding: "utf8",
    });
    const output = `${result.stdout}\n${result.stderr}`;
    expect(output).toMatch(/^root /m);
    // The repo root three levels above apps/api/src/scripts — the same
    // default docsFieldAudit.test.ts's own equivalent assertion checks.
    expect(output).toContain(join(here, "../../../.."));
  });
});
