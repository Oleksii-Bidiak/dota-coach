import { BRACKETS, type Bracket } from "@dotacoach/core";

/**
 * The designed replay sample (SPEC-0089, 01.3-15) — a PURE, DB-free,
 * deterministic module. No I/O, no database handle: every input is plain
 * data, exactly as `replayPlan.ts` and `streamManifest.ts` are shaped. The
 * caller (`apps/api/src/scripts/replaySampleSelect.ts`) reads the cached
 * corpus and Valve's own datafeed and hands this module plain objects; this
 * module never fetches anything and never spends a vendor call.
 *
 * **Why this exists (D-23).** The one-replay dump's ten hero classes are the
 * ten heroes of ONE match, so entity classes for dominated units, Meepo
 * clones, Tempest Double, illusions, Warlock golems, Visage familiars and the
 * Spirit Bear do not exist in the inventory at all — not because the game
 * lacks them, but because those heroes were absent from that one draft. This
 * module designs a sample that maximises NEW heroes per match (the cheapest
 * proxy for a family of entity classes never yet observed), with the three
 * founder-named families — summoners, dominators, illusionists — guaranteed
 * as a floor on top of the greedy ceiling.
 */

// ---------------------------------------------------------------------------
// §C — the family predicates, derived from Valve's own datafeed
// ---------------------------------------------------------------------------

export type FamilyName = "summoners" | "dominators" | "illusionists";

/** The three families, in a fixed order — every consumer iterates this. */
export const FAMILY_NAMES: readonly FamilyName[] = [
  "summoners",
  "dominators",
  "illusionists",
];

/**
 * SPEC-0089 §C — three regular expressions, read against a Valve ability's or
 * item's `name`, `displayName` and `desc`. **Err toward inclusion** (§C's
 * asymmetry): a false positive costs one extra force-included match, a false
 * negative costs a whole family — so every predicate is deliberately loose,
 * and every match is carried forward with the text that produced it, so a
 * wrong one is visible rather than silent.
 */
export const FAMILY_PREDICATES: Readonly<Record<FamilyName, RegExp>> = {
  // Catches the two named examples verbatim (`warlock_eldritch_summoning`,
  // `visage_summon_familiars`, and `lone_druid_spirit_bear` via its own
  // "Summons a powerful Spirit Bear" text) plus every ward/pet/unit summoner
  // in the datafeed. Measured false positives (Mars's "summons an arena",
  // Windranger's "summons a strong wind") are accepted under the asymmetry —
  // each is printed with its own matched text, so a wrong one is visible.
  summoners: /\bsummon(?:s|ed|ing)?\b/i,
  // "Dominat(e/es/ed/ing/ion)" catches both Helm items' own "Active: Dominate"
  // text; "takes control of" catches Chen's `chen_holy_persuasion`, whose own
  // text never uses the word "dominate".
  dominators: /\bdomin\w*\b|\btakes?\s+control\s+of\b/i,
  // **Creation-shaped, never mention-shaped** (§C). Ringmaster's "Spotlight"
  // mentions illusions in its own description ("Illusions hit by the beam
  // fade away…") without creating any — a bare /illusion/i predicate would
  // false-positive on it, measured while writing SPEC-0089. Requiring a
  // creation verb within 80 characters of the noun excludes it while still
  // catching Naga Siren's "Mirror Image" ("Creates multiple images…", which
  // never says the word "illusion" at all) via the "images" alternative.
  illusionists:
    /\b(?:creat(?:es?|ing)|summon(?:s|ing)?|conjur(?:es?|ing))\b[\s\S]{0,80}\b(?:illusions?|images?|copi(?:es)?|copy|doppelgangers?)/i,
};

/** One entry of Valve's datafeed (`data/mechanics-snapshot.json`), abilities or items alike. */
export interface DatafeedEntry {
  id: number;
  name: string;
  displayName: string;
  desc: string;
}

/**
 * The shape this module reads — a narrow, local read of
 * `data/mechanics-snapshot.json`, never the unrelated per-tick
 * `MechanicSnapshot` type in `packages/core/src/mechanics/types.ts` (ADR-0021
 * cooldown-referee work). Same filename, unrelated concept; named distinctly
 * on purpose so nobody imports the wrong one.
 */
export interface ReplaySampleDatafeed {
  patch: string;
  takenAt: string;
  abilities: Readonly<Record<string, DatafeedEntry>>;
  items: Readonly<Record<string, DatafeedEntry>>;
}

export interface FamilyHeroMember {
  heroId: number;
  heroShortName: string;
  abilityId: number;
  abilityName: string;
  matchedField: "name" | "displayName" | "desc";
  matchedText: string;
}

