import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { sql } from "drizzle-orm";

import {
  type DerivedDamageEvent,
  type MechanicFacts,
  type MechanicSnapshot,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createPostgresDerivedReplayReader } from "../corpus/derivedReplayReader";
import { readParsedReplay } from "../corpus/readDerivedPlayback";
import {
  agreementOf,
  behaviorBitSet,
  behaviorBitsPresent,
  burstEndingAt,
  decileOf,
  liftOf,
  percentileOf,
  pooledDecileEdges,
  survivedBursts,
  type LabelledKey,
  type Stratum,
} from "../corpus/saveItemWindow";
import { corpusLabels } from "../db/schema";
import { createDb } from "../db";
import { derivedStreamColumn, rawResidueColumn } from "../db/derivedPayload";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:save-item-window     # 0 vendor calls, writes nothing
 * ```
 *
 * SPEC-0066 §A and §B — two gates, either of which STOPS the spec.
 *
 *  - **§A** decodes Valve's `behavior` bitmask FROM DATA or fails. The field is
 *    banked and deliberately undecoded (`MechanicFacts.behavior`: «the names of
 *    those bits are recalled rather than read»), and without a decode «zero uses»
 *    cannot be told from «passive item» — which is the normal state of 156 of
 *    the 219 measured keys. The bar is ≥95% agreement over the labelled set on a
 *    single bit or a disjunction of two. **There is no fallback list** (founder
 *    decision, recorded in the spec): if the decode fails, that failure is the
 *    result.
 *  - **§B** builds the save-item FAMILY from that decode plus a measured filter,
 *    then asks whether «owned it and did not press it» SELECTS the deaths
 *    against a control drawn from the same player-matches.
 *
 * **0 vendor calls, structurally**: no vendor client is constructed in this
 * file. It reads the `matches` jsonb cache, `match_replay_derived` and
 * `corpus_labels`, and writes nothing. It touches nothing under
 * `packages/core/src/analysis`, so its coaching-rate delta is ZERO by
 * construction rather than by measurement.
 *
 * **Every threshold below was fixed by the approved spec before these numbers
 * existed.** This file may not invent, widen or re-read one.
 *
 * **The denominator names the STREAM, never the parse.** `derivedIsComplete`
 * means positions plus the creep log and covers ~1,154 matches; the item,
 * damage and modifier streams are forward-only and never backfilled, and far
 * fewer rows carry them. Each population is printed.
 */

// --- §A, pre-registered ------------------------------------------------------

/** SPEC-0053 §A.2's reporting floor, reused so the labelled set is the same
 * construction rather than a new one. */
const ACTIVATION_MIN_OWNERS = 30;
/** «Below 1.0% of its owners counts as NEVER for the gate» — one threshold,
 * fixed by the spec, aimed at the named `item_ultimate_scepter` contradiction
 * (2 activations in 644 owners). */
const NOISE_FLOOR_SHARE = 0.01;
const GATE_MIN_AGREEMENT = 0.95;
/** What SPEC-0053 §A.2 measured on 2026-08-12, printed beside today's figures
 * because the corpus has grown since and the pre-registered thing is the
 * construction, not the integer (founder decision, this session). */
const SPEC_0053_LABELLED_KEYS = 219;
const SPEC_0053_PASSIVE_KEYS = 156;

// --- §B.1, pre-registered ----------------------------------------------------

/** The measured ceiling of a genuinely activated item: BKB tops out at 14,
 * a consumable at 33, and Power Treads reach p90 81 / max 420 (SPEC-0053 §A.1).
 * Armlet is a toggle AND a survival item, so this rule has a real cost. */
const TOGGLE_MAX_P90 = 14;
const SAME_TEAM_MIN_SHARE = 0.9;
const DURATION_MIN_SHARE = 0.9;
/** An item's modifier `add` must fall this close to an `ITEM` entry for the
 * same key by the same hero, or the join that defines conditions 3–4 is not
 * the join we think it is. The spec's rule on the result is «a key whose
 * modifiers NEVER pair to its own uses is reported and dropped» — never, i.e.
 * zero, and no share threshold is invented here to soften it. */
const PAIRING_WINDOW_SECONDS = 2.0;

// --- §B.2 / §B.3, pre-registered ---------------------------------------------

const BURST_GAP_SECONDS = 2.0;
const BURST_GAP_SWEEP = [1.0, 2.0, 3.0] as const;
/** SPEC-0049's window: no burst reaches further back than this. */
const BURST_CAP_SECONDS = 10;
const REACTABLE_MIN_SECONDS = 1.0;
const REACTABLE_SWEEP = [0.5, 1.0, 1.5, 2.0, 3.0] as const;
/** SPEC-0053 §A.3's floor. Clearing it proves nothing — all three of its
 * triggers cleared theirs at 33.3, 13.1 and 53.9 per 100 and still died. */
const FIRE_MIN_PER_100 = 3;
/** Percentage points of stratified lift, and its sign must survive all three
 * controls. */
const LIFT_MIN_POINTS = 10;
const HERO_CELL_MIN = 20;
/** «<15:00 / 15–30 / 30:00+» as the spec words it. Deliberately NOT
 * `phases.ts`'s 600/1500 — those are laning/mid boundaries answering a
 * different question. */
const PHASE_EDGES = [900, 1800] as const;

// --- helpers -----------------------------------------------------------------

const pct = (n: number, of: number): string =>
  of === 0 ? "n/a" : `${((n / of) * 100).toFixed(1)}%`;

const per100 = (n: number, of: number): string =>
  of === 0 ? "n/a" : ((n / of) * 100).toFixed(1);

const points = (value: number): string =>
  `${value >= 0 ? "+" : ""}${value.toFixed(1)} pp`;

function loadSnapshot(): MechanicSnapshot {
  return JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json"),
      "utf8",
    ),
  ) as MechanicSnapshot;
}

/** Same three families every cohort-reporting probe uses. */
function familyOf(cohort: string | undefined): string {
  if (cohort === undefined) return "unlabelled";
  if (cohort.startsWith("account:")) return "account";
  if (cohort.startsWith("public:")) return "public";
  return cohort;
}

const phaseOfClock = (seconds: number): string =>
  seconds < PHASE_EDGES[0]
    ? "<15:00"
    : seconds < PHASE_EDGES[1]
      ? "15–30"
      : "30:00+";

/** Ascending times, and «is any of them inside [from, to]». */
function anyWithin(
  times: readonly number[],
  from: number,
  to: number,
): boolean {
  let low = 0;
  let high = times.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const at = times[mid] ?? 0;
    if (at < from) low = mid + 1;
    else if (at > to) high = mid - 1;
    else return true;
  }
  return false;
}

/** The exclusion every damage consumer in this repo shares: illusions, self
 * damage and buildings are not the hero taking a hit. */
const isHeroIncoming = (event: DerivedDamageEvent): boolean =>
  event.targetHeroId !== undefined &&
  event.targetIsIllusion !== true &&
  event.targetIsSelf !== true &&
  event.targetIsBuilding !== true;

// --- bootstrap ---------------------------------------------------------------

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}

const snapshot = loadSnapshot();
const itemFacts = new Map<string, MechanicFacts>();
for (const facts of Object.values(snapshot.items))
  itemFacts.set(facts.name, facts);

const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);
const replays = createPostgresDerivedReplayReader(db);

const labelRows = await db
  .select({ matchId: corpusLabels.matchId, cohort: corpusLabels.cohort })
  .from(corpusLabels);
const cohortsOf = new Map<number, string[]>();
for (const row of labelRows) {
  const list = cohortsOf.get(row.matchId) ?? [];
  list.push(row.cohort);
  cohortsOf.set(row.matchId, list);
}

// Since SPEC-0085 (01.3-07) a decomposed row's streams may live in their own
// columns rather than in `raw` — either shape counts as present (CR-01 fix,
// the same pattern `disableCrowdProbe.ts` already uses), ANDed per stream on
// the same terms the old `?&` array test intended. `rawColumn` and the two
// item-stream predicates are reused by pass two below, which adds its own
// two.
const rawColumn = rawResidueColumn();
const itemPurchasesPresent = sql`(jsonb_exists(${rawColumn}, 'itemPurchases') OR ${derivedStreamColumn("itemPurchases")} IS NOT NULL)`;
const itemUsesPresent = sql`(jsonb_exists(${rawColumn}, 'itemUses') OR ${derivedStreamColumn("itemUses")} IS NOT NULL)`;

const passOneRows = await db.execute<{ match_id: string }>(
  sql`select match_id::text from match_replay_derived
      where ${itemPurchasesPresent} AND ${itemUsesPresent}
      order by match_id`,
);

console.log(`# SPEC-0066 §A/§B — bought, but not used in the window`);
console.log(
  `\nPatch \`${snapshot.patch}\` (taken ${snapshot.takenAt}). 0 vendor calls; ` +
    `nothing written.\n`,
);

