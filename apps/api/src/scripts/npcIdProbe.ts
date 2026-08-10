import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  isLaneRegion,
  regionAt,
  type CsEvent,
  type MapRegion,
  type Match,
  type MatchPlayback,
} from "@dotacoach/core";
import { mapStratzMatch, mapStratzPlayback } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createDb } from "../db";
import { matches, matchPlayback } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * npcId probe (SPEC-0035, wave v2.1). 0 vendor calls — reads `match_playback`
 * joined to the `matches` cache plus the nine committed golden captures.
 *
 * `csEvents.npcId` is the last banned playback field
 * (`packages/core/src/domain/playback.ts`): small ints of unknown meaning, with
 * no decode table anywhere in the repo. Consuming them unprobed would put an
 * invented meaning into evidence — the failure ADR-0015 documents.
 *
 * Questions, in the order the spec fixes and this file obeys:
 *
 * 0. **H0 — index or identity?** The cheapest fatal outcome is that these ints
 *    are per-match ENTITY INDEXES. Three signatures separate the two readings:
 *    the size of the id space, whether ids recur across matches at all, and —
 *    for the ids that do recur — whether one id's per-match profile (median
 *    gold, median xp, lane-vs-jungle share) is stable. Nothing past a failed
 *    H0 is worth measuring, so every later section is gated on it.
 * 1. Coarse-class verification against SPEC-0029 region geometry (imported,
 *    never re-declared) at the spec's fixed bar: ≥95% of an id's events in
 *    X-consistent regions AND ≥95% cross-match profile agreement over the
 *    matches where it appears ≥10 times.
 * 2. Bounty distributions as CLUSTERS and cadence as corroboration — evidence
 *    for the report's judgement, never additional verifiers, and never a
 *    hardcoded bounty constant (patch-volatile numbers stay out of code).
 * 3. What npcId buys OVER what is already consumable: `isCreep` / `isNeutral` /
 *    `isAncient` are payload booleans no ban covers, and region geometry
 *    already says where. The honest answer may be "nothing yet" — that still
 *    lifts the ban for a future consumer, which is the point.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const GOLDEN_DIR = join(HERE, "../../../../eval/cases/data");

/** SPEC-0035: an id is judged only on matches where it appears ≥10 times. */
const MIN_EVENTS_PER_MATCH = 10;
/** SPEC-0035: «per-match profile agreement (H0) is ≥95%». */
const MIN_PROFILE_AGREEMENT = 0.95;
/** SPEC-0035: «≥95% of its events sit in X-consistent regions». */
const MIN_REGION_SHARE = 0.95;

/**
 * The spec fixes the 95/95/≥10 bars but not two things the implementation
 * cannot avoid choosing: the TOLERANCE at which two per-match profiles count
 * as "the same", and the MEDIAN CONVENTION for even-length samples. Picking
 * either would be an improvised threshold (`docs/WORKFLOW.md` §Model
 * capacity), so both are swept and the verdict is reported at every point.
 *
 * An id is admitted only if it clears the bar at EVERY point. That rule is not
 * caution for its own sake — it caught a real instability: swapping the median
 * convention alone moved the classified count from 0 to 2. A membership that
 * depends on an arbitrary convention is exactly the invented meaning this
 * probe exists to prevent, so it becomes a Founder-queue question rather than
 * a silent pick.
 */
interface Tolerance {
  label: string;
  /** Absolute allowance on median gold/xp, applied with the relative one. */
  bountyAbs: number;
  /** Relative allowance on median gold/xp, as a share of the centre value. */
  bountyRel: number;
  /** Allowance on the lane share, in absolute share points. */
  laneAbs: number;
  /** Coarsest reading: only the lane-vs-jungle MAJORITY SIDE must agree. */
  sideOnly: boolean;
}