export interface FamilyItemMember {
  itemId: number;
  itemName: string;
  matchedField: "name" | "displayName" | "desc";
  matchedText: string;
}

export interface FamilyRoster {
  family: FamilyName;
  /** Ability-derived hero roster — used to test a match's DRAFT (heroIds). */
  heroes: readonly FamilyHeroMember[];
  /**
   * Item-derived roster — used to test a match's END-OF-MATCH inventories.
   * `^item_recipe_` entries are excluded: a recipe in an end-of-match
   * inventory is not the item (§D).
   */
  items: readonly FamilyItemMember[];
}

/**
 * Raised when a family-matched ability's name looks hero-owned
 * (`<shortName>_<rest>`) but no id in the supplied hero-short-name map
 * resolves it. A silently dropped family member is the failure this check
 * exists to prevent — register the new hero, or narrow the predicate that
 * matched it, but never skip it quietly.
 */
export class UnresolvableHeroShortNameError extends Error {
  constructor(candidateShortName: string, abilityName: string) {
    super(
      `deriveFamilies: ability "${abilityName}" looks hero-owned (candidate short name "${candidateShortName}") ` +
        "but no id in the supplied hero-short-name map resolves it — a silently dropped family member " +
        "is the failure this check exists to prevent.",
    );
    this.name = "UnresolvableHeroShortNameError";
  }
}

/**
 * Valve's `name` field is snake_case (`eldritch_summoning`), and `_` is a
 * WORD character to JS regex — so a `\b`-anchored predicate never fires
 * across an underscore the way it fires across a space in `displayName`/
 * `desc`. Normalising underscores to spaces before matching is what makes
 * "matching over `name`, `displayName` and `desc`" (§C) true for all three
 * fields rather than two of them in practice.
 */
function normalizeForMatching(value: string): string {
  return value.replace(/_/g, " ");
}

function matchField(
  entry: DatafeedEntry,
  predicate: RegExp,
): { field: "name" | "displayName" | "desc"; text: string } | undefined {
  for (const field of ["name", "displayName", "desc"] as const) {
    const value = normalizeForMatching(entry[field] ?? "");
    const found = predicate.exec(value);
    if (found !== null) return { field, text: found[0] };
  }
  return undefined;
}

interface ShortNameCandidate {
  shortName: string;
  heroId: number;
}

/** Longest short name first, so a multi-word short name (`lone_druid`) wins over any shorter false candidate. */
function buildShortNameIndex(
  heroShortNames: Readonly<Record<number, string>>,
): ShortNameCandidate[] {
  return Object.entries(heroShortNames)
    .map(([id, shortName]) => ({ heroId: Number(id), shortName }))
    .sort((a, b) => b.shortName.length - a.shortName.length);
}

function resolveHeroPrefix(
  abilityName: string,
  index: readonly ShortNameCandidate[],
): ShortNameCandidate | undefined {
  for (const candidate of index) {
    if (
      abilityName === candidate.shortName ||
      abilityName.startsWith(`${candidate.shortName}_`)
    ) {
      return candidate;
    }
  }
  return undefined;
}

/** The naive first-underscore token, used ONLY to name an unresolvable ability in its error. */
function firstToken(name: string): string {
  const cut = name.indexOf("_");
  return cut === -1 ? name : name.slice(0, cut);
}

/**
 * SPEC-0089 §C — derives the three family rosters from Valve's own datafeed.
 * Never a remembered roster: every member carries the ability or item text
 * that produced it, so a wrong one is visible in the printed output rather
 * than silent in a hand-written table (ADR-0015 bans hand-written
 * class-to-name tables).
 *
 * `heroShortNames` is dependency-injected (never imported directly) so this
 * stays a pure function of its inputs and so a test can supply a small,
 * controlled map to exercise the unresolvable-short-name failure mode
 * without needing an incomplete copy of `HERO_CDN_NAMES` itself.
 */
