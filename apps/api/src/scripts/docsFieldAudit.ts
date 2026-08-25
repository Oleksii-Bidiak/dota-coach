import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  auditFieldClaims,
  collectClaims,
  formatAuditReport,
} from "../corpus/docsFieldClaims";
import type { ClaimPatterns, ExistenceLookup } from "../corpus/docsFieldClaims";
import { findInferredCitations } from "./inferredCitations";

/**
 * ```
 * pnpm docs:field-audit
 * ```
 *
 * Checks every replay-field claim in `docs/` against the accumulated
 * three-column inventory (D-01/D-02/D-06, ADR-0025) —
 * `docs/generated/replay-inventory-combatlog.json` for `DOTA_COMBATLOG_*`
 * types and `docs/generated/replay-inventory-entities.json` for `m_*`
 * properties. **0 vendor calls**, reads two things off disk. No longer reads
 * `docs/generated/replay-schema.json` — that one-replay dump is not this
 * gate's authority any more (`01.3-14-PLAN.md`).
 *
 * **Why this exists as a command and not as a habit.** CLAUDE.md's «Generated
 * facts are not written facts» rule needs a gate or it is the mistake
 * `.claude/rules/frontend.md` documents about itself: the colour rule was
 * true for a month, broken in a dozen places, and only became real when
 * `designTokens.test.ts` could fail. This is that test for field names.
 *
 * It audits only the UNAMBIGUOUS claims — `m_*` entity properties and
 * `DOTA_COMBATLOG_*` types. Wire field names in snake_case are deliberately out
 * of scope: our own column and property names share that shape, so including
 * them would drown a real finding in our own vocabulary. A narrow check that
 * fires honestly beats a broad one nobody trusts.
 *
 * **Three fatal failure modes.** (D-06) «Exists» means `declared OR
 * observed`: a doc may name a declared-but-never-observed combat-log type.
 * What it may NOT do is present that name as available without saying so —
 * a claim whose existence answer is `declaredOnly` and whose containing
 * block does not carry the literal `declared-only` is an AVAILABILITY
 * VIOLATION, printed under its own header and just as fatal as the
 * existence finding it sits beside. Entity PROPERTIES have no declared
 * column of their own (layer 2's `declared` is D-03's fixed string) and so
 * can never answer `declaredOnly` — the second failure mode is structurally
 * impossible for `m_*` names, by construction, not by omission. (SPEC-0090
 * §F, Plan 16) A THIRD mode: a name whose `docs/generated/replay-field-descriptions.json`
 * entry carries `provenance: "inferred"` — a reading no permitted input
 * backed — cited inside one of `inferredCitations.ts`'s five frozen
 * evidence positions is fatal too, printed under its own header. An
 * unverified reading may be MENTIONED anywhere in a doc; it may not be
 * LEANED ON in an evidence position. If the descriptions artifact does not
 * exist yet, this third check prints that it did NOT run and lets the rest
 * of the gate proceed — never a silent pass.
 *
 * **`apps/api/src/corpus/docsFieldClaims.ts` (D-06) owns the decision
 * logic** — this file stays the thin I/O shell: read the inventory, build
 * the `properties`/`types` existence lookups, read the three document
 * directories, call the module, print, exit. `HISTORICAL` and
 * `ABSENT_BY_RECORD` stay HERE — they are the record, and the record's home
 * is the file the rule names. `ABSENT_BY_RECORD`'s resurrection check now
 * consults the accumulated inventory rather than one replay, so it is
 * falsifiable against every replay this repo has ever merged; its skip
 * bypasses the EXISTENCE check only, never the availability check — a
 * recorded-absent name cited without the marker still fails the second
 * mode, or the 25 entries would become 25 exemptions from it.
 *
 * **`--root <dir>`.** With no flag this resolves the repo root exactly as
 * it always has, from `import.meta.url`. `pnpm docs:field-audit` passes no
 * flag. The seam exists so `docsFieldAudit.test.ts` can point this same
 * script at a throwaway fixture tree — a gate nobody has WATCHED fail is a
 * gate nobody knows works — and the resolved root prints on every run, flag
 * or no flag, so a fixture run can never be mistaken for a repo run.
 */
const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { root: { type: "string" } },
});

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");

console.log(`root ${repoRoot}`);

const combatLogInventoryPath = join(
  repoRoot,
  "docs/generated/replay-inventory-combatlog.json",
);
const entityInventoryPath = join(
  repoRoot,
  "docs/generated/replay-inventory-entities.json",
);