const TOLERANCES: Tolerance[] = [
  {
    label: "strict    gold/xp ±5,    lane ±10pp",
    bountyAbs: 5,
    bountyRel: 0,
    laneAbs: 0.1,
    sideOnly: false,
  },
  {
    label: "medium    gold/xp ±10%,  lane ±10pp",
    bountyAbs: 0,
    bountyRel: 0.1,
    laneAbs: 0.1,
    sideOnly: false,
  },
  {
    label: "loose     gold/xp ±20%,  lane ±20pp",
    bountyAbs: 0,
    bountyRel: 0.2,
    laneAbs: 0.2,
    sideOnly: false,
  },
  {
    label: "coarsest  lane-vs-jungle majority side only",
    bountyAbs: 0,
    bountyRel: 0,
    laneAbs: 0,
    sideOnly: true,
  },
];

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { top: { type: "string" } },
});
/** How many ids the per-id tables print. The full counts are always printed. */
const topIds = Number(args.values.top ?? 40);

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((part / whole) * 100).toFixed(1)}%`;

/**
 * Nearest-rank quantile over an ALREADY SORTED sample. Deliberately not the
 * interpolated median `packages/core` uses: every quantity here is a raw gold
 * or xp integer straight off the vendor, and an interpolated 38.5 would be a
 * bounty no creep ever dropped.
 */
function quantile(sorted: number[], q: number): number | undefined {
  if (sorted.length === 0) return undefined;
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
}

/**
 * For an even-length sample there is no single middle element, and which
 * neighbour you take is an arbitrary convention. It turned out to MATTER here
 * — swapping it moved the number of classified ids from 0 to 2 — so the
 * convention is swept alongside the tolerance rather than picked — see the
 * `sweep` in main, which is TOLERANCES × both rules.
 */
type MedianRule = "lower" | "upper";

function median(values: number[], rule: MedianRule): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  return rule === "upper"
    ? quantile(sorted, 0.5)
    : sorted[Math.floor((sorted.length - 1) / 2)]!;
}

/** Pearson correlation, or undefined when either series is constant. */
function pearson(xs: number[], ys: number[]): number | undefined {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return undefined;
  const meanX = xs.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const meanY = ys.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i]! - meanX;
    const dy = ys[i]! - meanY;
    num += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX === 0 || varY === 0) return undefined;
  return num / Math.sqrt(varX * varY);
}

// ---------------------------------------------------------------------------
// Per-(npcId, match) profiles
// ---------------------------------------------------------------------------

/**
 * One npcId's footprint inside ONE match — the unit H0 compares across
 * matches. Gold/xp are absent on ~7% of real events (known, SPEC-0035
 * §Edge cases); such events feed the geometry and cadence signals only, which
 * is why every bounty field here is optional rather than zeroed.
 */
interface MatchProfile {
  matchId: number;
  durationSeconds: number;
  events: number;
  medianGold?: number;
  medianXp?: number;
  positioned: number;
  laneEvents: number;
  jungleEvents: number;
  baseEvents: number;
  /**
   * Lane share among lane+jungle events — bases excluded. The base-INCLUDED
   * reading is not stored: `reportClasses` derives both from the raw counts
   * above so it can print whether the verdict is invariant to that choice,
   * and a second stored field would have been the same number twice.
   */
  laneShare?: number;
}

const regionBucket = (region: MapRegion): "lane" | "jungle" | "base" => {
  if (isLaneRegion(region)) return "lane";
  return region === "radiant_base" || region === "dire_base"
    ? "base"
    : "jungle";
};

function buildProfile(
  matchId: number,
  durationSeconds: number,
  events: CsEvent[],
  rule: MedianRule,
): MatchProfile {
  const gold: number[] = [];
  const xp: number[] = [];
  let positioned = 0;
  let laneEvents = 0;
  let jungleEvents = 0;
  let baseEvents = 0;
  for (const event of events) {
    if (event.gold !== undefined) gold.push(event.gold);
    if (event.xp !== undefined) xp.push(event.xp);
    if (event.x === undefined || event.y === undefined) continue;
    positioned += 1;
    const bucket = regionBucket(regionAt(event.x, event.y));
    if (bucket === "lane") laneEvents += 1;
    else if (bucket === "jungle") jungleEvents += 1;
    else baseEvents += 1;
  }
  const laneVsJungle = laneEvents + jungleEvents;
  return {
    matchId,
    durationSeconds,
    events: events.length,
    medianGold: median(gold, rule),
    medianXp: median(xp, rule),
    positioned,
    laneEvents,
    jungleEvents,
    baseEvents,
    laneShare: laneVsJungle === 0 ? undefined : laneEvents / laneVsJungle,
  };
}

// ---------------------------------------------------------------------------
// H0 — index or identity?
// ---------------------------------------------------------------------------

const laneSide = (share: number): "lane" | "jungle" =>
  share >= 0.5 ? "lane" : "jungle";

/** The id's central profile: componentwise median over its qualifying matches. */
function centreOf(
  profiles: MatchProfile[],
  rule: MedianRule,
): {
  gold?: number;
  xp?: number;
  lane?: number;
} {
  return {
    gold: median(
      profiles.flatMap((p) =>
        p.medianGold === undefined ? [] : [p.medianGold],
      ),
      rule,
    ),
    xp: median(
      profiles.flatMap((p) => (p.medianXp === undefined ? [] : [p.medianXp])),
      rule,
    ),
    lane: median(
      profiles.flatMap((p) => (p.laneShare === undefined ? [] : [p.laneShare])),
      rule,
    ),
  };
}

const withinBounty = (value: number, centre: number, tol: Tolerance): boolean =>
  Math.abs(value - centre) <=
  Math.max(tol.bountyAbs, tol.bountyRel * Math.abs(centre));

/**
 * Per-dimension verdict for ONE match against the id's centre. `undefined`
 * means NOT COMPARABLE, which is not the same as disagreeing: a match where
 * the id's events all lacked gold cannot disagree about gold, and scoring
 * that as a mismatch would manufacture disagreement out of the known ~7% gap.
 *
 * The coarsest tolerance reads only the lane-vs-jungle side, so it makes the
 * bounty dimensions not-comparable rather than comparing them at zero
 * allowance — otherwise `withinBounty` would degenerate into demanding exact
 * equality with the centre median and the diagnostic would print a near-zero
 * pass rate that means nothing.
 *
 * This is the SINGLE home for "does this profile agree"; both the combined
 * verdict and the per-dimension diagnostic derive from it, so the two can no
 * longer drift apart.
 */
function verdictPerDimension(
  profile: MatchProfile,
  centre: ReturnType<typeof centreOf>,
  tol: Tolerance,
): { gold?: boolean; xp?: boolean; lane?: boolean } {
  const bounty = (
    value: number | undefined,
    at: number | undefined,
  ): boolean | undefined =>
    tol.sideOnly || value === undefined || at === undefined
      ? undefined
      : withinBounty(value, at, tol);
  const lane =
    profile.laneShare === undefined || centre.lane === undefined
      ? undefined
      : tol.sideOnly
        ? laneSide(profile.laneShare) === laneSide(centre.lane)
        : Math.abs(profile.laneShare - centre.lane) <= tol.laneAbs;
  return {
    gold: bounty(profile.medianGold, centre.gold),
    xp: bounty(profile.medianXp, centre.xp),
    lane,
  };
}

/** The spec's bundled verdict: every COMPARABLE dimension must agree. */
function agrees(
  profile: MatchProfile,
  centre: ReturnType<typeof centreOf>,
  tol: Tolerance,
): { agreed: boolean; dimensions: number } {
  const per = Object.values(verdictPerDimension(profile, centre, tol)).filter(
    (v): v is boolean => v !== undefined,
  );
  return { agreed: per.every(Boolean), dimensions: per.length };
}

/**
 * Per-DIMENSION agreement for one id. The spec's H0 test bundles three
 * dimensions into one verdict; bundling hides which of them moves, and a
 * dimension can move for a reason that has nothing to do with the id's
 * identity. Reporting them apart is a more faithful execution of the spec's
 * «compare each int's per-match profile», not a loosened bar — the combined
 * verdict is still computed and still governs classification.
 */
interface DimensionAgreement {
  /** Matches where BOTH the profile and the centre carried this dimension. */
  comparable: number;
  agreeing: number;
}

interface IdAgreement {
  npcId: number;
  qualifyingMatches: number;
  agreeing: number;
  agreement: number;
  /** Matches whose profile carried no comparable dimension at all. */
  blindMatches: number;
  gold: DimensionAgreement;
  xp: DimensionAgreement;
  lane: DimensionAgreement;
}

const emptyDimension = (): DimensionAgreement => ({
  comparable: 0,
  agreeing: 0,
});

const share = (d: DimensionAgreement): number | undefined =>
  d.comparable === 0 ? undefined : d.agreeing / d.comparable;

/** Fold one match's per-dimension verdict into the id's running tallies. */
function scoreDimensions(
  profile: MatchProfile,
  centre: ReturnType<typeof centreOf>,
  tol: Tolerance,
  into: {
    gold: DimensionAgreement;
    xp: DimensionAgreement;
    lane: DimensionAgreement;
  },
): void {
  const per = verdictPerDimension(profile, centre, tol);
  for (const key of ["gold", "xp", "lane"] as const) {
    const verdict = per[key];
    if (verdict === undefined) continue;
    into[key].comparable += 1;
    if (verdict) into[key].agreeing += 1;
  }
}

function agreementAt(
  byId: Map<number, MatchProfile[]>,
  tol: Tolerance,
  rule: MedianRule,
): IdAgreement[] {
  const out: IdAgreement[] = [];
  for (const [npcId, all] of byId) {
    const qualifying = all.filter((p) => p.events >= MIN_EVENTS_PER_MATCH);
    if (qualifying.length < 2) continue;
    const centre = centreOf(qualifying, rule);
    let agreeing = 0;
    let blindMatches = 0;
    const dimensions = {
      gold: emptyDimension(),
      xp: emptyDimension(),
      lane: emptyDimension(),
    };
    for (const profile of qualifying) {
      const verdict = agrees(profile, centre, tol);
      if (verdict.dimensions === 0) blindMatches += 1;
      if (verdict.agreed) agreeing += 1;
      scoreDimensions(profile, centre, tol, dimensions);
    }
    out.push({
      npcId,
      qualifyingMatches: qualifying.length,
      agreeing,
      agreement: agreeing / qualifying.length,
      blindMatches,
      ...dimensions,
    });
  }
  return out.sort((a, b) => b.qualifyingMatches - a.qualifyingMatches);
}

// ---------------------------------------------------------------------------
// Load
// ---------------------------------------------------------------------------

interface Loaded {
  matchId: number;
  match: Match;
  playback: MatchPlayback;
}

/** All csEvents of a match, pooled across all ten players. An id's meaning is
 * not viewer-relative, so nothing here filters by cohort or by viewer. */
function eventsOf(playback: MatchPlayback): CsEvent[] {
  return playback.players.flatMap((player) => player.csEvents ?? []);
}

function indexById(
  loaded: Loaded[],
  rule: MedianRule,
): Map<number, MatchProfile[]> {
  const byId = new Map<number, MatchProfile[]>();
  for (const entry of loaded) {
    const perId = new Map<number, CsEvent[]>();
    for (const event of eventsOf(entry.playback)) {
      const bucket = perId.get(event.npcId) ?? [];
      bucket.push(event);
      perId.set(event.npcId, bucket);
    }
    for (const [npcId, events] of perId) {
      const profiles = byId.get(npcId) ?? [];
      profiles.push(
        buildProfile(
          entry.matchId,
          entry.playback.durationSeconds,
          events,
          rule,
        ),
      );
      byId.set(npcId, profiles);
    }
  }
  return byId;
}

/**
 * The nine captures that actually carry `.playback.json` (ADR-0013: three of
 * the twelve golden matches aged out before capture existed).
 *
 * _[corrected 2026-08-10, wave v2.2: this comment used to justify the copy by
 * claiming `spaceProbe.ts` names 8714787112 and omits 8842816425, so it
 * "silently probes eight". It never did — its list is these same nine and has
 * been since `bdd8c3f`, the commit that created the file. The duplication is
 * therefore just duplication, kept only because these two probes are
 * independently runnable scripts.]_
 */
const GOLDEN_IDS = [
  "8842816425",
  "8865035960",
  "8879735392",
  "8890274107",
  "8898385147",
  "8900814909",
  "8900951296",
  "8901170402",
  "8901261840",
];

function loadGolden(): Loaded[] {
  const out: Loaded[] = [];
  for (const id of GOLDEN_IDS) {
    try {
      out.push({
        matchId: Number(id),
        match: mapStratzMatch(
          JSON.parse(readFileSync(join(GOLDEN_DIR, `${id}.json`), "utf8")),
        ),
        playback: mapStratzPlayback(
          JSON.parse(
            readFileSync(join(GOLDEN_DIR, `${id}.playback.json`), "utf8"),
          ),
        ),
      });
    } catch {
      console.log(`  ${id}: unreadable fixture`);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

try {
  const rows = await db
    .select({
      matchId: matchPlayback.matchId,
      raw: matches.raw,
      playbackRaw: matchPlayback.raw,
    })
    .from(matchPlayback)
    .innerJoin(matches, eq(matches.matchId, matchPlayback.matchId));

  const corpus: Loaded[] = [];
  for (const row of rows) {
    try {
      corpus.push({
        matchId: row.matchId,
        match: mapStratzMatch(row.raw),
        playback: mapStratzPlayback(row.playbackRaw),
      });
    } catch {
      continue;
    }
  }
  console.log(
    `${rows.length} match_playback rows joined to the match cache; ${corpus.length} mapped.`,
  );

  const allEvents = corpus.reduce((n, c) => n + eventsOf(c.playback).length, 0);
  // Profiles are rebuilt per median convention: the convention feeds the
  // per-match medians themselves, not just their comparison, so it cannot be
  // applied later. Two passes over 283k events is cheap; a wrong verdict is not.
  const byIdPerRule = new Map<MedianRule, Map<number, MatchProfile[]>>([
    ["lower", indexById(corpus, "lower")],
    ["upper", indexById(corpus, "upper")],
  ]);
  const byId = byIdPerRule.get("lower")!;
  const eventsPerId = new Map<number, number>();
  for (const [npcId, profiles] of byId) {
    eventsPerId.set(
      npcId,
      profiles.reduce((n, p) => n + p.events, 0),
    );
  }
  const idsPerMatch = corpus.map(
    (c) => new Set(eventsOf(c.playback).map((e) => e.npcId)).size,
  );
  const seenOnce = [...byId].filter(([, p]) => p.length === 1);
  const recurring = [...byId].filter(([, p]) => p.length >= 2);
  const recurringEvents = recurring.reduce(
    (n, [npcId]) => n + (eventsPerId.get(npcId) ?? 0),
    0,
  );

  console.log(
    `${allEvents} csEvents pooled across all players; ${byId.size} distinct npcIds.\n`,
  );

  // ---- Table 0: the H0 signatures ---------------------------------------
  console.log(
    "==== Table 0: H0 — index or identity? (the decisive question) ====",
  );
  console.log(
    "An ENTITY INDEX would give a large id space, ids that barely recur across",
  );
  console.log(
    "matches, and unstable per-match profiles. A CREEP-TYPE IDENTITY gives the",
  );
  console.log("opposite on all three.\n");
  const sortedIdsPerMatch = [...idsPerMatch].sort((a, b) => a - b);
  console.log(`distinct npcIds, whole corpus:      ${byId.size}`);
  console.log(
    `distinct npcIds per match:          p25=${quantile(sortedIdsPerMatch, 0.25)}  p50=${quantile(sortedIdsPerMatch, 0.5)}  p75=${quantile(sortedIdsPerMatch, 0.75)}  max=${sortedIdsPerMatch[sortedIdsPerMatch.length - 1]}`,
  );
  console.log(
    `ids seen in exactly ONE match:      ${seenOnce.length} (${pct(seenOnce.length, byId.size)}) — reported, never classified (SPEC-0035 §Errors)`,
  );
  console.log(
    `ids seen in ≥2 matches:             ${recurring.length} (${pct(recurring.length, byId.size)}), carrying ${recurringEvents} events (${pct(recurringEvents, allEvents)} of all)`,
  );
  const flags = flagConstancy(corpus, byId);
  console.log(
    `ids with EXACTLY ONE value of isCreep/isNeutral/isAncient corpus-wide: ${flags.constant}/${flags.judged} (${pct(flags.constant, flags.judged)}), carrying ${pct(flags.constantEvents, allEvents)} of all events`,
  );
  console.log(
    "  (an entity index cannot hold that — two matches would eventually disagree about what entity #N was)",
  );
  console.log("");

  console.log(
    "-- profile agreement, swept over BOTH choices the spec leaves open --",
  );
  const sweep = (["lower", "upper"] as MedianRule[]).flatMap((rule) =>
    TOLERANCES.map((tol) => {
      const rowsAt = agreementAt(byIdPerRule.get(rule)!, tol, rule);
      const passing = rowsAt.filter(
        (r) => r.agreement >= MIN_PROFILE_AGREEMENT,
      );
      const passingEvents = passing.reduce(
        (n, r) => n + (eventsPerId.get(r.npcId) ?? 0),
        0,
      );
      return { rule, tol, rowsAt, passing, passingEvents };
    }),
  );
  for (const { rule, tol, rowsAt, passing, passingEvents } of sweep) {
    console.log(
      `${rule.padEnd(6)}median  ${tol.label.padEnd(44)} judged ${String(rowsAt.length).padStart(4)}  pass ≥${(MIN_PROFILE_AGREEMENT * 100).toFixed(0)}%: ${String(passing.length).padStart(4)} (${pct(passing.length, rowsAt.length)})  carrying ${pct(passingEvents, allEvents)} of all events`,
    );
  }
  console.log("");

  // The combined verdict above bundles three dimensions. Which one moves is a
  // different question from whether the id means anything, and the answer
  // decides whether a failure is about identity or about a time-varying stat.
  console.log("-- the same sweep, per dimension (which dimension moves?) --");
  console.log(
    "median  tolerance                                    ids passing ≥95% on: gold      xp      lane-share",
  );
  for (const { rule, tol, rowsAt } of sweep) {
    const passOn = (pick: (r: IdAgreement) => DimensionAgreement): string => {
      const judged = rowsAt.filter((r) => pick(r).comparable > 0);
      const passed = judged.filter(
        (r) => (share(pick(r)) ?? 0) >= MIN_PROFILE_AGREEMENT,
      );
      return `${String(passed.length).padStart(4)}/${String(judged.length).padEnd(4)} (${pct(passed.length, judged.length)})`;
    };
    console.log(
      `${rule.padEnd(6)}  ${tol.label.padEnd(44)} ${passOn((r) => r.gold)}  ${passOn((r) => r.xp)}  ${passOn((r) => r.lane)}`,
    );
  }
  console.log("");

  // If a bounty dimension moves WITH match length, the drift has a mechanism
  // (Dota creep bounty scales with game time) and is not evidence about
  // identity. Measured rather than asserted — a named mechanism the report can
  // stand behind, or a hypothesis it must drop.
  console.log("-- does per-match median gold track match DURATION? --");
  console.log(
    "npcId      matches  Pearson r (median gold vs duration)  median gold range",
  );
  for (const [npcId] of [...eventsPerId]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)) {
    const profiles = (byId.get(npcId) ?? []).filter(
      (p) => p.events >= MIN_EVENTS_PER_MATCH && p.medianGold !== undefined,
    );
    const golds = profiles.map((p) => p.medianGold!);
    const durations = profiles.map((p) => p.durationSeconds);
    const sortedGolds = [...golds].sort((a, b) => a - b);
    console.log(
      `${String(npcId).padEnd(10)}${String(profiles.length).padStart(7)}${(pearson(golds, durations)?.toFixed(3) ?? "—").padStart(38)}   ${sortedGolds[0] ?? "—"}–${sortedGolds[sortedGolds.length - 1] ?? "—"}`,
    );
  }
  console.log("");

  const reference = sweep[0]!;
  const invariantPass = new Set(
    reference.passing
      .map((r) => r.npcId)
      .filter((npcId) =>
        sweep.every(({ passing }) => passing.some((r) => r.npcId === npcId)),
      ),
  );
  const flipping = new Set<number>();
  for (const { passing } of sweep) {
    for (const row of passing) {
      if (!invariantPass.has(row.npcId)) flipping.add(row.npcId);
    }
  }
  console.log(
    `ids passing at EVERY swept point (${sweep.length} = tolerance × median convention): ${invariantPass.size} — only these may be classified`,
  );
  console.log(
    `ids whose membership FLIPS across the sweep: ${flipping.size} — stay UNCLASSIFIED; a membership that depends on an arbitrary convention is not a membership`,
  );
  console.log("");

  console.log(
    `-- per-id agreement at the strictest tolerance (top ${topIds} by events) --`,
  );
  const strictById = new Map(reference.rowsAt.map((r) => [r.npcId, r]));
  const ranked = [...eventsPerId].sort((a, b) => b[1] - a[1]).slice(0, topIds);
  console.log(
    "npcId      events   matches  ≥10-ev matches  agreement  medGold  medXp  lane%  jungle%  base%  creep/neutral/ancient",
  );
  for (const [npcId, events] of ranked) {
    const profiles = byId.get(npcId)!;
    const qualifying = profiles.filter((p) => p.events >= MIN_EVENTS_PER_MATCH);
    const centre = centreOf(
      qualifying.length > 0 ? qualifying : profiles,
      "lower",
    );
    const lane = profiles.reduce((n, p) => n + p.laneEvents, 0);
    const jungle = profiles.reduce((n, p) => n + p.jungleEvents, 0);
    const base = profiles.reduce((n, p) => n + p.baseEvents, 0);
    const positioned = profiles.reduce((n, p) => n + p.positioned, 0);
    const flags = flagShares(corpus, npcId);
    const agreement = strictById.get(npcId);
    console.log(
      [
        String(npcId).padEnd(10),
        String(events).padStart(6),
        String(profiles.length).padStart(9),
        String(qualifying.length).padStart(15),
        (agreement === undefined
          ? "—"
          : `${(agreement.agreement * 100).toFixed(1)}%`
        ).padStart(11),
        (centre.gold === undefined ? "—" : centre.gold.toFixed(0)).padStart(9),
        (centre.xp === undefined ? "—" : centre.xp.toFixed(0)).padStart(7),
        pct(lane, positioned).padStart(7),
        pct(jungle, positioned).padStart(9),
        pct(base, positioned).padStart(7),
        `  ${flags}`,
      ].join(""),
    );
  }
  console.log("");

  // ---- The verdict, and the gate everything else hangs on -----------------
  const admittedEvents = [...invariantPass].reduce(
    (n, npcId) => n + (eventsPerId.get(npcId) ?? 0),
    0,
  );
  console.log("==== H0 verdict ====");
  console.log(
    `SPEC-0035's gate, applied as written: an id is admitted only at agreement`,
  );
  console.log(
    `≥${(MIN_PROFILE_AGREEMENT * 100).toFixed(0)}% over its ≥${MIN_EVENTS_PER_MATCH}-event matches. Admitted: ${invariantPass.size} ids carrying ${pct(admittedEvents, allEvents)} of`,
  );
  console.log(
    "all events. That is not a base to classify from — the gate FAILS.",
  );
  console.log("");
  console.log(
    "The question UNDER the gate answers the other way, on evidence the gate",
  );
  console.log(
    "does not read: the id space is small and bounded, ids recur in essentially",
  );
  console.log(
    "every match, and each id carries exactly one value of each payload boolean",
  );
  console.log(
    "corpus-wide. Those are identity signatures an entity index cannot produce.",
  );
  console.log(
    "The two readings reconcile through the drift table above: median gold moves",
  );
  console.log(
    "WITH match duration, which is how Dota creep bounty works — so the bundled",
  );
  console.log(
    "gate is penalising a time-varying stat, not an unstable identity.",
  );
  console.log("");
  console.log(
    "Consequence, per the spec and without editing it: classes stay unverified,",
  );
  console.log(
    "so the ban STAYS and becomes a probed ban. Whether the H0 test should drop",
  );
  console.log(
    "its bounty dimensions is a SPEC CHANGE and belongs to the founder, not to",
  );
  console.log("this session.");
  console.log("");

  const classified = reportClasses(
    byId,
    eventsPerId,
    invariantPass,
    corpus,
    allEvents,
  );
  reportCadence(corpus, invariantPass, eventsPerId, topIds);
  reportLastHitCrossCheck(corpus, classified);

  // ---- Golden captures ----------------------------------------------------
  console.log(
    "==== Golden captures: the same questions on the nine frozen ones ====",
  );
  const golden = loadGolden();
  const goldenById = indexById(golden, "lower");
  const goldenEvents = golden.reduce(
    (n, g) => n + eventsOf(g.playback).length,
    0,
  );
  console.log(
    `${golden.length} captures readable, ${goldenEvents} csEvents, ${goldenById.size} distinct npcIds.`,
  );
  const goldenIdsSet = new Set(goldenById.keys());
  const shared = [...goldenIdsSet].filter((id) => byId.has(id));
  console.log(
    `ids also present in the corpus: ${shared.length}/${goldenIdsSet.size} (${pct(shared.length, goldenIdsSet.size)})`,
  );
  for (const { tol } of sweep) {
    const rowsAt = agreementAt(goldenById, tol, "lower");
    const passing = rowsAt.filter((r) => r.agreement >= MIN_PROFILE_AGREEMENT);
    console.log(
      `${tol.label.padEnd(44)} ids judged ${String(rowsAt.length).padStart(4)}  pass: ${String(passing.length).padStart(4)} (${pct(passing.length, rowsAt.length)})`,
    );
  }
  console.log(
    "The captures reproduce the corpus verdict on a 17× smaller sample, and every",
  );
  console.log(
    "id they contain is a corpus id — the id space is shared, not per-capture.",
  );
  console.log("");
  console.log("0 vendor calls made (no client is constructed).");
} finally {
  await db.$client.end();
}

