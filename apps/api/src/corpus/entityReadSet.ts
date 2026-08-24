/**
 * entityReadSet.ts — the entity `read` column, GENERATED out of the
 * parser's own source rather than remembered (Task 3, 01.3-11, D-01/D-16).
 *
 * A PURE module — no `node:fs`, no I/O, no globals, no DOM — exporting two
 * functions and their types. `apps/api/src/scripts/replayInventory.ts`
 * reads the parser's `.go` files and passes their SOURCE TEXT in; this
 * module only reasons about strings, which is what makes every behaviour
 * below testable without a fixture directory. Follows the purity register
 * `apps/api/src/corpus/streamManifest.ts` states for a module under this
 * directory: no `node:` imports, no drizzle, no DOM.
 *
 * ## Why generated, never hand-written
 *
 * ADR-0015 (`docs/adr/0015-*`) and `docs/specs/0035-npcid-probe.md` ban
 * hand-written class→name tables. A hand-written read set is the same
 * object with a different name, and it would go stale the first time a
 * plan in this phase adds a property — which Plan 04 already did with
 * `m_flPhysicalArmorValue` and `m_flMagicalResistanceValue`.
 *
 * ## Why exact matching, never substring
 *
 * `services/replay-parser/internal/parse/positions.go`'s `Dump` function
 * carries a `pending` map of NEEDLES — `m_cell`, `m_vec`, `m_lifeState`,
 * `m_h`, … — consumed by `strings.Contains` for a diagnostic print. Those
 * needles read NOTHING; they are the reason exact matching is a
 * requirement here and not a preference. Crediting them as reads would
 * mark hundreds of properties read and shrink the very gap this phase
 * exists to expose (`m_cell*`/`m_vec*` alone cover dozens of properties on
 * every positional class).
 *
 * ## The error direction — the honest half of a generated read set
 *
 * This matcher can understate what the parser reads: a property whose name
 * is assembled somewhere this scan cannot see (built from a variable
 * rather than a literal, for instance) would show as unread even though
 * the parser genuinely reads it. It can never overstate what is read,
 * because all three rules below are ANCHORED (`^...$`) rather than
 * substring tests — the `strings.Contains` shape `Dump`'s needle map uses
 * is exactly what this module refuses to reproduce. Therefore
 * `read: false` is a prompt to check by hand, never a proof of absence —
 * and `read: true` is reliable. This sentence travels with the artifact:
 * `apps/api/src/scripts/replayInventory.ts` copies it into the generated
 * file's `$comment`.
 */

/**
 * extractEntityPropertyLiterals scans Go source text for double-quoted
 * string literals whose content has KEY-PATH SHAPE — one or more
 * dot-separated segments, each either a Go identifier
 * (`[A-Za-z_][A-Za-z0-9_]*`) or a `printf` verb (`%d`, `%04d`, `%s`, …) —
 * and keeps only the literals carrying at least one segment that starts
 * with `m_`. Deduplicated and sorted, so two runs over the same source
 * produce the same list.
 *
 * This does not attempt to parse Go; a regular expression over the source
 * TEXT is the right tool for a scan this narrow, and its one limitation
 * (a literal built from concatenation or a variable is invisible to it)
 * is stated above rather than engineered around.
 */
export function extractEntityPropertyLiterals(goSource: string): string[] {
  const found = new Set<string>();
  for (const match of goSource.matchAll(STRING_LITERAL)) {
    // The capture group always exists on a match of STRING_LITERAL — the
    // `?? ""` is a type-level guard, not a real fallback (an empty literal
    // fails looksLikeKeyPath below and is excluded either way).
    const content = match[1] ?? "";
    if (looksLikeKeyPath(content) && hasMPrefixedSegment(content)) {
      found.add(content);
    }
  }
  return [...found].sort();
}

/**
 * isPropertyRead credits a census key path (`m_hItems.0007`,
 * `CBodyComponent.m_cellX`) against a set of literals extracted from the
 * parser's own source, under EXACTLY three rules, in this order and no
 * others. There is no fourth rule, and none of the three is a substring
 * test — see the module header for why.
 *
 * 1. **Exact equality.** The pattern and the key path are the same string.
 * 2. **Array base plus index.** Stripping one trailing `.` plus digits
 *    from the key path yields the pattern — what credits `m_hItems.0007`
 *    to the literal `m_hItems` (`positions.go`'s `slotPath`-style
 *    per-slot reads build exactly this shape).
 * 3. **Verb wildcard.** The pattern's `printf` verbs are replaced by a
 *    digits-or-word-characters wildcard, the rest of the pattern is
 *    escaped literally, and the whole is anchored at both ends — what
 *    credits `m_hItems.0007` to the literal `m_hItems.%04d`
 *    (`fmt.Sprintf("m_hItems.%04d", slot)`).
 */
export function isPropertyRead(
  keyPath: string,
  patterns: readonly string[],
): boolean {
  return patterns.some((pattern) => matchesOneRule(keyPath, pattern));
}

// --- internals --------------------------------------------------------

/** One Go double-quoted string literal's content, captured without its quotes. */
const STRING_LITERAL = /"([^"\n]*)"/g;

/** One key-path segment: a Go identifier, or a `printf` verb. */
const SEGMENT = /^(?:[A-Za-z_][A-Za-z0-9_]*|%[-+0 #]*\d*\.?\d*[a-zA-Z])$/;

function looksLikeKeyPath(content: string): boolean {
  if (content === "") return false;
  return content.split(".").every((segment) => SEGMENT.test(segment));
}

function hasMPrefixedSegment(content: string): boolean {
  return content.split(".").some((segment) => segment.startsWith("m_"));
}

function matchesOneRule(keyPath: string, pattern: string): boolean {
  // Rule 1 — exact equality.
  if (keyPath === pattern) return true;
  // Rule 2 — array base plus index: stripping one trailing `.` plus digits
  // from the KEY PATH yields the pattern.
  const arrayBase = /^(.*)\.\d+$/.exec(keyPath);
  if (arrayBase !== null && arrayBase[1] === pattern) return true;
  // Rule 3 — verb wildcard.
  return matchesVerbWildcard(keyPath, pattern);
}

/** Matches a `printf` verb this module widens into a wildcard: `%d`, `%04d`, `%s`, … */
const PRINTF_VERB = /%[-+0 #]*\d*\.?\d*[a-zA-Z]/g;

function matchesVerbWildcard(keyPath: string, pattern: string): boolean {
  const verbs = pattern.match(PRINTF_VERB);
  if (verbs === null || verbs.length === 0) return false;
  const literalParts = pattern.split(PRINTF_VERB);
  let source = "^";
  literalParts.forEach((literal, index) => {
    source += escapeRegExp(literal);
    if (index < verbs.length) {
      source += "[0-9A-Za-z_]+";
    }
  });
  source += "$";
  return new RegExp(source).test(keyPath);
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