// =============================================================================
// Pass 1 — the labelled set (§A) and the family's raw material (§B.1)
// =============================================================================

const ledger = {
  passOneSwept: 0,
  uncached: 0,
  unreadable: 0,
  withPurchases: 0,
  withUses: 0,
  withDamage: 0,
  withModifiers: 0,
  withDeaths: 0,
  multiCohort: 0,
};
const passOneCohorts = new Map<string, number>();

/** owner = a (match, hero) pair that bought the key at least once. */
const owners = new Map<string, number>();
const activatedOwners = new Map<string, number>();
/** `ITEM` entries per owner-match, for the p90 toggle rule. */
const useCounts = new Map<string, number[]>();

interface ModifierStats {
  adds: number;
  sameTeam: number;
  withDuration: number;
  paired: number;
}
const modifierStats = new Map<string, ModifierStats>();
const statsFor = (key: string): ModifierStats => {
  const existing = modifierStats.get(key);
  if (existing !== undefined) return existing;
  const created = { adds: 0, sameTeam: 0, withDuration: 0, paired: 0 };
  modifierStats.set(key, created);
  return created;
};

for (const row of passOneRows) {
  const matchId = Number(row.match_id);
  ledger.passOneSwept += 1;
  const cohorts = cohortsOf.get(matchId) ?? [];
  if (cohorts.length > 1) ledger.multiCohort += 1;
  for (const label of new Set(cohorts.map(familyOf)))
    passOneCohorts.set(label, (passOneCohorts.get(label) ?? 0) + 1);
  if (cohorts.length === 0)
    passOneCohorts.set(
      "unlabelled",
      (passOneCohorts.get("unlabelled") ?? 0) + 1,
    );

  const cached = await cache.getMatch(matchId);
  if (cached === undefined || cached === null) {
    ledger.uncached += 1;
    continue;
  }
  let parsed;
  try {
    // `readParsedReplay` needs the roster, and only the cached STRATZ payload
    // knows the people behind the heroes.
    parsed = readParsedReplay(
      await replays.getDerived(matchId),
      mapStratzMatch(cached),
    );
  } catch {
    // A shape error on ONE row degrades the report by one row, never aborts.
    ledger.unreadable += 1;
    continue;
  }
  if (parsed === undefined) continue;
  if (parsed.itemPurchases !== undefined) ledger.withPurchases += 1;
  if (parsed.itemUses !== undefined) ledger.withUses += 1;
  if (parsed.damage !== undefined) ledger.withDamage += 1;
  if (parsed.modifiers !== undefined) ledger.withModifiers += 1;
  if (parsed.heroDeaths !== undefined) ledger.withDeaths += 1;

  // Indexed once per match. A per-death or per-add scan over 28,000 damage
  // entries is what exhausts an afternoon; the same lesson is written on
  // `deathStateProbe.ts:180`.
  const usesByHeroKey = new Map<string, number[]>();
  for (const use of parsed.itemUses ?? []) {
    const key = `${use.userHeroId}|${use.item}`;
    const list = usesByHeroKey.get(key) ?? [];
    list.push(use.timeSeconds);
    usesByHeroKey.set(key, list);
  }
  for (const list of usesByHeroKey.values()) list.sort((a, b) => a - b);

  const boughtHere = new Set<string>();
  for (const purchase of parsed.itemPurchases ?? [])
    boughtHere.add(`${purchase.buyerHeroId}|${purchase.item}`);

  for (const pair of boughtHere) {
    const item = pair.slice(pair.indexOf("|") + 1);
    owners.set(item, (owners.get(item) ?? 0) + 1);
    const uses = usesByHeroKey.get(pair);
    const counts = useCounts.get(item) ?? [];
    counts.push(uses?.length ?? 0);
    useCounts.set(item, counts);
    if (uses !== undefined && uses.length > 0)
      activatedOwners.set(item, (activatedOwners.get(item) ?? 0) + 1);
  }

  // §B.1 conditions 3–4 and the join check that guards them.
  for (const event of parsed.modifiers ?? []) {
    if (event.event !== "add") continue;
    const ability = event.modifierAbility;
    if (ability === undefined || !itemFacts.has(ability)) continue;
    const stats = statsFor(ability);
    stats.adds += 1;
    if (event.bearerTeam === event.sourceTeam) stats.sameTeam += 1;
    // `-1` appears in this field and nothing may treat it as a length.
    if (event.modifierDuration !== undefined && event.modifierDuration > 0)
      stats.withDuration += 1;
    if (event.bearerHeroId === undefined) continue;
    const times = usesByHeroKey.get(`${event.bearerHeroId}|${ability}`);
    if (
      times !== undefined &&
      anyWithin(
        times,
        event.timeSeconds - PAIRING_WINDOW_SECONDS,
        event.timeSeconds + PAIRING_WINDOW_SECONDS,
      )
    )
      stats.paired += 1;
  }
}