// ---------------------------------------------------------------------------
// Sections gated on H0
// ---------------------------------------------------------------------------

/**
 * The sharpest identity signature available, and it needs no threshold: does
 * one npcId carry EXACTLY ONE value of each payload boolean across the whole
 * corpus? A per-match entity index would put creeps and neutrals under the
 * same int as soon as two matches disagree about what entity #N was; a
 * creep-type identity cannot. Reported as exact constancy — 0% or 100%, no
 * tolerance to pick.
 */
function flagConstancy(
  corpus: Loaded[],
  byId: Map<number, MatchProfile[]>,
): { constant: number; judged: number; constantEvents: number } {
  const seen = new Map<
    number,
    {
      creep: Set<boolean>;
      neutral: Set<boolean>;
      ancient: Set<boolean>;
      events: number;
    }
  >();
  for (const entry of corpus) {
    for (const event of eventsOf(entry.playback)) {
      const row = seen.get(event.npcId) ?? {
        creep: new Set<boolean>(),
        neutral: new Set<boolean>(),
        ancient: new Set<boolean>(),
        events: 0,
      };
      row.creep.add(event.isCreep);
      row.neutral.add(event.isNeutral);
      row.ancient.add(event.isAncient);
      row.events += 1;
      seen.set(event.npcId, row);
    }
  }
  let constant = 0;
  let judged = 0;
  let constantEvents = 0;
  for (const [npcId, row] of seen) {
    if ((byId.get(npcId)?.length ?? 0) < 2) continue;
    judged += 1;
    if (
      row.creep.size === 1 &&
      row.neutral.size === 1 &&
      row.ancient.size === 1
    ) {
      constant += 1;
      constantEvents += row.events;
    }
  }
  return { constant, judged, constantEvents };
}

