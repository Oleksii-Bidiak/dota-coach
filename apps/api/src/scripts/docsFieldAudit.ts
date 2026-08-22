import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * ```
 * pnpm docs:field-audit
 * ```
 *
 * Checks every replay-field claim in `docs/` against
 * `docs/generated/replay-schema.json`. **0 vendor calls**, reads two things off
 * disk.
 *
 * **Why this exists as a command and not as a habit.** CLAUDE.md now carries the
 * rule «нема в дампі = не існує», and a rule with nothing to enforce it is the
 * mistake `.claude/rules/frontend.md` documents about itself: the colour rule
 * was true for a month, broken in a dozen places, and only became real when
 * `designTokens.test.ts` could fail. This is that test for field names.
 *
 * It audits only the UNAMBIGUOUS claims — `m_*` entity properties and
 * `DOTA_COMBATLOG_*` types. Wire field names in snake_case are deliberately out
 * of scope: our own column and property names share that shape, so including
 * them would drown a real finding in our own vocabulary. A narrow check that
 * fires honestly beats a broad one nobody trusts.
 */
const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");
const dumpPath = join(repoRoot, "docs/generated/replay-schema.json");

/**
 * Names that are absent from the dump and correctly so — a doc naming a field
 * the game USED to network is history, not a defect, and ADRs are append-only
 * by design. Each entry states what makes it historical, because an allowlist
 * without reasons is how a real miss gets hidden in one.
 */
const HISTORICAL: Record<string, string> = {
  m_fGameTime:
    "Valve stopped networking it; verified with --dump-clock and handled by " +
    "the candidate-path probe in internal/parse/positions.go",
};

/**
 * Names a doc spells in order to say they do NOT exist — a different claim from
 * HISTORICAL above, and it needs its own home rather than a borrowed one.
 *
 * «Нема в дампі = не існує» is only a checkable rule if a doc is allowed to
 * write down WHICH name it checked and found missing. Without this category the
 * audit gives a doc two bad options: fail the gate for telling the truth, or
 * hide inside HISTORICAL under a reason that is false. The map's own comment
 * above says why the second is worse.
 *
 * **Entries here are falsifiable, unlike an ordinary allowlist.** The check
 * below FAILS if the dump ever starts carrying one of these names, because at
 * that moment the doc's negative claim has become wrong and silence is exactly
 * the failure this file exists to prevent.
 */
const ABSENT_BY_RECORD: Record<string, string> = {
  m_hAbilities:
    "does not exist on any class; named in REPLAY-INVENTORY.md precisely to " +
    "record that, because two Phase 1.1 planning documents looked for it " +
    "before m_vecAbilities was found. Re-verified 2026-08-22: grep -c returns 0",
};

if (!existsSync(dumpPath)) {
  console.error(
    `${dumpPath} is missing — run \`pnpm replay:schema-dump\` first.`,
  );
  process.exit(1);
}

type Dump = {
  combatLog: Record<string, unknown>;
  entities: Record<string, { keys: Record<string, string> }>;
};
const dump = JSON.parse(readFileSync(dumpPath, "utf8")) as Dump;

const properties = new Set<string>();
for (const entityClass of Object.values(dump.entities)) {
  for (const key of Object.keys(entityClass.keys)) {
    // Keys arrive as paths (`m_vecDataTeam.0000.m_iGoldLostToDeath`), so every
    // `m_` segment counts as present — a doc naming the leaf is not wrong.
    for (const segment of key.split(".")) {
      if (segment.startsWith("m_")) properties.add(segment);
    }
  }
}
const types = new Set(Object.keys(dump.combatLog));

// The falsifiable half of ABSENT_BY_RECORD: a name recorded as absent that the
// dump now CARRIES makes a doc's negative claim false, and the whole point of
// this script is that such a thing never passes quietly.
const resurrected = Object.keys(ABSENT_BY_RECORD).filter((name) =>
  properties.has(name),
);
if (resurrected.length > 0) {
  console.error(
    `\nABSENT_BY_RECORD names the dump NOW CARRIES: ${resurrected.join(", ")}` +
      "\nA doc says these do not exist and the dump disagrees. Fix the doc " +
      "and drop the entry — do not widen the allowlist.",
  );
  process.exit(1);
}

const docFiles: string[] = [];
for (const dir of ["docs", "docs/specs", "docs/adr"]) {
  for (const name of readdirSync(join(repoRoot, dir))) {
    if (name.endsWith(".md")) docFiles.push(`${dir}/${name}`);
  }
}

const findings = new Map<string, Set<string>>();
let claims = 0;
for (const relative of docFiles) {
  const text = readFileSync(join(repoRoot, relative), "utf8");
  for (const match of text.matchAll(/`([^`\n]+)`/g)) {
    const name = match[1];
    // `noUncheckedIndexedAccess`: a group that did not participate is undefined.
    if (name === undefined) continue;
    const isProperty = /^m_[A-Za-z0-9_]+$/.test(name);
    const isType = /^DOTA_COMBATLOG_[A-Z_]+$/.test(name);
    if (!isProperty && !isType) continue;
    claims++;
    if (name in HISTORICAL || name in ABSENT_BY_RECORD) continue;
    if (isProperty ? properties.has(name) : types.has(name)) continue;
    const seen = findings.get(name) ?? new Set<string>();
    seen.add(relative);
    findings.set(name, seen);
  }
}

console.log(
  `${docFiles.length} docs, ${claims} replay-field claims, ` +
    `dump ${(dump as { source?: { replay?: string } }).source?.replay ?? "?"}`,
);
if (findings.size === 0) {
  console.log("No doc names a field the dump does not carry.");
  process.exit(0);
}
console.error(`\n${findings.size} name(s) not in the dump:`);
for (const [name, files] of [...findings].sort()) {
  console.error(`  ${name}\n      ${[...files].join(", ")}`);
}
console.error(
  "\nEither the dump is stale (re-run `pnpm replay:schema-dump`), or the doc " +
    "names a field that does not exist. A field the game USED to network goes " +
    "in HISTORICAL with its reason — never silently.",
);
process.exit(1);