console.log(`## Coverage — by STREAM, never by parse\n`);
console.log("| population | matches |");
console.log("| --- | ---: |");
console.log(
  `| carries \`itemPurchases\` ∧ \`itemUses\` (§A) | ${ledger.passOneSwept} |`,
);
console.log(
  `| …of those, readable | ${ledger.passOneSwept - ledger.uncached - ledger.unreadable} |`,
);
console.log(`| …also carries \`damage\` | ${ledger.withDamage} |`);
console.log(`| …also carries \`modifiers\` | ${ledger.withModifiers} |`);
console.log(`| …also carries \`heroDeaths\` | ${ledger.withDeaths} |`);
console.log(
  `| skipped — uncached / unreadable | ${ledger.uncached} / ${ledger.unreadable} |`,
);

console.log(`\nCohort split of the §A population:\n`);
console.log("| cohort | matches |");
console.log("| --- | ---: |");
for (const [label, count] of [...passOneCohorts].sort((a, b) => b[1] - a[1]))
  console.log(`| ${label} | ${count} |`);
console.log(
  `\n${ledger.multiCohort} match(es) carry more than one \`corpus_labels\` row ` +
    `and are counted under each — the table sums above the population when that ` +
    `is not zero.`,
);

// =============================================================================
// §A — the behavior decode
// =============================================================================

interface LabelRow {
  item: string;
  owners: number;
  activated: number;
  share: number;
  behavior?: number;
}

const labelled: LabelRow[] = [...owners]
  .filter(([, count]) => count >= ACTIVATION_MIN_OWNERS)
  .map(([item, count]) => ({
    item,
    owners: count,
    activated: activatedOwners.get(item) ?? 0,
    share: (activatedOwners.get(item) ?? 0) / count,
    behavior: itemFacts.get(item)?.behavior,
  }))
  .sort((a, b) => a.share - b.share || b.owners - a.owners);

const missingFacts = labelled.filter((row) => row.behavior === undefined);
const gateRows = labelled.filter((row) => row.behavior !== undefined);
const zeroRows = labelled.filter((row) => row.activated === 0);
const reclassified = labelled.filter(
  (row) => row.activated > 0 && row.share < NOISE_FLOOR_SHARE,
);

console.log(`\n## §A — the labelled set, and the bitmask gate\n`);
console.log(
  `Owner = a (match, hero) pair that bought the key at least once; activated = ` +
    `that pair has ≥1 \`ITEM\` entry for it. Rows below ${ACTIVATION_MIN_OWNERS} ` +
    `owners are counted out, not hidden.\n`,
);
console.log("| measure | today | SPEC-0053, 2026-08-12 |");
console.log("| --- | ---: | ---: |");
console.log(
  `| keys clearing the ${ACTIVATION_MIN_OWNERS}-owner floor | ${labelled.length} | ${SPEC_0053_LABELLED_KEYS} |`,
);
console.log(
  `| …of those at exactly 0.0% | ${zeroRows.length} | ${SPEC_0053_PASSIVE_KEYS} |`,
);
console.log(`| bought keys seen at all | ${owners.size} | 271 |`);
console.log(
  `\nThe set is RECOMPUTED by the same construction rather than copied, because ` +
    `what the spec pre-registered is the construction and not the integer ` +
    `(founder decision). The 2026-08-12 column is the reference point, never a ` +
    `current claim — and whether the two columns agree is itself a measurement ` +
    `about how much the forward item streams have grown since.`,
);
if (missingFacts.length > 0)
  console.log(
    `\n${missingFacts.length} labelled key(s) have no row in the datafeed and ` +
      `cannot carry a \`behavior\`; they are excluded from the gate and named: ` +
      `${missingFacts.map((row) => `\`${row.item}\``).join(", ")}.`,
  );

console.log(
  `\n**The ${NOISE_FLOOR_SHARE * 100}% noise floor.** ${reclassified.length} ` +
    `key(s) activate on fewer than ${NOISE_FLOOR_SHARE * 100}% of their owners ` +
    `and count as NEVER for the gate:`,
);
if (reclassified.length === 0) console.log(`\n_(none)_`);
else {
  console.log("\n| item | owners | activated | rate |");
  console.log("| --- | ---: | ---: | ---: |");
  for (const row of reclassified)
    console.log(
      `| \`${row.item}\` | ${row.owners} | ${row.activated} | ${pct(row.activated, row.owners)} |`,
    );
}
const scepter = labelled.find((row) => row.item === "item_ultimate_scepter");
console.log(
  scepter === undefined
    ? `\n\`item_ultimate_scepter\` does not clear the owner floor in this ` +
        `population, so the named contradiction does not arise here.`
    : `\n\`item_ultimate_scepter\`: ${scepter.activated} activation(s) in ` +
        `${scepter.owners} owners (${pct(scepter.activated, scepter.owners)}), ` +
        `\`behavior = ${scepter.behavior ?? "n/a"}\` — ` +
        `${scepter.share < NOISE_FLOOR_SHARE ? "reclassified NEVER by the floor above" : "ABOVE the floor, so it counts as activated and the decode must place it"}.`,
);

// «Enumerate every bit position set by any behavior value IN THE SNAPSHOT»
// (§A method, step 2) — not just the ones the labelled set happens to use. A
// bit no labelled key sets can only score the passive base rate and cannot win,
// so this widens the candidate list rather than the result, which is the point:
// the search was not narrowed to where the answer turned out to be.
const bits = behaviorBitsPresent(
  Object.values(snapshot.items).map((facts) => facts.behavior),
);

interface Candidate {
  label: string;
  bits: number[];
}
const candidates: Candidate[] = [];
for (const bit of bits) candidates.push({ label: `bit ${bit}`, bits: [bit] });
for (let i = 0; i < bits.length; i += 1)
  for (let j = i + 1; j < bits.length; j += 1)
    candidates.push({
      label: `bit ${bits[i]} ∨ bit ${bits[j]}`,
      bits: [bits[i] ?? 0, bits[j] ?? 0],
    });