/**
 * Names that are absent from the inventory and correctly so — a doc naming a
 * field the game USED to network is history, not a defect, and ADRs are
 * append-only by design. Each entry states what makes it historical, because
 * an allowlist without reasons is how a real miss gets hidden in one.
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
 * «Нема в інвентарі = не існує» is only a checkable rule if a doc is allowed
 * to write down WHICH name it checked and found missing. Without this
 * category the audit gives a doc two bad options: fail the gate for telling
 * the truth, or hide inside HISTORICAL under a reason that is false. The
 * map's own comment above says why the second is worse.
 *
 * **Entries here are falsifiable, unlike an ordinary allowlist.** The check
 * below FAILS if the accumulated inventory ever starts REPORTING one of
 * these names OBSERVED, because at that moment the doc's negative claim has
 * become wrong and silence is exactly the failure this file exists to
 * prevent. The skip these entries buy is narrower than it looks: it bypasses
 * the EXISTENCE check only. A recorded-absent `DOTA_COMBATLOG_*` name that
 * the inventory reports `declaredOnly` still needs the `declared-only`
 * marker wherever a doc cites it — see `auditFieldClaims`'s own doc comment
 * for why (D-06, `01.3-14-PLAN.md` Task 3 Part 3).
 */
/**
 * Shared reason for the 25 declared-but-unseen `DOTA_COMBATLOG_*` types below.
 * Every one of the 25 states the SAME two facts and nothing more, because
 * nothing more is known yet: declared by `CMsgDOTACombatLogEntry`'s
 * `DOTA_COMBATLOG_TYPES` enum in the pinned manta v1.5.0, and not observed on
 * the sample `docs/generated/replay-schema.json` was built from.
 */
const DECLARED_BUT_UNOBSERVED_REASON =
  "declared by CMsgDOTACombatLogEntry's DOTA_COMBATLOG_TYPES enum in the " +
  "pinned manta v1.5.0; not observed on the one-replay sample " +
  "docs/generated/replay-schema.json was built from (source.replay = " +
  "8916184747.dem.bz2, measured 2026-08-23: the proto declares 45 types, " +
  "the dump observed 20)";

/**
 * The one extra sentence carried by exactly two of the 25 — PHYSICAL_DAMAGE_PREVENTED
 * and SPELL_ABSORB — because they are declared MITIGATION-shaped event types.
 * REPLAY-INVENTORY.md's statement that no mitigation FIELD exists on a DAMAGE
 * entry stays true as written; the type-level question reopens, and is a
 * thing to measure (01.3 Plan 15), never a thing to assume — the same rule
 * that killed `is_target_hero`.
 */
const MITIGATION_SHAPED_ADDENDUM =
  " — a declared MITIGATION-shaped event type; the DAMAGE-entry statement " +
  "above stays true as written, but the type-level question reopens and is " +
  "a thing to measure, never a thing to assume";

const ABSENT_BY_RECORD: Record<string, string> = {
  m_hAbilities:
    "does not exist on any class; named in REPLAY-INVENTORY.md precisely to " +
    "record that, because two Phase 1.1 planning documents looked for it " +
    "before m_vecAbilities was found. Re-verified 2026-08-22: grep -c returns 0",

  // The 25 declared-but-never-observed combat-log TYPES (01.3-CONTEXT.md
  // D-17), transcribed verbatim from that list — never re-derived from
  // memory, per this repo's own "a name that sounds right and is not in the
  // proto is exactly the failure mode this phase exists to end".
  //
  // This is a PRE-INVENTORY record of "declared but not observed on the
  // sample we had", not a verdict. `docs/specs/0088-declared-but-unseen-verdicts.md`
  // (Plan 05) pre-registers the rule that classifies each one universal /
  // common / rare, and Plan 15's designed sample is what produces the
  // observation. When a type IS observed, the resurrection check above FAILS
  // and the entry is dropped in the SAME commit as the observation is
  // recorded — that failure is the mechanism working, not a bug to route
  // around.
  DOTA_COMBATLOG_LOCATION: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_NEUTRAL_CAMP_STACK: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_PICKUP_RUNE: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_REVEALED_INVISIBLE: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_HERO_SAVED: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_MANA_RESTORED: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_HERO_LEVELUP: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_BOTTLE_HEAL_ALLY: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_ENDGAME_STATS: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_INTERRUPT_CHANNEL: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_ALLIED_GOLD: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_AEGIS_TAKEN: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_MANA_DAMAGE: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED:
    DECLARED_BUT_UNOBSERVED_REASON + MITIGATION_SHAPED_ADDENDUM,
  DOTA_COMBATLOG_UNIT_SUMMONED: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_ATTACK_EVADE: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_TREE_CUT: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_SUCCESSFUL_SCAN: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_END_KILLSTREAK: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_BLOODSTONE_CHARGE: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_SPELL_ABSORB:
    DECLARED_BUT_UNOBSERVED_REASON + MITIGATION_SHAPED_ADDENDUM,
  DOTA_COMBATLOG_UNIT_TELEPORTED: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_KILL_EATER_EVENT: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_NEUTRAL_ITEM_EARNED: DECLARED_BUT_UNOBSERVED_REASON,
  DOTA_COMBATLOG_STAT_TRACKER_PLAYER: DECLARED_BUT_UNOBSERVED_REASON,
};

