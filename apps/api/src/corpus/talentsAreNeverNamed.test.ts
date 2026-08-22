import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * **Talents, facets and ability classes may be MEASURED. They may never be
 * NAMED.** SPEC-0080 §D's naming precondition, as a test rather than as a
 * remembered rule — because a rule with nothing to fail is the mistake
 * `.claude/rules/frontend.md` records about its own colour rule, which was true
 * for a month and broken in a dozen places before anything could enforce it.
 *
 * Since 2026-08-22 the parser banks `m_iCurrentLevel`, `m_iCurrentXP`,
 * `m_iAbilityPoints` and `m_iHeroFacetKey` on every alive hero-second. Those are
 * COUNTS and KEYS. Nothing in this repo may turn one of them into «Ліга
 * Легенд: +25 до шкоди» or any other human-readable talent or facet name.
 *
 * **The four pieces of evidence the ban rests on**, each re-derived on
 * 2026-08-22 rather than quoted from memory:
 *
 * 1. **The datafeed carries no talents at all.** `data/mechanics-snapshot.json`
 *    at patch `7.41e` holds **734 abilities and ZERO entries whose name starts
 *    with `special_bonus_`**. ADR-0015 makes that feed the only sanctioned
 *    source of ability constants, so there is no sanctioned name to use.
 * 2. **The replay cannot say WHOSE talent a class is.** The twelve
 *    `CDOTA_Ability_Special_Bonus_*` classes in
 *    `docs/generated/replay-schema.json` are all GENERIC — `Armor_5`,
 *    `Attack_Damage_253`, `Attack_Speed_50`, `Attributes`, `Base`, `HP_175`,
 *    `HP_200`, `HP_300`, `HP_Regen_4`, `Magic_Resistance_15`,
 *    `Movement_Speed_15`, `Spell_Lifesteal_8`. Not one is hero-specific, so the
 *    class name identifies an EFFECT SIZE and never a hero's talent.
 * 3. **A hand-written table is banned three times over**: D-17, SPEC-0035 (whose
 *    own verdict was that the gate FAILS — 0 of 90 judged ids cleared
 *    classification — and the ban on `npcId` as identity stays) and ADR-0015.
 * 4. **The same route was already rejected one field over.** `items.go:24-33`
 *    refuses to emit the combat log's item `value` as an identity, because
 *    replay index 43 is `item_branches` where STRATZ 43 is the sentry ward.
 *    Reading a facet key or a talent index as a name is that mistake again.
 *
 * **What the ban does NOT forbid, and this half matters as much.** Measuring is
 * the whole point: «ти протримав вільне очко таланту 4 хвилини» is a lesson
 * that needs no talent name, and it is the founder's own accepted example
 * (2026-08-22, «так, прийнятно», recorded in SPEC-0080 § The freeze). A count
 * of unspent points, a level, and a facet key held as opaque digits are all
 * permitted and all banked today.
 *
 * **The condition under which this ban LIFTS**, stated so the file does not
 * read as permanent by default:
 *
 * - a future `data/mechanics-snapshot.json` carries `special_bonus_*` entries —
 *   re-check with the count in the first test below, never with a table typed
 *   by hand; **or**
 * - a measured correspondence of the kind `01.1-04-PLAN.md` established for
 *   items, where Valve's OWN `EntityNames` string table supplied the
 *   class→key mapping ADR-0015 bans hand-writing, and the mapping was verified
 *   against cases a hand-written table would have got wrong.
 *
 * Either way the lift is a MEASUREMENT landing in `docs/DATA-VERDICTS.md`, and
 * this file is deleted in that same commit by somebody who has read the number.
 *
 * **The scan is over production source only** (`.test.ts` excluded), which is
 * the same scope `goldLostHasNoConsumer.test.ts` and
 * `resourceSampleHasNoConsumer.test.ts` take, and for the same reason: this pin
 * is about what a READER can be shown, and a fixture cannot reach a reader.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../..");

/** Every production source tree a name could reach a reader from. */
const SOURCE_TREES = [
  "packages/core/src",
  "apps/api/src",
  "apps/web/src",
  "packages/ui/src",
] as const;

/**
 * The user-facing string catalogues, scanned separately by the second negative:
 * a name that reaches a reader does so through one of these or through a rule's
 * own content.
 */
const STRING_CATALOGUES = [
  "packages/core/src/i18n",
  "packages/core/src/analysis/lessons/episode-rules",
  "packages/core/src/analysis/lessons/matchup-cards",
] as const;