const predicts = (candidate: Candidate, behavior: number): boolean =>
  candidate.bits.some((bit) => behaviorBitSet(behavior, bit));

const scoreOf = (candidate: Candidate, withFloor: boolean) =>
  agreementOf(
    gateRows.map<LabelledKey>((row) => ({
      predicted: predicts(candidate, row.behavior ?? 0),
      activated: withFloor ? row.share >= NOISE_FLOOR_SHARE : row.activated > 0,
    })),
  );

const scored = candidates
  .map((candidate) => ({
    candidate,
    floored: scoreOf(candidate, true),
    raw: scoreOf(candidate, false),
  }))
  .sort((a, b) => b.floored.agreement - a.floored.agreement);

console.log(
  `\n### The 2×2 tables — «bit set ⇒ somebody activates it»\n\n` +
    `${bits.length} bit position(s) are set by some value in the SNAPSHOT — ` +
    `not only by the labelled set, so the search is not narrowed to where the ` +
    `answer turns out to be: ` +
    `${bits.join(", ")}. Every single bit and every two-bit disjunction is ` +
    `tried; anything wider is a per-key lookup wearing arithmetic clothes. ` +
    `Agreement is printed WITH the noise floor (which is what the gate reads) ` +
    `and WITHOUT it. The «inverted» column is what the same candidate would ` +
    `score read upside down — printed so it cannot rescue anything quietly, ` +
    `and it is not a gate.\n`,
);
console.log(
  "| candidate | TP | FP | FN | TN | agreement (floored) | agreement (raw) | inverted |",
);
console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const row of scored.slice(0, 12))
  console.log(
    `| ${row.candidate.label} | ${row.floored.truePositive} | ${row.floored.falsePositive} | ` +
      `${row.floored.falseNegative} | ${row.floored.trueNegative} | ` +
      `${(row.floored.agreement * 100).toFixed(1)}% | ${(row.raw.agreement * 100).toFixed(1)}% | ` +
      `${(row.floored.invertedAgreement * 100).toFixed(1)}% |`,
  );
console.log(
  `\n_(top 12 of ${scored.length} candidates, by floored agreement)_`,
);

const best = scored[0];
const gatePasses =
  best !== undefined && best.floored.agreement >= GATE_MIN_AGREEMENT;

// The cross-check, reported and never load-bearing.
const activeHeading = /<h1>\s*Active:/i;
const crossRows = Object.values(snapshot.items);
const crossScore =
  best === undefined
    ? undefined
    : agreementOf(
        crossRows.map<LabelledKey>((facts) => ({
          predicted: predicts(best.candidate, facts.behavior),
          activated: activeHeading.test(facts.desc),
        })),
      );
console.log(
  `\n### Cross-check — the \`desc\` «Active:» heading\n\n` +
    `An independent signal in the same bank (\`<h1>Active: Blink</h1>\`), ` +
    `printed for the record over all ${crossRows.length} items in the ` +
    `datafeed, ${crossRows.filter((facts) => activeHeading.test(facts.desc)).length} ` +
    `of which carry the heading. **No code path selects bits from it**, and it ` +
    `may not be promoted to the decode if the bits fail.\n`,
);
console.log(
  crossScore === undefined
    ? `_(no candidate to check)_`
    : `Best candidate (${best?.candidate.label}) against the heading: ` +
        `${(crossScore.agreement * 100).toFixed(2)}% ` +
        `(TP ${crossScore.truePositive}, FP ${crossScore.falsePositive}, ` +
        `FN ${crossScore.falseNegative}, TN ${crossScore.trueNegative}). ` +
        `Of the items carrying an «Active:» heading, the decode calls ` +
        `${pct(crossScore.truePositive, crossScore.truePositive + crossScore.falseNegative)} ` +
        `activatable; of the items it calls activatable, ` +
        `${pct(crossScore.truePositive, crossScore.truePositive + crossScore.falsePositive)} ` +
        `carry one.`,
);

console.log(`\n### The §A verdict\n`);
console.log("| rule | needs | measured | verdict |");
console.log("| --- | --- | ---: | --- |");
console.log(
  `| best admissible decode, floored | ≥ ${(GATE_MIN_AGREEMENT * 100).toFixed(0)}% | ` +
    `**${best === undefined ? "n/a" : (best.floored.agreement * 100).toFixed(1) + "%"}** | ` +
    `**${gatePasses ? "PASS" : "FAIL"}** |`,
);
if (best !== undefined)
  console.log(
    `| the same decode, unfloored | _(printed, not a gate)_ | ${(best.raw.agreement * 100).toFixed(1)}% | — |`,
  );

if (!gatePasses) {
  console.log(
    `\n**STOP at §A.** No single bit and no two-bit disjunction separates ` +
      `ever-activated from never-activated at ${(GATE_MIN_AGREEMENT * 100).toFixed(0)}% ` +
      `over the labelled set. The spec pre-registered that there is no ` +
      `fallback — not a hand-written activatable list, not an «Active:» scrape, ` +
      `not «use the keys we saw activated» (founder decision). §B is not run, ` +
      `no family is built, and this report is the deliverable.`,
  );
  process.exit(0);
}

const decode = best.candidate;
console.log(
  `\n**The decode is \`${decode.label}\`.** Everything below reads it and ` +
    `nothing below re-derives it.`,
);

// =============================================================================
// §B.1 — the family
// =============================================================================

interface FamilyRow {
  item: string;
  owners: number;
  p90: number;
  max: number;
  sameTeamShare: number;
  durationShare: number;
  pairingShare: number;
  adds: number;
  cooldown?: number;
  cooldownCount: number;
  verdict: string;
}