export function deriveFamilies(
  datafeed: ReplaySampleDatafeed,
  heroShortNames: Readonly<Record<number, string>>,
): FamilyRoster[] {
  const shortNameIndex = buildShortNameIndex(heroShortNames);

  return FAMILY_NAMES.map((family) => {
    const predicate = FAMILY_PREDICATES[family];

    const heroes: FamilyHeroMember[] = [];
    for (const entry of Object.values(datafeed.abilities)) {
      const hit = matchField(entry, predicate);
      if (hit === undefined) continue;
      const resolved = resolveHeroPrefix(entry.name, shortNameIndex);
      if (resolved === undefined) {
        throw new UnresolvableHeroShortNameError(
          firstToken(entry.name),
          entry.name,
        );
      }
      heroes.push({
        heroId: resolved.heroId,
        heroShortName: resolved.shortName,
        abilityId: entry.id,
        abilityName: entry.name,
        matchedField: hit.field,
        matchedText: hit.text,
      });
    }

    const items: FamilyItemMember[] = [];
    for (const entry of Object.values(datafeed.items)) {
      if (/^item_recipe_/.test(entry.name)) continue;
      const hit = matchField(entry, predicate);
      if (hit === undefined) continue;
      items.push({
        itemId: entry.id,
        itemName: entry.name,
        matchedField: hit.field,
        matchedText: hit.text,
      });
    }

    return { family, heroes, items };
  });
}

// ---------------------------------------------------------------------------
// §A/§E — the greedy selection and its tie-break order
// ---------------------------------------------------------------------------

export interface MatchCandidate {
  matchId: number;
  /** Epoch seconds — `raw.startDateTime`. */
  startDateTime: number;
  bracket: Bracket | undefined;
  /** `players[].heroId`, up to 10. */
  heroIds: readonly number[];
  /**
   * `item0Id..item5Id` + `backpack0Id..backpack2Id` across every player,
   * deduplicated. This is the END-OF-MATCH inventory (§D) — it may only ADD
   * matches to a family's pool, never license a claim that a family is
   * absent from a match.
   */
  itemIds: readonly number[];
  /** Already in `data/replays/` — costs 0 vendor calls to census. */
  onDisk: boolean;
}

export type SamplePickReason = "greedy" | "family";

export interface SamplePickBasis {
  kind: "hero" | "item";
  /** The ability or item text that produced the forced pick, quoted. */
  text: string;
}

export interface SamplePick {
  matchId: number;
  reason: SamplePickReason;
  /** Present when `reason === "family"`. */
  family?: FamilyName;
  /** Heroes this pick newly covers, at the moment it was picked. */
  newHeroIds: readonly number[];
  onDisk: boolean;
  bracket: Bracket | undefined;
  startDateTime: number;
  /** Present when `reason === "family"` — what justified the forced pick. */
  basis?: SamplePickBasis;
}

/**
 * Which of SPEC-0089 §B's two constants stopped the greedy trace —
 * or, for the two edge cases the plan's own behaviour list names, that the
 * pool was empty from the start, or ran out before either constant bound.
 */
export type BoundedBy =
  "ceiling" | "stopping-rule" | "pool-exhausted" | "empty-pool";

export type FamilyStatus = "covered-by-greedy" | "forced" | "unmet";

export interface FamilyOutcome {
  family: FamilyName;
  roster: FamilyRoster;
  status: FamilyStatus;
  /** The match id that satisfies this family — absent when `status === "unmet"`. */
  satisfiedBy?: number;
  basis?: SamplePickBasis;
}

export interface ReplaySampleResult {
  picks: readonly SamplePick[];
  boundBy: BoundedBy;
  coveredHeroIds: readonly number[];
  /** Distinct heroes across the WHOLE pool — not just the picks. */
  heroDenominator: number;
  bracketCounts: Partial<Record<Bracket, number>>;
  bracketDenominator: number;
  onDiskCount: number;
  toAcquireCount: number;
  families: readonly FamilyOutcome[];
}

function bracketCountOf(
  candidate: MatchCandidate,
  bracketCounts: ReadonlyMap<Bracket, number>,
): number {
  if (candidate.bracket === undefined) return Number.POSITIVE_INFINITY;
  return bracketCounts.get(candidate.bracket) ?? 0;
}

/**
 * SPEC-0089 §E's tie-break order, fixed for determinism: (1) most new heroes;
 * (2) already on disk beats an equally good paid candidate; (3) the bracket
 * with the fewest picks so far; (4) oldest `startDateTime` first; (5)
 * ascending match id. Returns negative when `a` should be picked over `b`.
 */
function compareCandidates(
  a: MatchCandidate,
  b: MatchCandidate,
  newHeroCountOf: (candidate: MatchCandidate) => number,
  bracketCounts: ReadonlyMap<Bracket, number>,
): number {
  const newA = newHeroCountOf(a);
  const newB = newHeroCountOf(b);
  if (newA !== newB) return newB - newA;

  if (a.onDisk !== b.onDisk) return a.onDisk ? -1 : 1;

  const bracketA = bracketCountOf(a, bracketCounts);
  const bracketB = bracketCountOf(b, bracketCounts);
  if (bracketA !== bracketB) return bracketA - bracketB;

  if (a.startDateTime !== b.startDateTime)
    return a.startDateTime - b.startDateTime;

  return a.matchId - b.matchId;
}