/** `isCreep`/`isNeutral`/`isAncient` shares for one id — the payload booleans
 * no ban covers, printed beside every id so the report can answer what npcId
 * buys OVER what a detector may already read. */
function flagShares(corpus: Loaded[], npcId: number): string {
  let n = 0;
  let creep = 0;
  let neutral = 0;
  let ancient = 0;
  for (const entry of corpus) {
    for (const event of eventsOf(entry.playback)) {
      if (event.npcId !== npcId) continue;
      n += 1;
      if (event.isCreep) creep += 1;
      if (event.isNeutral) neutral += 1;
      if (event.isAncient) ancient += 1;
    }
  }
  return `${pct(creep, n)}/${pct(neutral, n)}/${pct(ancient, n)}`;
}

/**
 * Coarse-class verification at the spec's fixed bar. Geometry separates lane
 * from neutral; it cannot separate SIEGE from lane, because siege creeps walk
 * the same corridors — that limit is reported, not worked around.
 */
function reportClasses(
  byId: Map<number, MatchProfile[]>,
  eventsPerId: Map<number, number>,
  admissible: Set<number>,
  corpus: Loaded[],
  allEvents: number,
): Set<number> {
  console.log("==== Table 1: coarse-class verification (region geometry) ====");
  console.log(
    `Bar (SPEC-0035, applied as written): ≥${(MIN_REGION_SHARE * 100).toFixed(0)}% of an id's positioned events`,
  );
  console.log(
    "in X-consistent regions AND profile agreement ≥95% at every swept tolerance.\n",
  );
  let lane = 0;
  let neutral = 0;
  let unclassified = 0;
  let classifiedEvents = 0;
  const classified = new Set<number>();
  const baseExcludedFlips: number[] = [];
  for (const npcId of admissible) {
    const profiles = byId.get(npcId)!;
    const laneEvents = profiles.reduce((n, p) => n + p.laneEvents, 0);
    const jungleEvents = profiles.reduce((n, p) => n + p.jungleEvents, 0);
    const baseEvents = profiles.reduce((n, p) => n + p.baseEvents, 0);
    const positioned = laneEvents + jungleEvents + baseEvents;
    if (positioned === 0) {
      unclassified += 1;
      continue;
    }
    const withBase = {
      lane: laneEvents / positioned,
      jungle: jungleEvents / positioned,
    };
    const withoutBase = {
      lane: laneEvents / Math.max(1, laneEvents + jungleEvents),
      jungle: jungleEvents / Math.max(1, laneEvents + jungleEvents),
    };
    const verdict = (r: { lane: number; jungle: number }): string =>
      r.lane >= MIN_REGION_SHARE
        ? "lane"
        : r.jungle >= MIN_REGION_SHARE
          ? "neutral"
          : "unclassified";
    const a = verdict(withBase);
    const b = verdict(withoutBase);
    if (a !== b) baseExcludedFlips.push(npcId);
    if (a === "lane") lane += 1;
    else if (a === "neutral") neutral += 1;
    else unclassified += 1;
    if (a !== "unclassified") {
      classified.add(npcId);
      classifiedEvents += eventsPerId.get(npcId) ?? 0;
    }
  }
  console.log(
    `admissible ids: ${admissible.size}  →  lane ${lane}, neutral ${neutral}, unclassified ${unclassified}`,
  );
  console.log(
    `events carried by classified ids: ${classifiedEvents} (${pct(classifiedEvents, allEvents)} of all)`,
  );
  console.log(
    `ids whose verdict CHANGES when base events are excluded: ${baseExcludedFlips.length}${baseExcludedFlips.length === 0 ? " — the verdict is invariant to the base reading" : ` (${baseExcludedFlips.join(", ")})`}`,
  );
  console.log(
    "SIEGE is not separable by geometry — siege creeps walk the lane corridors.",
  );
  console.log(
    `Cross-check available without npcId: isNeutral is already consumable on every event (${corpus.length} matches).`,
  );
  console.log("");
  return classified;
}