const familyRows: FamilyRow[] = [];
for (const row of gateRows) {
  if (!predicts(decode, row.behavior ?? 0)) continue;
  const counts = useCounts.get(row.item) ?? [];
  const stats = modifierStats.get(row.item) ?? {
    adds: 0,
    sameTeam: 0,
    withDuration: 0,
    paired: 0,
  };
  const facts = itemFacts.get(row.item);
  const p90 = percentileOf(counts, 90);
  const sameTeamShare = stats.adds === 0 ? 0 : stats.sameTeam / stats.adds;
  const durationShare = stats.adds === 0 ? 0 : stats.withDuration / stats.adds;
  const pairingShare = stats.adds === 0 ? 0 : stats.paired / stats.adds;

  let verdict = "IN";
  if (p90 > TOGGLE_MAX_P90)
    verdict = `out — toggle (p90 ${p90} > ${TOGGLE_MAX_P90})`;
  else if (stats.adds === 0)
    verdict = "out — no modifier `add` carries this key";
  else if (stats.paired === 0)
    verdict = "out — its modifiers NEVER pair to its own uses";
  else if (sameTeamShare < SAME_TEAM_MIN_SHARE)
    verdict = `out — not own-side (${pct(stats.sameTeam, stats.adds)} same team)`;
  else if (durationShare < DURATION_MIN_SHARE)
    verdict = `out — not time-bounded (${pct(stats.withDuration, stats.adds)} carry a duration)`;
  else if (facts?.cooldowns === undefined || facts.cooldowns.length === 0)
    verdict = "out — the datafeed carries no cooldown, so E2 cannot run";

  familyRows.push({
    item: row.item,
    owners: row.owners,
    p90,
    max: counts.length === 0 ? 0 : Math.max(...counts),
    sameTeamShare,
    durationShare,
    pairingShare,
    adds: stats.adds,
    cooldown: facts?.cooldowns?.[0],
    cooldownCount: facts?.cooldowns?.length ?? 0,
    verdict,
  });
}
familyRows.sort((a, b) =>
  a.verdict === b.verdict ? b.owners - a.owners : a.verdict === "IN" ? -1 : 1,
);

const family = familyRows.filter((row) => row.verdict === "IN");
const cooldownOf = new Map<string, number>();
for (const row of family)
  if (row.cooldown !== undefined) cooldownOf.set(row.item, row.cooldown);

console.log(`\n## §B.1 — the save-item family, derived and then printed\n`);
console.log(
  `Four conditions, all measured: activatable by the §A decode; **not a ` +
    `toggle** (p90 \`ITEM\` entries per owner-match ≤ ${TOGGLE_MAX_P90}); ` +
    `**own side** (≥${SAME_TEAM_MIN_SHARE * 100}% of its modifier \`add\` entries ` +
    `have \`bearerTeam === sourceTeam\`); **time-bounded** ` +
    `(≥${DURATION_MIN_SHARE * 100}% carry \`modifierDuration > 0\`; \`-1\` counts ` +
    `as absent). The join behind the last two is itself checked: an item's ` +
    `modifier \`add\` must fall within ${PAIRING_WINDOW_SECONDS.toFixed(1)} s of an ` +
    `\`ITEM\` entry for the same key by the same hero.\n`,
);
console.log(
  "| item | owners | p90 uses | max | `add` | same team | duration | paired | cd | verdict |",
);
console.log(
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
);
for (const row of familyRows)
  console.log(
    `| \`${row.item}\` | ${row.owners} | ${row.p90} | ${row.max} | ${row.adds} | ` +
      `${pct(row.sameTeamShare * row.adds, row.adds)} | ${pct(row.durationShare * row.adds, row.adds)} | ` +
      `${pct(row.pairingShare * row.adds, row.adds)} | ${row.cooldown ?? "n/a"} | ${row.verdict} |`,
  );

const oddCooldowns = familyRows.filter(
  (row) => row.verdict === "IN" && row.cooldownCount !== 1,
);
console.log(
  `\n**${family.length} key(s) in the family**, of ${familyRows.length} the ` +
    `decode calls activatable.`,
);
if (oddCooldowns.length > 0)
  console.log(
    `\n${oddCooldowns.length} family key(s) carry a \`cooldowns\` array whose ` +
      `length is not 1, and index 0 is taken rather than silently assumed: ` +
      `${oddCooldowns.map((row) => `\`${row.item}\` (${row.cooldownCount})`).join(", ")}.`,
  );
const armlet = familyRows.find((row) => row.item === "item_armlet");
console.log(
  armlet === undefined
    ? `\n\`item_armlet\` does not clear the owner floor in this population, so ` +
        `the named cost of the toggle rule cannot be shown here.`
    : `\n**The named cost of the toggle rule:** \`item_armlet\` is p90 ` +
        `${armlet.p90} / max ${armlet.max} over ${armlet.owners} owners and is ` +
        `**${armlet.verdict}**. Armlet is genuinely a survival item, so this is ` +
        `a loss of coverage rather than a rounding note.`,
);

// What the toggle rule actually separated, measured rather than assumed. The
// rule counts USES per owner-match, and how many times an item can be used is
// bounded by its cooldown — so a short-cooldown active and a toggle are the same
// object to it. The two medians below are the size of that confusion.
const medianCooldown = (rows: readonly FamilyRow[]): string => {
  const values = rows
    .map((row) => row.cooldown)
    .filter((value): value is number => value !== undefined)
    .sort((a, b) => a - b);
  return values.length === 0
    ? "n/a"
    : `${values[Math.floor(values.length / 2)] ?? 0} s`;
};
const toggleExcluded = familyRows.filter((row) =>
  row.verdict.startsWith("out — toggle"),
);
console.log(
  `\n**What the p90 ≤ ${TOGGLE_MAX_P90} rule separated.** It excluded ` +
    `${toggleExcluded.length} of the ${familyRows.length} activatable keys. ` +
    `Their median datafeed cooldown is ${medianCooldown(toggleExcluded)} against ` +
    `${medianCooldown(family)} for the keys that stayed. The rule counts USES ` +
    `and a use count is bounded by the cooldown, so it cannot tell a toggle from ` +
    `a short-cooldown active — which is the class the arc is about. The bar is ` +
    `the spec's and is not moved here; its cost is reported.`,
);

const chargeBased = family.filter((row) => (row.cooldown ?? 0) === 0);
if (chargeBased.length > 0)
  console.log(
    `\n**${chargeBased.length} family key(s) carry a datafeed cooldown of 0** — ` +
      `${chargeBased.map((row) => `\`${row.item}\``).join(", ")}. E2 can never ` +
      `exclude a window for those, and E1's overstatement is at its worst there: ` +
      `a charge-based item is CONSUMED, and nothing in the bank tracks that, so ` +
      `«bought it earlier» keeps counting long after it is gone. This is a fact ` +
      `for the removals-only review below, not a rule applied here.`,
  );

console.log(
  `\n**This list goes to the founder before any §C code, and the review may ` +
    `only REMOVE keys — never add one.** That is what keeps the review from ` +
    `becoming the hand list the §A gate refuses.`,
);

if (family.length === 0) {
  console.log(
    `\n**STOP at §B.1.** The family is empty: the decode admits keys, but none ` +
      `of them survives the measured filter. Nothing downstream can be computed ` +
      `and no detector is specced.`,
  );
  process.exit(0);
}
// =============================================================================
// §B.2 / §B.3 — the window, its control, and the pre-registered bars
// =============================================================================