function pickBracketCounts(
  picks: readonly SamplePick[],
): Partial<Record<Bracket, number>> {
  const counts: Partial<Record<Bracket, number>> = {};
  for (const pick of picks) {
    if (pick.bracket === undefined) continue;
    counts[pick.bracket] = (counts[pick.bracket] ?? 0) + 1;
  }
  return counts;
}

function heroDenominatorOf(candidates: readonly MatchCandidate[]): number {
  const heroes = new Set<number>();
  for (const candidate of candidates) {
    for (const heroId of candidate.heroIds) heroes.add(heroId);
  }
  return heroes.size;
}

function emptyResult(families: readonly FamilyRoster[]): ReplaySampleResult {
  return {
    picks: [],
    boundBy: "empty-pool",
    coveredHeroIds: [],
    heroDenominator: 0,
    bracketCounts: {},
    bracketDenominator: BRACKETS.length,
    onDiskCount: 0,
    toAcquireCount: 0,
    families: families.map((roster) => ({
      family: roster.family,
      roster,
      status: "unmet",
    })),
  };
}

function basisFor(
  candidate: MatchCandidate,
  roster: FamilyRoster,
): SamplePickBasis | undefined {
  const heroBasis = roster.heroes.find((h) =>
    candidate.heroIds.includes(h.heroId),
  );
  if (heroBasis !== undefined) {
    return {
      kind: "hero",
      text: `${heroBasis.heroShortName} — ${heroBasis.abilityName}: "${heroBasis.matchedText}"`,
    };
  }
  const itemBasis = roster.items.find((i) =>
    candidate.itemIds.includes(i.itemId),
  );
  if (itemBasis !== undefined) {
    return {
      kind: "item",
      text: `${itemBasis.itemName}: "${itemBasis.matchedText}"`,
    };
  }
  return undefined;
}

/**
 * SPEC-0089 §A/§B/§E — designs the sample. Candidates plus the pre-derived
 * family rosters plus the two pre-registered constants in; the selection,
 * which constant bound, and every family's outcome out. Never touches a
 * database, a vendor or the filesystem — the CLI does the reading, this
 * function only decides.
 */