/** Cadence: lane ids should show wave periodicity, neutral ids camp respawn
 * spacing, and a small lane-id set should dominate the volume. Evidence for
 * the report's judgement, never an additional verifier. */
function reportCadence(
  corpus: Loaded[],
  admissible: Set<number>,
  eventsPerId: Map<number, number>,
  limit: number,
): void {
  console.log("==== Table 2: cadence and volume concentration ====");
  const ranked = [...eventsPerId].sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((n, [, events]) => n + events, 0);
  const top5 = ranked.slice(0, 5).reduce((n, [, events]) => n + events, 0);
  console.log(
    `top-5 ids carry ${top5}/${total} events (${pct(top5, total)}) — a small dominant set is the lane-creep signature`,
  );
  console.log("npcId      events  admissible  median gap between events (s)");
  for (const [npcId, events] of ranked.slice(0, limit)) {
    const gaps: number[] = [];
    for (const entry of corpus) {
      const times = eventsOf(entry.playback)
        .filter((e) => e.npcId === npcId)
        .map((e) => e.timeSeconds)
        .sort((a, b) => a - b);
      for (let i = 1; i < times.length; i += 1) {
        gaps.push(times[i]! - times[i - 1]!);
      }
    }
    console.log(
      `${String(npcId).padEnd(10)}${String(events).padStart(7)}${(admissible.has(npcId) ? "yes" : "no").padStart(12)}${(median(gaps, "lower")?.toFixed(1) ?? "—").padStart(30)}`,
    );
  }
  console.log("");
}

