import {
  type ContentProvenance,
  type MechanicRef,
  type MechanicSnapshot,
  readMechanicField,
  resolveRef,
} from "./types";

/**
 * Deciding which authored content a patch has put in doubt (SPEC-0020 §C/§D).
 *
 * Pure and deterministic: snapshots and patch signals in, findings out. The
 * fetching that produces them lives in `apps/api/src/scripts`.
 */

/**
 * How strongly a patch contradicts a claim.
 *
 * `direct` and `unverifiable` withhold the content; `ambient` only queues it.
 * That asymmetry is the whole design (ADR-0015 §4): the founder is the only
 * verifier and verifies rarely, so silencing on the weak signal would let every
 * letter patch quietly drain the product.
 */
export type SuspicionLevel = "unverifiable" | "direct" | "ambient";

/** Anything carrying provenance: a matchup card, a curriculum card, a quiz. */
export interface ProvenancedContent {
  readonly id: string;
  readonly provenance: ContentProvenance;
}

/** What the newest patch touched, read off the patch-note feed. */
export interface PatchSignals {
  readonly patch: string;
  /** Ability ids touched, from `heroes[].abilities[].ability_id`. */
  readonly touchedAbilityIds: ReadonlySet<number>;
  /**
   * Item ids touched, from the item section's `ability_id`.
   *
   * Kept as a SEPARATE set rather than merged with the abilities. Items are
   * abilities in Valve's model — the item index is literally called
   * `itemabilities`, and all 68 item ids in the 7.41 notes resolve in it — but
   * the two id ranges overlap numerically (hero ability 1447, item 1872), so a
   * merged set could attribute a hero's change to an item that happens to share
   * a number. `MechanicRef.kind` picks the right set, and nothing is guessed.
   */
  readonly touchedItemIds: ReadonlySet<number>;
  /**
   * General-section note lines. They carry no ids, and they are where a whole
   * system is announced dead — _"Facets removed from the game"_ (7.41) is one
   * line here and was the most consequential note in seventeen months.
   */
  readonly generalNotes: readonly string[];
  /**
   * Every released patch, oldest first, as `patchnoteslist` orders them. Used
   * only to age an `emergent` claim against its last lobby verification.
   */
  readonly patchOrder: readonly string[];
}

export interface SuspicionFinding {
  readonly contentId: string;
  readonly level: SuspicionLevel;
  /** Human-readable, for the operator queue. Never shown to a user. */
  readonly detail: string;
  /** Absent for topic matches, which point at prose rather than a field. */
  readonly ref?: MechanicRef;
}

const LEVEL_RANK: Record<SuspicionLevel, number> = {
  unverifiable: 0,
  direct: 1,
  ambient: 2,
};

/**
 * Fields whose change is a WORDING signal rather than a mechanical one.
 *
 * Valve rewrites tooltips for style, so a `desc` diff cannot tell a copy-edit
 * from a reworked mechanic. Withholding on it would hide a correct card because
 * somebody fixed a comma, and withheld content is invisible to the one person
 * who could re-verify it. Numbers do not move for style, so they keep
 * withholding (founder decision, 2026-07-30).
 */
const PROSE_FIELDS: ReadonlySet<string> = new Set(["desc"]);

function describeRef(ref: MechanicRef): string {
  return `${ref.kind} ${ref.id}.${ref.field}`;
}

function refFindings(
  contentId: string,
  ref: MechanicRef,
  previous: MechanicSnapshot,
  current: MechanicSnapshot,
  signals: PatchSignals,
): SuspicionFinding[] {
  const facts = resolveRef(current, ref);
  if (facts === undefined) {
    return [
      {
        contentId,
        level: "unverifiable",
        ref,
        detail: `${describeRef(ref)} — no such ${ref.kind} in the ${current.patch} snapshot`,
      },
    ];
  }

  const value = readMechanicField(facts, ref.field);
  if (value === undefined) {
    return [
      {
        contentId,
        level: "unverifiable",
        ref,
        detail: `${describeRef(ref)} — ${facts.name} no longer has that field on ${current.patch}`,
      },
    ];
  }

  const before = resolveRef(previous, ref);
  const previousValue =
    before === undefined ? undefined : readMechanicField(before, ref.field);
  // A ref the previous snapshot never carried is a NEW dependency, not a
  // change. Treating it as direct would silence every card the day it was
  // written, which is the opposite of the point.
  if (previousValue !== undefined && previousValue !== value) {
    const prose = PROSE_FIELDS.has(ref.field);
    return [
      {
        contentId,
        level: prose ? "ambient" : "direct",
        ref,
        detail: prose
          ? `${describeRef(ref)} — ${facts.name} was reworded; read it and decide whether the card still holds`
          : `${describeRef(ref)} — ${facts.name}: "${previousValue}" → "${value}"`,
      },
    ];
  }

  const touched =
    ref.kind === "ability" ? signals.touchedAbilityIds : signals.touchedItemIds;
  if (touched.has(ref.id)) {
    return [
      {
        contentId,
        level: "ambient",
        ref,
        detail: `${describeRef(ref)} — ${facts.name} was touched in ${signals.patch}, but not on this field`,
      },
    ];
  }
  return [];
}