/**
 * One eligible window: the item was OWNED and OFF COOLDOWN when it began.
 *
 * `hit` is «no `ITEM` entry for any such key between the window's start and its
 * end» — the thing whose frequency the two arms are compared on.
 */
interface WindowRecord {
  gap: number;
  /** 0 = the killing burst, 1 = a survived burst of the same player-match. */
  arm: 0 | 1;
  value: number;
  length: number;
  hit: boolean;
  heroId: number;
  matchId: number;
  endSeconds: number;
}

const records: WindowRecord[] = [];
let playerMatches = 0;
let passTwoSwept = 0;
let passTwoUnreadable = 0;
const passTwoCohorts = new Map<string, number>();
/**
 * E1 overstates possession and the direction is stated with every rate below:
 * there is no sell or consume tracking, so «bought it earlier» is an UPPER
 * bound on «had it in the inventory». Counted so the overstatement has a size.
 */
let ownedWindows = 0;

// Two more presence predicates, on the same `rawColumn` pass one already
// resolved above — the pass-two population adds `damage` and `heroDeaths` to
// the same `itemPurchases`/`itemUses` AND the old `?&` array test intended.
const damagePresent = sql`(jsonb_exists(${rawColumn}, 'damage') OR ${derivedStreamColumn("damage")} IS NOT NULL)`;
const heroDeathsPresent = sql`(jsonb_exists(${rawColumn}, 'heroDeaths') OR ${derivedStreamColumn("heroDeaths")} IS NOT NULL)`;

const passTwoRows = await db.execute<{ match_id: string }>(
  sql`select match_id::text from match_replay_derived
      where ${itemPurchasesPresent} AND ${itemUsesPresent} AND ${damagePresent} AND ${heroDeathsPresent}
      order by match_id`,
);

const familyKeys = new Set(family.map((row) => row.item));
const EPSILON = 1e-6;

for (const row of passTwoRows) {
  const matchId = Number(row.match_id);
  passTwoSwept += 1;
  const labels = cohortsOf.get(matchId) ?? [];
  for (const label of new Set(labels.map(familyOf)))
    passTwoCohorts.set(label, (passTwoCohorts.get(label) ?? 0) + 1);
  if (labels.length === 0)
    passTwoCohorts.set(
      "unlabelled",
      (passTwoCohorts.get("unlabelled") ?? 0) + 1,
    );

  const cached = await cache.getMatch(matchId);
  if (cached === undefined || cached === null) {
    passTwoUnreadable += 1;
    continue;
  }
  let parsed;
  let match;
  try {
    match = mapStratzMatch(cached);
    parsed = readParsedReplay(await replays.getDerived(matchId), match);
  } catch {
    passTwoUnreadable += 1;
    continue;
  }
  if (parsed?.damage === undefined || parsed.heroDeaths === undefined) continue;
  playerMatches += match.players.length;

  // Indexed once per match — a scan per window over 28,000 damage entries is
  // the shape that does not finish.
  const damageByVictim = new Map<number, DerivedDamageEvent[]>();
  for (const event of parsed.damage) {
    if (!isHeroIncoming(event)) continue;
    const victim = event.targetHeroId;
    if (victim === undefined) continue;
    const list = damageByVictim.get(victim) ?? [];
    list.push(event);
    damageByVictim.set(victim, list);
  }
  for (const list of damageByVictim.values())
    list.sort((a, b) => a.timeSeconds - b.timeSeconds);

  const deathsByVictim = new Map<number, number[]>();
  for (const death of parsed.heroDeaths) {
    const list = deathsByVictim.get(death.victimHeroId) ?? [];
    list.push(death.timeSeconds);
    deathsByVictim.set(death.victimHeroId, list);
  }
  for (const list of deathsByVictim.values()) list.sort((a, b) => a - b);

  const usesByHeroKey = new Map<string, number[]>();
  for (const use of parsed.itemUses ?? []) {
    if (!familyKeys.has(use.item)) continue;
    const key = `${use.userHeroId}|${use.item}`;
    const list = usesByHeroKey.get(key) ?? [];
    list.push(use.timeSeconds);
    usesByHeroKey.set(key, list);
  }
  for (const list of usesByHeroKey.values()) list.sort((a, b) => a - b);

  const firstPurchase = new Map<string, number>();
  for (const purchase of parsed.itemPurchases ?? []) {
    if (!familyKeys.has(purchase.item)) continue;
    const key = `${purchase.buyerHeroId}|${purchase.item}`;
    const seen = firstPurchase.get(key);
    if (seen === undefined || purchase.timeSeconds < seen)
      firstPurchase.set(key, purchase.timeSeconds);
  }
  if (firstPurchase.size === 0) continue;

  // The family key list is dozens long and a hero owns two or three of them.
  // Walking the whole family per window costs a string concatenation and two
  // map lookups per key per window, which is where this loop went from minutes
  // to not finishing. Resolved ONCE per hero instead.
  const ownedByHero = new Map<
    number,
    { bought: number; uses: readonly number[]; cooldown: number }[]
  >();
  for (const [heroKey, bought] of firstPurchase) {
    const split = heroKey.indexOf("|");
    const heroId = Number(heroKey.slice(0, split));
    const item = heroKey.slice(split + 1);
    const list = ownedByHero.get(heroId) ?? [];
    list.push({
      bought,
      uses: usesByHeroKey.get(heroKey) ?? [],
      cooldown: cooldownOf.get(item) ?? 0,
    });
    ownedByHero.set(heroId, list);
  }

  for (const gap of BURST_GAP_SWEEP) {
    for (const [heroId, incoming] of damageByVictim) {
      const owns = ownedByHero.get(heroId);
      if (owns === undefined) continue;
      const deaths = deathsByVictim.get(heroId) ?? [];
      const windows: {
        arm: 0 | 1;
        start: number;
        end: number;
        value: number;
      }[] = [];
      for (const at of deaths) {
        const burst = burstEndingAt(incoming, at, gap, BURST_CAP_SECONDS);
        if (burst !== undefined)
          windows.push({
            arm: 0,
            start: burst.startSeconds,
            end: burst.endSeconds,
            value: burst.totalValue,
          });
      }
      for (const burst of survivedBursts(
        incoming,
        deaths,
        gap,
        BURST_CAP_SECONDS,
      ))
        windows.push({
          arm: 1,
          start: burst.startSeconds,
          end: burst.endSeconds,
          value: burst.totalValue,
        });

      for (const window of windows) {
        // Windows collapse to the FAMILY: one counts once if ANY family key the
        // hero owns was available, and it is a hit if any such key went
        // unpressed.
        let owned = false;
        let unpressed = false;
        for (const { bought, uses, cooldown } of owns) {
          if (bought >= window.end) continue;
          // Availability is read at the window's START. The spec's own wording
          // anchors it to the death, which it inherited from SPEC-0049's
          // death-anchored window; with an explicit burst that reading empties
          // E3 for every key whose cooldown exceeds the 10 s burst cap, because
          // «no use in the cooldown before the death» then already implies «no
          // use in the window» — and that is most of what a save family is
          // (BKB 95 s, Satanic 40, Ghost Scepter 22, Shadow Amulet 18 on 7.41e).
          // Reading availability at the START keeps «did they press it» a real
          // variable for every key. Recorded as a deviation in the spec.
          if (anyWithin(uses, window.start - cooldown, window.start - EPSILON))
            continue;
          owned = true;
          if (!anyWithin(uses, window.start, window.end)) unpressed = true;
        }
        if (!owned) continue;
        ownedWindows += 1;
        records.push({
          gap,
          arm: window.arm,
          value: window.value,
          length: window.end - window.start,
          hit: unpressed,
          heroId,
          matchId,
          endSeconds: window.end,
        });
      }
    }
  }
}