// No fallback to the old one-replay dump — a gate that silently downgrades
// its own evidence is the failure this phase is about (D-06, Task 3
// precondition). Each halt names the command that produces its artifact.
if (!existsSync(combatLogInventoryPath)) {
  console.error(
    `${combatLogInventoryPath} is missing — run ` +
      "`pnpm replay:reparse-local -- --census-only` (or `pnpm replay:inventory` " +
      "if the accumulated state already exists) first.",
  );
  process.exit(1);
}
if (!existsSync(entityInventoryPath)) {
  console.error(
    `${entityInventoryPath} is missing — run ` +
      "`pnpm replay:reparse-local -- --census-only` (or `pnpm replay:inventory` " +
      "if the accumulated state already exists) first.",
  );
  process.exit(1);
}

/**
 * Layer 1's own row shape (`apps/api/src/corpus/inventoryMerge.ts`
 * `renderCombatLogInventory`) — `declared` is a real boolean here (unlike
 * layer 2's fixed D-03 string), and `observed` is either `null` ("never
 * observed on any replay merged into this artifact") or a non-null object.
 * Read narrowly: this script asks only whether each column is present, and
 * types nothing it does not need.
 */
type CombatLogInventory = {
  types: Record<string, { declared: boolean; observed: unknown }>;
};
const combatLogInventory = JSON.parse(
  readFileSync(combatLogInventoryPath, "utf8"),
) as CombatLogInventory;

/**
 * Layer 2's own row shape (`renderEntityInventory`) — every class carries
 * `propertyNames`, the FULL set of property paths observed on it, regardless
 * of `signatureScope` (`namesOnly` classes carry names with no per-property
 * signature; `full` classes carry both). `distinctPropertyNames` in
 * `docs/generated/replay-inventory-index.json` is computed the same way
 * (`entityCountsOf` in `replayInventory.ts`) — reading only `classes[*].properties[*]`
 * keys would silently narrow the union to full-signature classes alone (12
 * of 1,013), dropping thousands of real, observed property names that live
 * ONLY on `namesOnly` classes and turning them into false "not in the
 * inventory" findings. `properties` itself is unread here for that reason.
 */
type EntityInventory = {
  classes: Record<string, { propertyNames: string[] }>;
};
const entityInventory = JSON.parse(
  readFileSync(entityInventoryPath, "utf8"),
) as EntityInventory;

const properties = new Set<string>();
for (const entityClass of Object.values(entityInventory.classes)) {
  for (const path of entityClass.propertyNames) {
    // Keys arrive as paths (`m_vecDataTeam.0000.m_iGoldLostToDeath`), so every
    // `m_` segment counts as present — a doc naming the leaf is not wrong.
    for (const segment of path.split(".")) {
      if (segment.startsWith("m_")) properties.add(segment);
    }
  }
}

const PATTERNS: ClaimPatterns = {
  property: /^m_[A-Za-z0-9_]+$/,
  type: /^DOTA_COMBATLOG_[A-Z_]+$/,
};

/**
 * `declared OR observed` (D-06). A combat-log TYPE row can answer all three
 * — `observed` when its `observed` column is not null (regardless of its
 * `declared` flag: D-02's never-erase rule means a type the pinned manta no
 * longer declares but the accumulated artifact once saw still answers
 * `observed`), `declaredOnly` when `declared` is true and `observed` is
 * null, `absent` when it has no row at all. An entity PROPERTY has no
 * declared arm — layer 2's `declared` is D-03's fixed string, not a
 * per-property column — so it can only ever answer `observed` or `absent`.
 */