export function selectReplaySample(input: {
  candidates: readonly MatchCandidate[];
  families: readonly FamilyRoster[];
  minNewHeroesPerMatch: number;
  maxGreedyMatches: number;
}): ReplaySampleResult {
  const { candidates, families, minNewHeroesPerMatch, maxGreedyMatches } =
    input;

  if (candidates.length === 0) return emptyResult(families);

  const byId = new Map(candidates.map((c) => [c.matchId, c] as const));
  const covered = new Set<number>();
  const bracketCounts = new Map<Bracket, number>();
  const pickedIds = new Set<number>();
  const picks: SamplePick[] = [];
  let boundBy: BoundedBy = "pool-exhausted";

  const newHeroCountOf = (candidate: MatchCandidate): number =>
    candidate.heroIds.filter((h) => !covered.has(h)).length;

  // ---- the greedy trace, up to the ceiling or the stopping rule ----
  for (;;) {
    if (picks.length >= maxGreedyMatches) {
      boundBy = "ceiling";
      break;
    }
    const remaining = candidates.filter((c) => !pickedIds.has(c.matchId));
    if (remaining.length === 0) {
      boundBy = "pool-exhausted";
      break;
    }

    let best = remaining[0]!;
    for (const candidate of remaining.slice(1)) {
      if (
        compareCandidates(candidate, best, newHeroCountOf, bracketCounts) < 0
      ) {
        best = candidate;
      }
    }

    const bestNew = newHeroCountOf(best);
    // A candidate adding zero new heroes is never picked, regardless of how
    // low `minNewHeroesPerMatch` is set — that floor is absolute, not a knob.
    if (bestNew === 0 || bestNew < minNewHeroesPerMatch) {
      boundBy = "stopping-rule";
      break;
    }

    const addedHeroes = best.heroIds.filter((h) => !covered.has(h));
    for (const heroId of addedHeroes) covered.add(heroId);
    if (best.bracket !== undefined) {
      bracketCounts.set(
        best.bracket,
        (bracketCounts.get(best.bracket) ?? 0) + 1,
      );
    }
    pickedIds.add(best.matchId);
    picks.push({
      matchId: best.matchId,
      reason: "greedy",
      newHeroIds: addedHeroes,
      onDisk: best.onDisk,
      bracket: best.bracket,
      startDateTime: best.startDateTime,
    });
  }

  // ---- §C — force-include the named families on top of the ceiling ----
  const familyOutcomes: FamilyOutcome[] = [];
  for (const roster of families) {
    const heroIdSet = new Set(roster.heroes.map((h) => h.heroId));
    const itemIdSet = new Set(roster.items.map((i) => i.itemId));
    const satisfies = (candidate: MatchCandidate): boolean =>
      candidate.heroIds.some((h) => heroIdSet.has(h)) ||
      candidate.itemIds.some((i) => itemIdSet.has(i));

    const alreadyPicked = picks.find((pick) => {
      const candidate = byId.get(pick.matchId);
      return candidate !== undefined && satisfies(candidate);
    });
    if (alreadyPicked !== undefined) {
      const candidate = byId.get(alreadyPicked.matchId)!;
      familyOutcomes.push({
        family: roster.family,
        roster,
        status: "covered-by-greedy",
        satisfiedBy: alreadyPicked.matchId,
        basis: basisFor(candidate, roster),
      });
      continue;
    }

    const eligible = candidates.filter(
      (c) => !pickedIds.has(c.matchId) && satisfies(c),
    );
    if (eligible.length === 0) {
      familyOutcomes.push({ family: roster.family, roster, status: "unmet" });
      continue;
    }

    let best = eligible[0]!;
    for (const candidate of eligible.slice(1)) {
      if (
        compareCandidates(candidate, best, newHeroCountOf, bracketCounts) < 0
      ) {
        best = candidate;
      }
    }

    const addedHeroes = best.heroIds.filter((h) => !covered.has(h));
    for (const heroId of addedHeroes) covered.add(heroId);
    if (best.bracket !== undefined) {
      bracketCounts.set(
        best.bracket,
        (bracketCounts.get(best.bracket) ?? 0) + 1,
      );
    }
    pickedIds.add(best.matchId);
    const basis = basisFor(best, roster);
    picks.push({
      matchId: best.matchId,
      reason: "family",
      family: roster.family,
      newHeroIds: addedHeroes,
      onDisk: best.onDisk,
      bracket: best.bracket,
      startDateTime: best.startDateTime,
      basis,
    });
    familyOutcomes.push({
      family: roster.family,
      roster,
      status: "forced",
      satisfiedBy: best.matchId,
      basis,
    });
  }

  return {
    picks,
    boundBy,
    coveredHeroIds: [...covered].sort((a, b) => a - b),
    heroDenominator: heroDenominatorOf(candidates),
    bracketCounts: pickBracketCounts(picks),
    bracketDenominator: BRACKETS.length,
    onDiskCount: picks.filter((p) => p.onDisk).length,
    toAcquireCount: picks.filter((p) => !p.onDisk).length,
    families: familyOutcomes,
  };
}

// ---------------------------------------------------------------------------
// The control — a fixed-seed random sample of the same size
// ---------------------------------------------------------------------------

export interface RandomControlResult {
  matchIds: readonly number[];
  coveredHeroIds: readonly number[];
  heroDenominator: number;
}

/**
 * A small, deterministic PRNG (mulberry32) — no platform randomness source,
 * so the control is reproducible byte-for-byte given the same candidates
 * (in the same order) and the same seed, exactly as SPEC-0089's verification
 * protocol requires.
 */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * SPEC-0089's verification-protocol control: a random sample of the same
 * size as the greedy's picks, drawn from the same in-window pool, with a
 * fixed seed. Greedy that does not beat this is greedy that is only sorting.
 * 0 vendor calls and 0 parses, like everything else in this module.
 */
export function randomControlSample(
  candidates: readonly MatchCandidate[],
  size: number,
  seed: number,
): RandomControlResult {
  const heroDenominator = heroDenominatorOf(candidates);
  if (candidates.length === 0 || size <= 0) {
    return { matchIds: [], coveredHeroIds: [], heroDenominator };
  }

  const rng = mulberry32(seed);
  const pool = [...candidates];
  // Fisher-Yates — deterministic given the seed AND the input order, so
  // callers pass candidates in a stable order (ascending match id).
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }

  const picked = pool.slice(0, Math.min(size, pool.length));
  const coveredHeroIds = new Set<number>();
  for (const candidate of picked) {
    for (const heroId of candidate.heroIds) coveredHeroIds.add(heroId);
  }

  return {
    matchIds: picked.map((c) => c.matchId).sort((a, b) => a - b),
    coveredHeroIds: [...coveredHeroIds].sort((a, b) => a - b),
    heroDenominator,
  };
}