console.log(`\n## §B.2 — the eligible population\n`);
console.log("| population | matches |");
console.log("| --- | ---: |");
console.log(
  `| carries \`itemPurchases\` ∧ \`itemUses\` ∧ \`damage\` ∧ \`heroDeaths\` | ${passTwoSwept} |`,
);
console.log(`| skipped — uncached / unreadable | ${passTwoUnreadable} |`);
console.log(
  `| player-matches in them (the report denominator) | ${playerMatches} |`,
);
console.log(`\nCohort split of the §B population:\n`);
console.log("| cohort | matches |");
console.log("| --- | ---: |");
for (const [label, count] of [...passTwoCohorts].sort((a, b) => b[1] - a[1]))
  console.log(`| ${label} | ${count} |`);
console.log(
  `\n**Every rate below is an UPPER bound.** E1 reads possession as «bought it ` +
    `before the window», and there is no sell or consume tracking, so a key sold ` +
    `or consumed still counts as owned. ${ownedWindows} owned-and-available ` +
    `window(s) were recorded across the three gap widths.`,
);

const votingGap: number = BURST_GAP_SECONDS;
const atVotingGap = records.filter((row) => row.gap === votingGap);

console.log(
  `\n### The reactability bar, swept\n\n` +
    `Share of owned-and-available windows that survive each bar, at the voting ` +
    `gap of ${votingGap.toFixed(1)} s. A sub-second burst is not a mistake ` +
    `(SPEC-0049's own caveat on its 21 residual deaths), and the bar this ` +
    `analysis votes on is ${REACTABLE_MIN_SECONDS.toFixed(1)} s.\n`,
);
console.log("| bar | killing windows | survived windows |");
console.log("| --- | ---: | ---: |");
const treatmentAll = atVotingGap.filter((row) => row.arm === 0);
const controlAll = atVotingGap.filter((row) => row.arm === 1);
for (const bar of REACTABLE_SWEEP) {
  const t = treatmentAll.filter((row) => row.length >= bar).length;
  const c = controlAll.filter((row) => row.length >= bar).length;
  console.log(
    `| ≥ ${bar.toFixed(1)} s | ${t} (${pct(t, treatmentAll.length)}) | ${c} (${pct(c, controlAll.length)}) |`,
  );
}
console.log(
  `\n**The two arms are anchored differently and that is in the spec, not an ` +
    `oversight**: a killing window ends at the DEATH, a survived one at its own ` +
    `last damage entry, because a survived cluster has no later moment to point ` +
    `at. Survived windows are therefore shorter by construction, which is what ` +
    `the pair of columns above is for.`,
);

// --- K1 ----------------------------------------------------------------------

const eligible = (row: WindowRecord): boolean =>
  row.length >= REACTABLE_MIN_SECONDS;

const firing = atVotingGap.filter(
  (row) => row.arm === 0 && eligible(row) && row.hit,
);
const firingReports = new Set(
  firing.map((row) => `${row.matchId}|${row.heroId}`),
);

console.log(`\n### K1 — the fire rate, necessary only\n`);
console.log("| measure | value |");
console.log("| --- | ---: |");
console.log(
  `| player-matches that would carry the insight | ${firingReports.size} |`,
);
console.log(
  `| per 100 covered reports | ${per100(firingReports.size, playerMatches)} |`,
);
console.log(`| qualifying deaths | ${firing.length} |`);
console.log(
  `| qualifying deaths per 100 covered reports | ${per100(firing.length, playerMatches)} |`,
);
const perReport = new Map<string, number>();
for (const row of firing) {
  const key = `${row.matchId}|${row.heroId}`;
  perReport.set(key, (perReport.get(key) ?? 0) + 1);
}
const perReportCounts = [...perReport.values()].sort((a, b) => a - b);
console.log(
  `| such deaths per firing report — p50 / p90 / max | ${percentileOf(perReportCounts, 50)} / ${percentileOf(perReportCounts, 90)} / ${perReportCounts.at(-1) ?? 0} |`,
);
const k1Passes =
  playerMatches > 0 &&
  (firingReports.size / playerMatches) * 100 >= FIRE_MIN_PER_100;
console.log(
  `\nBar: ≥ ${FIRE_MIN_PER_100} per 100 covered reports — **${k1Passes ? "PASS" : "FAIL"}**. ` +
    `_Clearing it proves nothing_: all three SPEC-0053 triggers cleared their ` +
    `floor at 33.3, 13.1 and 53.9 per 100 and still died on the control.`,
);

// --- K2 ----------------------------------------------------------------------

function liftAt(rows: readonly WindowRecord[]) {
  const usable = rows.filter((row) => eligible(row));
  const edges = pooledDecileEdges(usable.map((row) => row.value));
  const strata = new Map<number, Stratum>();
  for (const row of usable) {
    const index = decileOf(row.value, edges);
    const cell = strata.get(index) ?? {
      treatmentHits: 0,
      treatmentTotal: 0,
      controlHits: 0,
      controlTotal: 0,
    };
    if (row.arm === 0) {
      cell.treatmentTotal += 1;
      if (row.hit) cell.treatmentHits += 1;
    } else {
      cell.controlTotal += 1;
      if (row.hit) cell.controlHits += 1;
    }
    strata.set(index, cell);
  }
  return liftOf([...strata.values()]);
}

const countArm = (rows: readonly WindowRecord[], arm: 0 | 1): number =>
  rows.filter((row) => row.arm === arm && eligible(row)).length;