function topicFindings(
  contentId: string,
  topics: readonly string[],
  signals: PatchSignals,
): SuspicionFinding[] {
  const findings: SuspicionFinding[] = [];
  // Notes outer, topics inner, one finding per NOTE. A note like "Tower aggro
  // acquisition delay increased" matches both `tower` and `aggro`; emitting it
  // twice would pad the operator queue with the same sentence and make a card
  // look doubly suspect for one change.
  for (const note of signals.generalNotes) {
    const haystack = note.toLowerCase();
    const matched = topics.filter((topic) =>
      haystack.includes(topic.toLowerCase()),
    );
    if (matched.length === 0) continue;
    findings.push({
      contentId,
      level: "ambient",
      detail: `topic ${matched.map((t) => `"${t}"`).join(", ")} — ${signals.patch} general notes: "${note}"`,
    });
  }
  return findings;
}

/**
 * Ages an emergent claim against the patch list.
 *
 * This exists because the keyword watch measurably fails for this tier: the
 * general section said "aggro" zero times across sixteen patches, and there is
 * no buildings section for a tower change to appear in. Without an age rule an
 * emergent claim would never be questioned again after the day it was written.
 */
function ageFindings(
  contentId: string,
  verifiedBy: { onPatch: string; recheckAfterPatches: number },
  signals: PatchSignals,
): SuspicionFinding[] {
  const verifiedAt = signals.patchOrder.indexOf(verifiedBy.onPatch);
  if (verifiedAt < 0) {
    return [
      {
        contentId,
        level: "ambient",
        detail: `verified on "${verifiedBy.onPatch}", which is not in the patch list`,
      },
    ];
  }
  const since = signals.patchOrder.length - 1 - verifiedAt;
  if (since < verifiedBy.recheckAfterPatches) return [];
  return [
    {
      contentId,
      level: "ambient",
      detail: `last verified in a lobby on ${verifiedBy.onPatch}, ${since} patches ago (recheck after ${verifiedBy.recheckAfterPatches})`,
    },
  ];
}

/**
 * Every way the newest patch casts doubt on the given content.
 *
 * Returns all findings rather than one per item: the operator queue wants to
 * see that a card is suspect for three reasons, and collapsing to the strongest
 * would hide the other two. Use {@link withheldContentIds} for the shipping
 * decision.
 */
export function findSuspicions(
  content: readonly ProvenancedContent[],
  previous: MechanicSnapshot,
  current: MechanicSnapshot,
  signals: PatchSignals,
): SuspicionFinding[] {
  const findings: SuspicionFinding[] = [];

  for (const item of content) {
    const provenance: ContentProvenance = item.provenance;
    if (provenance.tier === "emergent") {
      // Nothing to compare — engine behaviour is in no feed.
      findings.push(...topicFindings(item.id, provenance.topics, signals));
      findings.push(...ageFindings(item.id, provenance.verifiedBy, signals));
      continue;
    }
    for (const ref of provenance.dependsOn) {
      findings.push(...refFindings(item.id, ref, previous, current, signals));
    }
    findings.push(...topicFindings(item.id, provenance.topics ?? [], signals));
  }

  return findings.sort(
    (a, b) =>
      LEVEL_RANK[a.level] - LEVEL_RANK[b.level] ||
      a.contentId.localeCompare(b.contentId) ||
      a.detail.localeCompare(b.detail),
  );
}

/**
 * The content that must stop shipping until a human re-verifies it.
 *
 * `unverifiable` withholds alongside `direct` on purpose: a claim we can no
 * longer evaluate is not a claim we should be teaching.
 */
export function withheldContentIds(
  findings: readonly SuspicionFinding[],
): Set<string> {
  return new Set(
    findings
      .filter((f) => f.level === "direct" || f.level === "unverifiable")
      .map((f) => f.contentId),
  );
}