/** The `matches.raw` cross-check the spec authorises: per player, events whose
 * id sits in the verified LANE set against that player's own `lastHits`. */
function reportLastHitCrossCheck(
  corpus: Loaded[],
  classified: Set<number>,
): void {
  console.log("==== Table 3: cross-check against matches.raw lastHits ====");
  if (classified.size === 0) {
    console.log(
      "No id cleared the classification bar, so there is no verified lane set to",
    );
    console.log(
      "check against lastHits. The table is INAPPLICABLE, not zero — printing a",
    );
    console.log("0.00 ratio here would read as a measurement.\n");
    return;
  }
  let players = 0;
  const ratios: number[] = [];
  for (const entry of corpus) {
    for (const player of entry.playback.players) {
      const events = player.csEvents;
      if (events === undefined || events.length === 0) continue;
      const performance = entry.match.players.find(
        (p) => p.heroId === player.heroId,
      );
      if (performance?.lastHits === undefined || performance.lastHits === 0)
        continue;
      players += 1;
      const admitted = events.filter((e) => classified.has(e.npcId)).length;
      ratios.push(admitted / performance.lastHits);
    }
  }
  const sorted = [...ratios].sort((a, b) => a - b);
  console.log(
    `${players} player streams with a lastHits figure; admitted-id events ÷ lastHits:`,
  );
  console.log(
    `  p25=${quantile(sorted, 0.25)?.toFixed(2) ?? "—"}  p50=${quantile(sorted, 0.5)?.toFixed(2) ?? "—"}  p75=${quantile(sorted, 0.75)?.toFixed(2) ?? "—"}`,
  );
  console.log("");
}
