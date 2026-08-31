/**
 * D-02 (`01.7-RESEARCH.md` § "Obligation 1") — the family-collapse rule: the
 * UNIT OF MEASUREMENT for every entity-layer and message-layer name in this
 * phase is the FAMILY, not the raw name. A family groups every raw property
 * path that differs only by a numeric per-instance index (a per-player
 * slot, a per-item slot) under one collapsed key. Every member of a family
 * INHERITS the verdict a referee settles for that family — a member never
 * gets its own separate measurement. Splitting a family later means
 * re-measuring every member that inherited its verdict (D-02's own
 * reversibility rating: costly, since every downstream verdict in the
 * entity and message layers inherits through this function).
 *
 * Counterexample class checked, and why it does not occur here: the classic
 * failure mode for an index-collapse rule is a fixed-arity HETEROGENEOUS
 * pack — e.g. a 3-member `[x, y, z]` vector, where lumping the three
 * components into one family would be a genuine defect (the components are
 * not interchangeable per-instance repeats of the same value; they are
 * three different values). This does not occur in this data source: the one
 * place a coordinate/vector value is observed here
 * (`CBodyComponent.m_flRootBoneOffset_x`), the serializer exposes each
 * component as a NAMED `_x`/`_y`/`_z` suffix, never as a numeric array
 * index — so no name this collapse ever touches carries a fixed-arity
 * heterogeneous pack. Verified against the real inventory: the family-size
 * distribution over the 1,323-name union (the 12 `signatureScope: "full"`
 * classes) has no 3-member family at all
 * (`{1: 347, 2: 1, 5: 1, 6: 2, 10: 57, 12: 28, 25: 1, 26: 1}`).
 *
 * **UPDATE, 2026-08-31 (01.7-04 continuation, D-23's entity census
 * widening):** the "does not occur in this data source" claim above held
 * only over the 12-class corpus it was verified against. Widening
 * `signatureScope: "full"` to 79 classes surfaced exactly the
 * counterexample this module worried about:
 * `CDOTAPlayerController.m_flMusicOperatorVals.0000/.0001/.0002` collapses
 * to a 3-member family (`m_flMusicOperatorVals.N`). This repo has no
 * independent confirmation of what each index HOLDS — "a Source 2
 * music-mixing parameter" is a read of the NAME, not a verified fact, and
 * per CLAUDE.md's "generated facts are not written facts" a plausible name
 * is a claim to check, never a fact to act on — so this module does NOT
 * alter `collapseToFamily`'s behaviour on the strength of a name guess.
 * The finding is tracked as a NAMED, OPEN exception in
 * `entityFamilyCollapse.test.ts` (counterexample hunt #4) rather than
 * silently merged or silently hidden: whether a fixed-arity numeric pack
 * needs its own carve-out (the way `_x`/`_y`/`_z` already has one) is a
 * real open question for this module, left unresolved here on purpose.
 *
 * Pure module — no `node:` import, no filesystem, no clock. Data in, data
 * out, following the discipline of `docsFieldClaims.ts` in this same
 * directory.
 */

/** The placeholder a collapsed numeric per-instance index segment becomes. */
export const FAMILY_INDEX_PLACEHOLDER = ".N";

/**
 * The exact numeric-index pattern this rule collapses: a dot-delimited
 * segment of 2-4 digits, immediately followed by another dot or the end of
 * the string. The 2-4 digit width is deliberately wider than anything this
 * repo's data has ever produced — every numeric segment observed so far is
 * exactly 4 digits, zero-padded (e.g. `.0000`, `.0011`) — generous but never
 * triggering a false collapse, because no 2-or-3-digit segment exists to
 * test the boundary on.
 */
const INDEX_SEGMENT_PATTERN = /\.\d{2,4}(?=\.|$)/g;

/**
 * Collapses every numeric per-instance index segment in `name` to
 * `FAMILY_INDEX_PLACEHOLDER`. A name carrying no index segment is its own
 * family and is returned unchanged (e.g. `m_flPhysicalArmorValue`). A NAMED
 * vector-component suffix (`_x`/`_y`/`_z`) is never touched — it is not an
 * index, and collapsing it would merge genuinely different values (see the
 * counterexample discussion above).
 */
export function collapseToFamily(name: string): string {
  return name.replace(INDEX_SEGMENT_PATTERN, FAMILY_INDEX_PLACEHOLDER);
}

/**
 * Groups `names` by their collapsed family key. Each family's member list is
 * sorted for deterministic output regardless of input order or duplicates
 * (duplicate input names collapse to duplicate list entries, since the
 * inventory this function reads never contains duplicate raw names).
 */
export function familiesOf(names: readonly string[]): Map<string, string[]> {
  const families = new Map<string, string[]>();
  for (const name of names) {
    const family = collapseToFamily(name);
    const members = families.get(family);
    if (members) {
      members.push(name);
    } else {
      families.set(family, [name]);
    }
  }
  for (const members of families.values()) {
    members.sort();
  }
  return families;
}

/**
 * The structural round-trip check (D-02's Obligation 1, counterexample hunt
 * #1): for every family `familiesOf` produced, does re-collapsing EVERY one
 * of its own members reproduce that exact family key? A non-empty result
 * means the grouping has diverged from `collapseToFamily`'s own output —
 * a defect in this module's implementation, never something the input data
 * itself can cause. Returns `[]` when the rule holds.
 */
export function familyRoundTripFailures(names: readonly string[]): string[] {
  const families = familiesOf(names);
  const failures: string[] = [];
  for (const [family, members] of families) {
    for (const member of members) {
      if (collapseToFamily(member) !== family) {
        failures.push(member);
      }
    }
  }
  return failures;
}

/**
 * Names carrying two or more numeric index segments (D-02's counterexample
 * hunt #2) — the risk class where a single collapsed placeholder could
 * conflate two different index DIMENSIONS (e.g. a per-player index and a
 * nested per-item index) under one family. Returns `[]` when the risk class
 * is absent, which is the case for every name observed in this data source
 * to date (0 of 4,136 names across all 1,013 classes).
 */
export function multiIndexNames(names: readonly string[]): string[] {
  return names.filter((name) => {
    const matches = name.match(INDEX_SEGMENT_PATTERN);
    return matches !== null && matches.length >= 2;
  });
}
