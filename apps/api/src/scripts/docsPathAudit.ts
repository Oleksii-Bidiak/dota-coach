import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * ```
 * pnpm docs:path-audit
 * ```
 *
 * Every source path a LIVING document cites must exist. **0 vendor calls.**
 *
 * **Why.** `pnpm docs:field-audit` settles whether a replay FIELD exists; this
 * settles whether a FILE does. The need was measured on 2026-08-20, the first
 * time `/gsd:map-codebase` ran here: its `CONCERNS.md` was substantively right
 * about the codebase and wrong about where the code lived — 14 invented paths,
 * including a `.go` file placed under `apps/api` and a service attributed to
 * `packages/core` when it lives in `apps/api`, which inverts an architecture
 * claim. Prose that is true with false coordinates is the dangerous kind: it
 * reads as evidence and sends the next session to a file that is not there.
 *
 * **Suffix matching, not exact.** A doc writing `internal/parse/positions.go`
 * is citing a path relative to its package root and is not wrong, so a citation
 * passes when any repo file ends with it. `apps/api/src/services/replayParse.go`
 * still fails, because no file ends with that suffix.
 *
 * **History is out of scope.** `docs/specs/`, `docs/adr/`, the BACKLOG and the
 * QUIZZES ledgers are append-only records: naming a file that was deliberately
 * deleted later (SPEC-0072 removed the freeze frames; SPEC-0051 removed IMP) is
 * correct history, and failing on it would teach people to stop writing paths.
 * Only documents that claim to describe the CURRENT tree are audited.
 */
const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");

/** Documents that describe the tree as it is now, and must therefore match it. */
const LIVING_DOCS = ["CLAUDE.md", "docs/ARCHITECTURE.md", "docs/REPLAY-INVENTORY.md"];
const LIVING_DIRS = [".planning/codebase"];

/**
 * Paths that intentionally do not exist. Each states why, because an allowlist
 * without reasons is where a real miss hides — the same rule the HISTORICAL
 * list in `docsFieldAudit.ts` follows.
 */
const PLACEHOLDERS: Record<string, string> = {
  "apps/api/src/corpus/newProbeService.ts": "STRUCTURE.md naming template",
  "apps/api/src/routes/newFeature.ts": "STRUCTURE.md naming template",
  "apps/api/src/scripts/newProbe.ts": "STRUCTURE.md naming template",
  "apps/api/src/services/newService.ts": "STRUCTURE.md naming template",
  "apps/api/src/stores/memoryNewStore.ts": "STRUCTURE.md naming template",
  "apps/api/src/stores/newStore.ts": "STRUCTURE.md naming template",
  "apps/api/src/stores/postgresNewStore.ts": "STRUCTURE.md naming template",
  "apps/web/src/pages/NewPage.tsx": "STRUCTURE.md naming template",
  "apps/web/src/surfaces/NewSurface.tsx": "STRUCTURE.md naming template",
  "packages/core/src/domain/newType.ts": "STRUCTURE.md naming template",
  "packages/ui/src/NewComponent.tsx": "STRUCTURE.md naming template",
  "docs/specs/SPEC-XXXX.md": "STRUCTURE.md naming template",
  "src/file.ts": "TESTING.md co-location example",
  "src/file.test.ts": "TESTING.md co-location example",
  "routes/x.ts": "ARCHITECTURE.md illustrative example",
  "routes/validation.ts": "ARCHITECTURE.md illustrative example",
};

// `git ls-files` rather than a walk: it already excludes node_modules, build
// output and everything else .gitignore covers, and it is one process.
const tracked = execFileSync("git", ["ls-files"], {
  cwd: repoRoot,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024,
})
  .split("\n")
  .filter((line) => line.length > 0);

const exact = new Set(tracked);
/** Every suffix a citation could legitimately use, e.g. `parse/positions.go`. */
const suffixes = new Set<string>();
for (const path of tracked) {
  const parts = path.split("/");
  for (let i = 0; i < parts.length; i++) suffixes.add(parts.slice(i).join("/"));
}

const documents: string[] = [];
for (const relative of LIVING_DOCS) {
  if (existsSync(join(repoRoot, relative))) documents.push(relative);
}
for (const directory of LIVING_DIRS) {
  const absolute = join(repoRoot, directory);
  if (!existsSync(absolute)) continue;
  for (const name of readdirSync(absolute)) {
    if (name.endsWith(".md")) documents.push(`${directory}/${name}`);
  }
}

const findings = new Map<string, Set<string>>();
let citations = 0;
for (const relative of documents) {
  const text = readFileSync(join(repoRoot, relative), "utf8");
  for (const match of text.matchAll(
    /`([A-Za-z0-9_./-]+\.(?:ts|tsx|go|sql|css|mjs|cjs))(?::[0-9][^`]*)?`/g,
  )) {
    const cited = match[1];
    if (cited === undefined || !cited.includes("/")) continue;
    citations++;
    if (cited in PLACEHOLDERS) continue;
    if (exact.has(cited) || suffixes.has(cited)) continue;
    // `existsSync` as well as the git index: a file created this session is not
    // tracked yet, and "exists on disk" is the claim being audited.
    if (existsSync(join(repoRoot, cited))) continue;
    const seen = findings.get(cited) ?? new Set<string>();
    seen.add(relative);
    findings.set(cited, seen);
  }
}

console.log(`${documents.length} living docs, ${citations} source-path citations`);
if (findings.size === 0) {
  console.log("Every cited path exists.");
  process.exit(0);
}
console.error(`\n${findings.size} path(s) that do not exist:`);
for (const [path, files] of [...findings].sort()) {
  console.error(`  ${path}\n      ${[...files].join(", ")}`);
}
console.error(
  "\nFix the coordinates, or — if the path is an intentional naming template — " +
    "add it to PLACEHOLDERS with its reason. Never silently.",
);
process.exit(1);
