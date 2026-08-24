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
//
// Until this check, "carries" was read from `properties` alone — the
// entity-property set. A `DOTA_COMBATLOG_*` type entry filed here could
// reappear in `types` (the combat-log type set) with nothing failing: an
// `ABSENT_BY_RECORD` entry whose resurrection cannot be detected is an
// allowlist wearing a falsifiable name. Consulting both sets closes that
// asymmetry BEFORE the 25 declared-but-unseen types below are recorded —
// adding 25 entries to a check that only looked at `m_*` properties would be
// the silent weakening 01.3-CONTEXT.md D-24 forbids, performed on this
// phase's own gate.
const resurrected = Object.keys(ABSENT_BY_RECORD).filter(
  (name) => properties.has(name) || types.has(name),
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