function sourcesUnder(dir: string): { file: string; source: string }[] {
  const found: { file: string; source: string }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...sourcesUnder(path));
      continue;
    }
    if (!entry.name.endsWith(".ts") && !entry.name.endsWith(".tsx")) continue;
    if (entry.name.endsWith(".test.ts") || entry.name.endsWith(".test.tsx"))
      continue;
    found.push({ file: path, source: readFileSync(path, "utf8") });
  }
  return found;
}

/**
 * Comments OUT before anything is matched, so a header paragraph explaining the
 * rule cannot invalidate the rule it explains — the failure mode this whole
 * file would otherwise walk straight into, since the doc comment above names
 * every token the scans below look for.
 */
export function withoutComments(source: string): string {
  return source
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    .replaceAll(/^[^\n"'`]*\/\/.*$/gm, "");
}

/**
 * The SHAPE of a mapping table, never the bare token. `special_bonus_` written
 * in a string that is compared, logged or banked is fine; `special_bonus_x:
 * "Некерована лють"` is the thing being banned, and the difference is the
 * colon.
 */
const NAMING_TABLE_SHAPES: { pattern: RegExp; what: string }[] = [
  {
    // `special_bonus_foo: "…"` / `"special_bonus_foo": "…"` — an object key.
    pattern: /["']?special_bonus_[a-z0-9_]*["']?\s*:\s*["'`]/i,
    what: "a special_bonus_* identifier used as a key mapping to a string",
  },
  {
    // `.set("special_bonus_foo", "…")` / `["special_bonus_foo"] = "…"`.
    pattern:
      /(?:\.set\(\s*["']special_bonus_[a-z0-9_]*["']\s*,\s*["'`])|(?:\[\s*["']special_bonus_[a-z0-9_]*["']\s*\]\s*=\s*["'`])/i,
    what: "a special_bonus_* identifier written into a Map or index assignment holding a string",
  },
  {
    // `CDOTA_Ability_Special_Bonus_HP_175: "…"` — the class name as a key.
    pattern: /["']?CDOTA_Ability_Special_Bonus_[A-Za-z0-9_]*["']?\s*:\s*["'`]/i,
    what: "a CDOTA_Ability_Special_Bonus_* class name used as a key mapping to a string",
  },
  {
    // A talent/facet-named catalogue: `talentNames = {`, `FACET_NAMES: Record<`.
    pattern:
      /\b(?:const|let|var|readonly)?\s*[A-Za-z_]*(?:TALENT|Talent|talent|FACET|Facet|facet)[A-Za-z_]*(?:NAME|Name|LABEL|Label|TITLE|Title|TEXT|Text)[A-Za-z_]*\s*(?::[^=\n]*)?=\s*[{[]/,
    what: "a catalogue variable whose name pairs talent/facet with name/label/title/text",
  },
  {
    // A long numeric key mapping to a string — the facet-key-to-name shape.
    // `m_iHeroFacetKey` values are 11-12 digits (60129542144…528280977408).
    pattern: /["']?\d{9,}["']?\s*:\s*["'`]/,
    what: "a long numeric key (the shape of a facet key) mapping to a string",
  },
];

/** Every banned shape this source carries, with the shape named. */
export function namingTableOffences(source: string): string[] {
  const code = withoutComments(source);
  return NAMING_TABLE_SHAPES.filter(({ pattern }) => pattern.test(code)).map(
    ({ what }) => what,
  );
}

describe("talents, facets and ability classes", () => {
  it("are never mapped to a human-readable name in any production source", () => {
    const offenders = SOURCE_TREES.flatMap((tree) =>
      sourcesUnder(join(repoRoot, tree)).flatMap(({ file, source }) =>
        namingTableOffences(source).map(
          (what) => `${file.slice(repoRoot.length + 1)}: ${what}`,
        ),
      ),
    );

    expect(
      offenders,
      "the datafeed at 7.41e holds 734 abilities and ZERO special_bonus_* " +
        "entries, and the dump's twelve Special_Bonus classes are all generic " +
        "— so any table here was typed by hand, which D-17, SPEC-0035 and " +
        "ADR-0015 all ban. Measure the point, never name it.",
    ).toEqual([]);
  });

  it("are never named in a user-facing string catalogue", () => {
    // The narrower, sharper scan: a name that reaches a READER does so through
    // the i18n trees or through a rule's own shipped content. A catalogue is
    // where a hand-written table is most tempting and least visible, because it
    // looks like translation rather than like a claim about the game.
    const offenders = STRING_CATALOGUES.flatMap((tree) =>
      sourcesUnder(join(repoRoot, tree)).flatMap(({ file, source }) => {
        const code = withoutComments(source);
        const found = namingTableOffences(source);
        // Plus the catalogue-specific one: a Ukrainian or English talent/facet
        // label sitting next to the token that would have produced it.
        if (/\bfacetKey\b/.test(code) && /["'`][^"'`\n]{4,}["'`]/.test(code))
          found.push("a facet key read inside a string catalogue");
        return found.map(
          (what) => `${file.slice(repoRoot.length + 1)}: ${what}`,
        );
      }),
    );

    expect(
      offenders,
      "a talent or facet name in a string catalogue is a claim about the game " +
        "wearing the clothes of a translation",
    ).toEqual([]);
  });

  it("has scans that actually fire — the anti-vacuity half", () => {
    // Both negatives above pass trivially against a misspelled needle, a
    // renamed directory, or a regex that matches nothing. This is the one place
    // the machinery must be shown to WORK, and it is why the detector is
    // exported rather than inlined.

    // (a) Every banned shape is detected when it is really present.
    const offending = [
      `const names = { special_bonus_hp_175: "Ліга Легенд" };`,
      `const m = new Map(); m.set("special_bonus_armor_5", "+5 броні");`,
      `const byClass = { CDOTA_Ability_Special_Bonus_HP_175: "+175 HP" };`,
      `const talentLabels = { a: "x" };`,
      `const facets = { "60129542144": "Вогняний" };`,
    ];
    for (const source of offending) {
      expect(
        namingTableOffences(source),
        `this source should have been flagged: ${source}`,
      ).not.toEqual([]);
    }
    // One offence per shape, so a single greedy regex cannot be masking the
    // other four.
    expect(offending.length).toBe(NAMING_TABLE_SHAPES.length);

    // (b) A COMMENT naming the same tokens is not an offence — otherwise this
    // file's own header would fail the rule it documents.
    expect(
      namingTableOffences(
        `// special_bonus_hp_175: "never do this"\n/* CDOTA_Ability_Special_Bonus_HP_175: "nor this" */\nconst x = 1;`,
      ),
    ).toEqual([]);

    // (c) The tokens the negatives hunt for DO appear somewhere legitimate, so
    // a rename that made the scans vacuous fails here instead of passing
    // everywhere. The parser's own field read is the anchor.
    const positions = readFileSync(
      join(repoRoot, "services/replay-parser/internal/parse/positions.go"),
      "utf8",
    );
    const resources = readFileSync(
      join(repoRoot, "services/replay-parser/internal/parse/resources.go"),
      "utf8",
    );
    expect(positions).toContain("m_iHeroFacetKey");
    expect(positions).toContain("m_iAbilityPoints");
    expect(resources).toContain("FacetKey");
    // The HERO's spelling, not the ability entity's. `positions.go` is kept
    // grep-clean of the `m_n` spelling ON PURPOSE — the full warning naming
    // both lives in `resources.go`, so that this assertion means «the parser
    // does not read the wrong property» rather than «nobody mentioned it».
    expect(positions).not.toContain("m_nHeroFacetKey");
    expect(resources).toContain("m_nHeroFacetKey");
    // And this file names the token it bans, which is the fourth way a
    // misspelling would otherwise hide.
    expect(readFileSync(fileURLToPath(import.meta.url), "utf8")).toContain(
      "special_bonus_",
    );

    // (d) Every scanned directory is non-empty. A renamed or moved tree would
    // make both negatives above scan nothing and pass in silence, which is the
    // single most likely way this pin rots.
    //
    // Two different bars, because the directories are two different sizes and
    // one number for both would be a lie in one direction: the four source
    // trees are whole applications, while a string catalogue is a small
    // purpose-built directory — `episode-rules` is ONE production file beside
    // its test, and demanding four of it would fail on a true repo.
    for (const tree of SOURCE_TREES) {
      expect(
        sourcesUnder(join(repoRoot, tree)).length,
        `${tree} scanned almost nothing — the pin is vacuous`,
      ).toBeGreaterThan(5);
    }
    for (const tree of STRING_CATALOGUES) {
      expect(
        sourcesUnder(join(repoRoot, tree)).length,
        `${tree} scanned no sources — the pin is vacuous`,
      ).toBeGreaterThan(0);
    }
  });
});