const headline = liftAt(atVotingGap);
const treatmentN = countArm(atVotingGap, 0);
const controlN = countArm(atVotingGap, 1);

console.log(`\n### K2 — the control, and this is the real gate\n`);
console.log(
  `The control is the SAME player-match's survived reactable bursts, where the ` +
    `same family key was owned and off cooldown. A killing burst is bigger than ` +
    `a survived one by construction, so the headline is stratified by deciles of ` +
    `total incoming damage pooled over both populations and reported ` +
    `sample-weighted; the unstratified number is printed beside it.\n`,
);
console.log("| measure | value |");
console.log("| --- | ---: |");
console.log(`| killing windows (T) | ${treatmentN} |`);
console.log(`| survived windows (C) | ${controlN} |`);
console.log(
  `| non-activation, T | ${(headline.treatmentShare * 100).toFixed(1)}% |`,
);
console.log(
  `| non-activation, C | ${(headline.controlShare * 100).toFixed(1)}% |`,
);
console.log(`| **stratified lift** | **${points(headline.stratifiedLift)}** |`);
console.log(`| unstratified lift | ${points(headline.unstratifiedLift)} |`);
console.log(
  `| deciles usable / dropped for an empty arm | ${headline.usableStrata} / ${headline.skippedStrata} |`,
);

// --- the three controls ------------------------------------------------------

console.log(`\n### Control ① — the burst-gap sweep\n`);
console.log("| gap | T | C | stratified lift | unstratified |");
console.log("| --- | ---: | ---: | ---: | ---: |");
const gapLifts: number[] = [];
for (const gap of BURST_GAP_SWEEP) {
  const rows = records.filter((row) => row.gap === gap);
  const lift = liftAt(rows);
  gapLifts.push(lift.stratifiedLift);
  console.log(
    `| ${gap.toFixed(1)} s | ${countArm(rows, 0)} | ${countArm(rows, 1)} | ` +
      `${points(lift.stratifiedLift)} | ${points(lift.unstratifiedLift)} |`,
  );
}

console.log(`\n### Control ② — the game-phase match\n`);
console.log(
  `\nBoth the death rate and item availability move with the clock, so the lift ` +
    `is recomputed inside each bucket.\n`,
);
console.log("| phase | T | C | stratified lift |");
console.log("| --- | ---: | ---: | ---: |");
const phaseLifts: number[] = [];
for (const phase of ["<15:00", "15–30", "30:00+"]) {
  const rows = atVotingGap.filter(
    (row) => phaseOfClock(row.endSeconds) === phase,
  );
  const lift = liftAt(rows);
  phaseLifts.push(lift.stratifiedLift);
  console.log(
    `| ${phase} | ${countArm(rows, 0)} | ${countArm(rows, 1)} | ${points(lift.stratifiedLift)} |`,
  );
}

console.log(`\n### Control ③ — the hero match\n`);
console.log(
  `\nHeroes with ≥${HERO_CELL_MIN} eligible windows on BOTH sides. SPEC-0053's ` +
    `③ came back 23 of 47 — a coin flip — and that was the number that read as ` +
    `an answer.\n`,
);
const heroCells: { heroId: number; lift: number; weight: number }[] = [];
for (const heroId of new Set(atVotingGap.map((row) => row.heroId))) {
  const rows = atVotingGap.filter((row) => row.heroId === heroId);
  const t = countArm(rows, 0);
  const c = countArm(rows, 1);
  if (t < HERO_CELL_MIN || c < HERO_CELL_MIN) continue;
  heroCells.push({ heroId, lift: liftAt(rows).stratifiedLift, weight: t + c });
}
const heroWeight = heroCells.reduce((sum, cell) => sum + cell.weight, 0);
const heroLift =
  heroWeight === 0
    ? 0
    : heroCells.reduce((sum, cell) => sum + cell.lift * cell.weight, 0) /
      heroWeight;
const heroesPositive = heroCells.filter((cell) => cell.lift > 0).length;
console.log("| measure | value |");
console.log("| --- | ---: |");
console.log(`| heroes with a cell on both sides | ${heroCells.length} |`);
console.log(`| sample-weighted lift across them | ${points(heroLift)} |`);
console.log(
  `| heroes on which the lift is positive | ${heroesPositive} of ${heroCells.length} |`,
);

// --- the verdict -------------------------------------------------------------

const signSurvives =
  headline.stratifiedLift > 0 &&
  gapLifts.every((lift) => lift > 0) &&
  phaseLifts.every((lift) => lift > 0) &&
  heroCells.length > 0 &&
  heroLift > 0;
const k2Passes = headline.stratifiedLift >= LIFT_MIN_POINTS && signSurvives;

console.log(`\n## The bars\n`);
console.log("| rule | needs | measured | verdict |");
console.log("| --- | --- | ---: | --- |");
console.log(
  `| §A decode agreement | ≥ ${(GATE_MIN_AGREEMENT * 100).toFixed(0)}% | ${(best.floored.agreement * 100).toFixed(1)}% | PASS |`,
);
console.log(
  `| K1 fire rate | ≥ ${FIRE_MIN_PER_100} per 100 | ${per100(firingReports.size, playerMatches)} | ${k1Passes ? "pass" : "**FAIL**"} |`,
);
console.log(
  `| K2 stratified lift | ≥ ${points(LIFT_MIN_POINTS)} | **${points(headline.stratifiedLift)}** | ${headline.stratifiedLift >= LIFT_MIN_POINTS ? "pass" : "**FAIL**"} |`,
);
console.log(
  `| sign survives all three controls | yes | ${signSurvives ? "yes" : "no"} | ${signSurvives ? "pass" : "**FAIL**"} |`,
);

console.log(
  k1Passes && k2Passes
    ? `\n**Both gates pass.** What that establishes and what it does not, ` +
        `written before the numbers existed: non-activation SELECTS the deaths, ` +
        `i.e. the population is separable. It does **not** establish that ` +
        `pressing the item would have prevented them, and nobody may quote the ` +
        `lift as a causal fact. §C may be written — as an OBSERVATION — after ` +
        `the founder's removals-only review of the family above.`
    : `\n**STOP at §B.** The pre-registered rule fires: ${
        !k1Passes
          ? "K1's fire rate is below the floor"
          : headline.stratifiedLift < LIFT_MIN_POINTS
            ? "the stratified lift is below the margin"
            : "the sign does not survive every control"
      }. The measurement is the deliverable — no detector, no insight id, no ` +
        `i18n key. This is SPEC-0049's shape exactly.`,
);