const existence: ExistenceLookup = (name, kind) => {
  if (kind === "property") return properties.has(name) ? "observed" : "absent";
  const row = combatLogInventory.types[name];
  if (row === undefined) return "absent";
  if (row.observed !== null) return "observed";
  if (row.declared === true) return "declaredOnly";
  return "absent";
};

const docFiles: string[] = [];
for (const dir of ["docs", "docs/specs", "docs/adr"]) {
  for (const name of readdirSync(join(repoRoot, dir))) {
    if (name.endsWith(".md")) docFiles.push(`${dir}/${name}`);
  }
}

const sources = docFiles.map((relative) => ({
  path: relative,
  text: readFileSync(join(repoRoot, relative), "utf8"),
}));

const claims = collectClaims({ sources, patterns: PATTERNS });

const result = auditFieldClaims({
  claims,
  sourceCount: docFiles.length,
  patterns: PATTERNS,
  existence,
  historical: HISTORICAL,
  absentByRecord: ABSENT_BY_RECORD,
});

// The falsifiable half of ABSENT_BY_RECORD: a name recorded as absent that
// the inventory now reports OBSERVED makes a doc's negative claim false, and
// the whole point of this script is that such a thing never passes quietly.
// Printed and exited BEFORE the summary line, exactly as before this file
// read a different source, so the resurrection message is the only thing on
// the wire in this case.
if (result.resurrected.length > 0) {
  console.error(
    `\nABSENT_BY_RECORD names the inventory NOW REPORTS OBSERVED: ${result.resurrected.join(", ")}` +
      "\nA doc says these do not exist and the inventory disagrees. Fix the doc " +
      "and drop the entry — do not widen the allowlist.",
  );
  process.exit(1);
}

const lines = formatAuditReport(result, {
  sourceLabel:
    "inventory docs/generated/replay-inventory-{combatlog,entities}.json",
  root: repoRoot,
});

// Two independent fatal modes (D-06) — checked and exited separately so
// each keeps its own message rather than being folded into one combined
// halt. Availability first: passing off "declared" as "available" is the
// failure this phase widened existence to be able to catch at all.
if (result.violations.size > 0) {
  console.log(lines[0]);
  for (const line of lines.slice(1)) console.error(line);
  process.exit(1);
}
if (result.findings.size > 0) {
  console.log(lines[0]);
  for (const line of lines.slice(1)) console.error(line);
  process.exit(1);
}

// The THIRD fatal mode (SPEC-0090 §F, Plan 16 Task 4): an `inferred`
// description — a name no permitted input backed, carrying only a
// name-suggested reading — cited inside one of the five frozen evidence
// positions. Reuses the SAME `sources` this run already read (never a
// second directory walk) and the SAME two token regexes above. If the
// descriptions artifact does not exist yet, this check did NOT run — that
// is printed explicitly, never a silent pass, and the rest of the gate
// still proceeds.
const descriptionsPath = join(
  repoRoot,
  "docs/generated/replay-field-descriptions.json",
);
if (existsSync(descriptionsPath)) {
  type DescriptionsArtifact = {
    fields: Record<string, { provenance?: string }>;
  };
  const descriptions = JSON.parse(
    readFileSync(descriptionsPath, "utf8"),
  ) as DescriptionsArtifact;
  const inferredNames = new Set<string>();
  for (const [name, entry] of Object.entries(descriptions.fields)) {
    if (entry.provenance === "inferred") inferredNames.add(name);
  }

  const citationFindings = sources.flatMap((source) =>
    findInferredCitations(source.text, source.path, inferredNames),
  );

  if (citationFindings.length > 0) {
    console.error(
      `\n${citationFindings.length} inferred description(s) cited as evidence:`,
    );
    for (const finding of citationFindings) {
      console.error(
        `  ${finding.name}\n      ${finding.path} (${finding.position})`,
      );
    }
    console.error(
      "\nAn unverified reading may be MENTIONED in a doc — it may not be " +
        "LEANED ON as evidence. Fix: describe the field from one of SPEC-0090 " +
        "§A's four permitted inputs, or stop citing it in this position. Never " +
        "edit this gate.",
    );
    process.exit(1);
  }
} else {
  console.log(
    `\n${descriptionsPath} is missing — the inferred-citation check did NOT ` +
      "run. Run `pnpm replay:describe` first (SPEC-0090).",
  );
}

for (const line of lines) console.log(line);
process.exit(0);
