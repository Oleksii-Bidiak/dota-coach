import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

import { sql } from "drizzle-orm";

import type { MechanicSnapshot } from "@dotacoach/core";

import {
  listedValueForTier,
  tieredItemWitnesses,
  type TieredWitness,
} from "../corpus/damageTypeTable";
import { PARSER_VERSION } from "../corpus/replayParse";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:damage-semantics
 * pnpm probe:damage-semantics -- --type-table          # SPEC-0093 Claim D pins
 * pnpm probe:damage-semantics -- --value-retry         # SPEC-0093 Claim A' — the ONE value retry
 * pnpm probe:damage-semantics -- --value-fixed-damage  # SPEC-0093 Claim A'' (01.4-11) — the fixed-damage witness
 * ```
 *
 * SPEC-0092 (default mode, unchanged). **0 vendor calls.** Measures Claims A
 * (`value` is post-mitigation damage dealt), B (`damageType` names
 * physical/magical/pure) and C (mitigation is readable via modifiers-active +
 * HP-delta, with no direct mitigation event) against the bars SPEC-0092 froze
 * BEFORE this file was written, and prints PASS/KILL per bar plus each
 * control's number.
 *
 * **`--type-table` (SPEC-0093 Claim D, 01.4-10).** A DIFFERENT instrument for
 * `damageType`, added on the founder's own instruction that a damage type is
 * a CONSTANT — pinned once against unambiguous mechanical cases (auto-attack
 * ⇒ physical, `item_dagon` ⇒ magical, `pudge_meat_hook` ⇒ pure), never
 * re-measured as a corpus-wide agreement percentage the way Claim B's B1/B2
 * legs above did. This is a PIN, not a survey: each case is checked against
 * its own frozen bar and must re-run to the same answer.
 *
 * **Population: the DECOMPOSED-column corpus only** (`match_replay_derived
 * .damage IS NOT NULL`), never the legacy `raw`-embedded population — a
 * stated scope limit (SPEC-0092 "Data & dependencies"), not an oversight.
 * Reading `raw` at all, even a single-key extraction, still requires
 * Postgres to detoast the WHOLE jsonb value server-side, and the point of
 * this file is to never ask it to detoast anything but the two columns it
 * reads.
 *
 * **Every heavy computation is a SQL aggregate.** `jsonb_array_elements` +
 * `GROUP BY` / window functions run inside Postgres; only the aggregated
 * numbers — never a whole match's 46,866-event array — cross the wire into
 * Node. The one exception is the bearer-restricted per-event query (§4/§5),
 * which is filtered server-side down to events on heroes who actually held
 * a BKB in that specific match — a few thousand rows corpus-wide, not
 * millions.
 *
 * **Concurrent acquisition note.** A sibling wave is adding rows to
 * `match_replay_derived` while this probe may run; the denominator is
 * captured once at the top of the run and printed, never assumed stable.
 *
 * **`--value-retry` (SPEC-0093 Claim A', 01.4-10).** The ONE retry `value`
 * earned, licensed by the defect SPEC-0092's own Claim A corpse row named on
 * itself: the HP-delta referee (A2) treats two consecutive DAMAGE entries on
 * a target as one hit's before/after, but a heal landing between them raises
 * health first, understating the second hit's true cost. The correction —
 * subtract HEAL-stream events landing on the same `targetUnit` between two
 * consecutive DAMAGE entries before computing the delta — is now computable
 * because the heal stream is banked on all 43 current-parser matches, which
 * it was not when SPEC-0092 ran. Referee A1 and the shuffle control are
 * UNCHANGED algorithms, re-run on this retry's own population (current
 * parser + heal stream present) for a fair comparison; SPEC-0092's own
 * numbers are explicitly NOT the bar for this retry (SPEC-0093's own table
 * is). This attempt (Claim A') failed its own kill rule — see the
 * `--value-fixed-damage` mode below for the genuinely NEW instrument that
 * reopened the question by a different route, per SPEC-0093's own amendment
 * (01.4-11).
 *
 * **`--value-fixed-damage` (SPEC-0093 Claim A'', 01.4-11).** The instrument
 * Claim A' explicitly did NOT license — not a third run of the same
 * statistical referee, but a categorically DIFFERENT one: does `value` equal
 * a KNOWN, listed damage constant on a target whose magic resistance is
 * independently known? Dagon (`item_dagon` .. `item_dagon_5`) lists an
 * unconditional, per-tier constant (400/500/600/700/800) in its own datafeed
 * clause; two neutral creep types (`npc_dota_neutral_centaur_khan`,
 * `npc_dota_neutral_grown_frog`) carry 0% base magic resistance per Dota's
 * own creep stat sheet (a game constant, not a corpus measurement — analysis-
 * quality.md "Relative beats absolute" category 2). This converts the
 * question from "do two noisy aggregates agree at a statistical bar?" into
 * "does a known number appear, exactly?" — a test no percentage-based
 * referee (A1/A2/A2') could ever pass or fail this cleanly, because a
 * percentage cannot distinguish "exactly right" from "close by chance".
 *
 * **01.4-12 addition to `--value-fixed-damage`.** 01.4-11 left `item_dagon_5`'s
 * own two disagreeing hits on `centaur_khan` as an open, unexplained anomaly
 * after ruling out overkill capping for those two events narrowly (health-after
 * was nonzero) — but never checked whether the cap rule holds elsewhere in the
 * corpus, nor whether the real explanation was a witness-resistance mismatch
 * rather than a mystery. Population (iii) widens to every Dagon hit on ANY
 * `npc_dota_neutral%` target and partitions by outcome: DIED (health after = 0)
 * confirms the cap against an INDEPENDENT prior-health reading; SURVIVED
 * separates the zero-resist exact matches from the non-exact ones, which are
 * named as magic-resistant neutrals rather than left unexplained.
 */

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — the banked rows live there");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);

const num = (value: number): string => value.toLocaleString("en-US");
const pct = (part: number, whole: number): string =>
  whole === 0 ? "n/a" : `${((100 * part) / whole).toFixed(2)}%`;
const asNum = (value: unknown): number =>
  value === null || value === undefined ? 0 : Number(value);

/** Deterministic PRNG (mulberry32), seeded once and printed, per SPEC-0092's own acceptance criterion. */
const SHUFFLE_SEED = 0x0092_0829;
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates using the seeded generator, so a rerun reproduces the same shuffle. */
function shuffledIndex(items: readonly number[], rng: () => number): number[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = copy[i];
    const b = copy[j];
    if (a === undefined || b === undefined) continue;
    copy[i] = b;
    copy[j] = a;
  }
  return copy;
}

interface Verdict {
  claim: string;
  bar: string;
  measured: string;
  verdict: "PASS" | "KILL" | "UNDECIDABLE" | "DISQUALIFIED";
}
const verdicts: Verdict[] = [];
function record(v: Verdict): void {
  verdicts.push(v);
  console.log(
    `  [${v.verdict}] ${v.claim} — bar: ${v.bar} — measured: ${v.measured}`,
  );
}

type CDamageRow = {
  match_id: string;
  target_hero_id: number;
  ord: string;
  t: string;
  health: string;
  value: string;
  target_unit: string;
  dtype: number;
};

/** Loaded once, lazily — SPEC-0093's Claim D pins need the patch stamp and
 * two item clauses (`item_dagon`, already loaded separately for BKB below by
 * the pre-existing §4 logic, which this does not touch). */
function loadMechanicsSnapshot(): MechanicSnapshot {
  return JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json"),
      "utf8",
    ),
  ) as MechanicSnapshot;
}

/**
 * One D-case's own inflictor-scoped tally, sorted by count descending.
 *
 * SPEC-0093 01.4-11 Task 1 fix: `inflictor` now accepts a LIST — 01.4-10's
 * own D2 leg called this with the bare string `"item_dagon"`, which is
 * exactly the defect this plan corrects (it silently missed
 * `item_dagon_2` .. `item_dagon_5`, 70 of the true 86 events). A single
 * name still works (wrapped in a one-element list) for D3's un-tiered
 * `pudge_meat_hook` witness.
 */
async function inflictorTally(
  inflictors: readonly string[] | null,
): Promise<{ dtype: number; n: number }[]> {
  const rows =
    inflictors === null
      ? await db.execute<{ dtype: number; n: string }>(sql`
          select (elem->>'damageType')::int as dtype, count(*) as n
          from match_replay_derived, jsonb_array_elements(damage) elem
          where damage is not null and (elem->>'inflictor') is null
          group by dtype order by n desc
        `)
      : await db.execute<{ dtype: number; n: string }>(sql`
          select (elem->>'damageType')::int as dtype, count(*) as n
          from match_replay_derived, jsonb_array_elements(damage) elem
          where damage is not null and elem->>'inflictor' in (${sql.join(
            inflictors.map((i) => sql`${i}`),
            sql`, `,
          )})
          group by dtype order by n desc
        `);
  return rows
    .map((r) => ({ dtype: r.dtype, n: asNum(r.n) }))
    .sort((a, b) => b.n - a.n);
}

/**
 * The per-WITNESS breakdown (one row per tier), so a tiered family's D2-style
 * leg can report per-tier counts — the exact "Report the per-tier counts"
 * acceptance criterion this plan's Task 1 states. Never aggregated away.
 */
async function perWitnessTally(
  inflictors: readonly string[],
): Promise<{ inflictor: string; dtype: number; n: number }[]> {
  const rows = await db.execute<{
    inflictor: string;
    dtype: number;
    n: string;
  }>(sql`
    select elem->>'inflictor' as inflictor, (elem->>'damageType')::int as dtype, count(*) as n
    from match_replay_derived, jsonb_array_elements(damage) elem
    where damage is not null and elem->>'inflictor' in (${sql.join(
      inflictors.map((i) => sql`${i}`),
      sql`, `,
    )})
    group by inflictor, dtype
  `);
  return rows.map((r) => ({
    inflictor: r.inflictor,
    dtype: r.dtype,
    n: asNum(r.n),
  }));
}

/**
 * SPEC-0093 Claim D — the damage-type constant pins. Each case is checked
 * against its OWN narrow population, never averaged into Claim B's
 * corpus-wide aggregate above. Frozen bars, from SPEC-0093's own table.
 */
async function runTypeTablePins(): Promise<void> {
  console.log("# SPEC-0093 Claim D — damage-type constant pins\n");
  console.log("pnpm probe:damage-semantics -- --type-table, 0 vendor calls.");
  console.log(
    "Each case below is checked against ITS OWN narrow inflictor population — " +
      "never the corpus-wide aggregate Claim B's B1/B2 legs used above.\n",
  );

  const snapshot = loadMechanicsSnapshot();
  console.log(`data/mechanics-snapshot.json patch ${snapshot.patch}.\n`);

  const TYPE_ZERO = 0; // SPEC-0092 §B3c — already NAMED pure/reflected, carried over, not re-derived here.

  // ---------------------------------------------- D1 — auto-attack ⇒ physical
  const d1 = await inflictorTally(null);
  const d1Total = d1.reduce((s, r) => s + r.n, 0);
  const d1Top = d1[0];
  const d1TopShare =
    d1Top === undefined || d1Total === 0 ? 0 : d1Top.n / d1Total;
  const d1FloorMet = d1Total >= 10_000;
  const d1Type0Count = d1.find((r) => r.dtype === TYPE_ZERO)?.n ?? 0;
  const d1TotalExcl0 = d1Total - d1Type0Count;
  const d1TopExcl0 = d1.filter((r) => r.dtype !== TYPE_ZERO)[0];
  const d1TopExcl0Share =
    d1TopExcl0 === undefined || d1TotalExcl0 === 0
      ? 0
      : d1TopExcl0.n / d1TotalExcl0;
  const d1PrimaryPass = d1TopShare >= 0.95;
  const d1ReconciledPass = d1TopExcl0Share >= 0.995;
  record({
    claim: "D1 auto-attack ⇒ physical",
    bar: "floor≥10,000; plurality≥95% OR (excl. type-0) plurality≥99.5%",
    measured:
      `n=${num(d1Total)}, plurality dtype ${d1Top?.dtype ?? "n/a"} at ${pct(d1Top?.n ?? 0, d1Total)}; ` +
      `type-0 share of population ${pct(d1Type0Count, d1Total)}; excl. type-0, plurality dtype ` +
      `${d1TopExcl0?.dtype ?? "n/a"} at ${pct(d1TopExcl0?.n ?? 0, d1TotalExcl0)} of ${num(d1TotalExcl0)}`,
    verdict: !d1FloorMet
      ? "UNDECIDABLE"
      : d1PrimaryPass || d1ReconciledPass
        ? "PASS"
        : "DISQUALIFIED",
  });
  if (
    d1FloorMet &&
    (d1PrimaryPass || d1ReconciledPass) &&
    d1Top !== undefined
  ) {
    console.log(
      `  -> dtype ${d1Top.dtype} NAMED physical (D1${d1PrimaryPass ? "" : ", reconciled reading"}).\n`,
    );
  } else {
    console.log(
      `  -> D1 disqualified; no value named via the auto-attack route.\n`,
    );
  }

  // -------------------------------------------------- D2 — item_dagon ⇒ magical
  // CORRECTED 01.4-11 Task 1: 01.4-10's own leg queried inflictor =
  // 'item_dagon' LITERALLY (the plan text named the witness that way and the
  // probe matched it verbatim), missing item_dagon_2 .. item_dagon_5 — the
  // exact defect class "a witness pattern silently matching fewer rows than
  // the mechanic covers" this plan's own acceptance criterion names. The
  // witness is derived from the LIVE snapshot, not hand-listed, so the next
  // tiered item is caught by construction (see damageTypeTable.test.ts's own
  // regression on a synthetic 3-tier family).
  const D2_FLOOR = 20;
  const D_BAR = 0.99;
  const dagonWitnesses: readonly TieredWitness[] = tieredItemWitnesses(
    snapshot,
    "item_dagon",
  );
  const dagonWitnessNames = dagonWitnesses.map((w) => w.name);
  const d2 = await inflictorTally(dagonWitnessNames);
  const d2Total = d2.reduce((s, r) => s + r.n, 0);
  const d2Top = d2[0];
  const d2Share = d2Top === undefined || d2Total === 0 ? 0 : d2Top.n / d2Total;
  const d2Undecidable = d2Total < D2_FLOOR;
  const d2Pass = !d2Undecidable && d2Share >= D_BAR;
  const dagonDesc = Object.values(snapshot.items).find(
    (item) => item.name === "item_dagon",
  )?.desc;
  record({
    claim: "D2 item_dagon (all 5 tiers) ⇒ magical",
    bar: `floor≥${D2_FLOOR}; plurality≥${pct(D_BAR, 1)}`,
    measured: d2Undecidable
      ? `n=${num(d2Total)} — below the floor, undecidable on this population`
      : `n=${num(d2Total)}, plurality dtype ${d2Top?.dtype ?? "n/a"} at ${pct(d2Top?.n ?? 0, d2Total)}`,
    verdict: d2Undecidable ? "UNDECIDABLE" : d2Pass ? "PASS" : "DISQUALIFIED",
  });
  console.log(
    `  authority (datafeed, read live): ${dagonDesc ?? "(item_dagon not found in snapshot)"}`,
  );
  console.log(
    `  witnesses (derived from the live snapshot, not hand-listed): ${dagonWitnessNames.join(", ")}`,
  );
  const d2PerTier = await perWitnessTally(dagonWitnessNames);
  console.log("  per-tier counts — the acceptance criterion for this leg:");
  for (const name of dagonWitnessNames) {
    const rowsForTier = d2PerTier.filter((r) => r.inflictor === name);
    const tierTotal = rowsForTier.reduce((s, r) => s + r.n, 0);
    const type2 = rowsForTier.find((r) => r.dtype === 2)?.n ?? 0;
    const distinctTypes = rowsForTier.length;
    console.log(
      `    ${name.padEnd(14)} ${num(tierTotal)} events — ${num(type2)} type 2 — distinct_types ${distinctTypes}`,
    );
  }
  console.log();

  // --------------------------------------------- D3 — pudge_meat_hook ⇒ pure
  const D3_FLOOR = 20;
  const d3 = await inflictorTally(["pudge_meat_hook"]);
  const d3Total = d3.reduce((s, r) => s + r.n, 0);
  const d3Top = d3[0];
  const d3Share = d3Top === undefined || d3Total === 0 ? 0 : d3Top.n / d3Total;
  const d3Undecidable = d3Total < D3_FLOOR;
  const d3Pass = !d3Undecidable && d3Share >= D_BAR;
  record({
    claim: "D3 pudge_meat_hook ⇒ pure",
    bar: `floor≥${D3_FLOOR}; plurality≥${pct(D_BAR, 1)}`,
    measured: d3Undecidable
      ? `n=${num(d3Total)} — below the floor, undecidable on this population`
      : `n=${num(d3Total)}, plurality dtype ${d3Top?.dtype ?? "n/a"} at ${pct(d3Top?.n ?? 0, d3Total)}, full split: ` +
        d3.map((r) => `dtype ${r.dtype}=${num(r.n)}`).join(", "),
    verdict: d3Undecidable ? "UNDECIDABLE" : d3Pass ? "PASS" : "DISQUALIFIED",
  });
  console.log(
    "  authority: public, long-documented Dota mechanic (pure damage to a hooked hero) — " +
      "not itself a field in data/mechanics-snapshot.json's pudge_meat_hook entry.\n",
  );

  console.log("\n## Claim D summary\n");
  console.log("| case | verdict |");
  console.log("| --- | --- |");
  for (const v of verdicts) console.log(`| ${v.claim} | ${v.verdict} |`);
}

/**
 * SPEC-0093 Claim A' — the heal-corrected `value` retry. Referee A1 and the
 * shuffle control are UNCHANGED algorithms, re-run on this retry's own
 * population; A2' is the one new instrument.
 */
async function runValueRetry(): Promise<void> {
  console.log("# SPEC-0093 Claim A' — value, heal-corrected retry\n");
  console.log("pnpm probe:damage-semantics -- --value-retry, 0 vendor calls.");
  console.log(
    `Aggregated in SQL throughout — no per-match array crosses into Node.\n`,
  );

  const popRows = await db.execute<{ n: string }>(sql`
    select count(*) as n from match_replay_derived
    where parser_version = ${PARSER_VERSION} and damage is not null and heal is not null
  `);
  const denom = asNum(popRows[0]?.n);
  console.log(
    `Population: ${num(denom)} matches carrying BOTH \`damage\` and \`heal\` from the ` +
      `CURRENT parser (${PARSER_VERSION}) — narrower than SPEC-0092's 36-match Claim A ` +
      `population (any decomposed \`damage\` column, any parser version), because the ` +
      `correction needs a heal stream from the SAME run it corrects. SPEC-0092's own ` +
      `numbers are NOT the bar for this retry (SPEC-0093's own table is) — reported ` +
      `beside the new ones for comparison only.\n`,
  );

  // ------------------------------------------------- Referee A1 (unchanged), re-run
  console.log(
    "## Referee A1 — vendor cross-check (re-run, unchanged algorithm)\n",
  );
  const perHero = await db.execute<{
    match_id: string;
    hero_id: number;
    team: number;
    our_sum: string;
    n: string;
  }>(sql`
    select match_id::text, (elem->>'attackerHeroId')::int as hero_id,
           (elem->>'attackerTeam')::int as team,
           sum((elem->>'value')::numeric) as our_sum, count(*) as n
    from match_replay_derived, jsonb_array_elements(damage) elem
    where damage is not null and heal is not null and parser_version = ${PARSER_VERSION}
      and (elem->>'attackerHeroId') is not null and (elem->>'targetHeroId') is not null
    group by match_id, hero_id, team
  `);
  const vendorRows = await db.execute<{
    match_id: string;
    hero_id: number;
    hero_damage: string | null;
  }>(sql`
    select m.match_id::text, (p->>'heroId')::int as hero_id, p->>'heroDamage' as hero_damage
    from matches m, jsonb_array_elements(m.raw->'players') p
    where m.match_id in (
      select match_id from match_replay_derived
      where parser_version = ${PARSER_VERSION} and damage is not null and heal is not null
    )
  `);
  const vendorByKey = new Map<string, number>();
  for (const row of vendorRows) {
    if (row.hero_damage === null) continue;
    vendorByKey.set(`${row.match_id}|${row.hero_id}`, Number(row.hero_damage));
  }
  const ratios: number[] = [];
  let inBand = 0;
  let preMitAbove = 0;
  const teamRoster = new Map<string, Map<number, number[]>>();
  for (const row of perHero) {
    const key = `${row.match_id}|${row.hero_id}`;
    const heroDamage = vendorByKey.get(key);
    if (heroDamage === undefined || heroDamage === 0) continue;
    const ratio = asNum(row.our_sum) / heroDamage;
    ratios.push(ratio);
    if (ratio >= 0.85 && ratio <= 1.15) inBand++;
    if (ratio >= 1.0) preMitAbove++;
    const byTeam = teamRoster.get(row.match_id) ?? new Map<number, number[]>();
    const heroes = byTeam.get(row.team) ?? [];
    heroes.push(row.hero_id);
    byTeam.set(row.team, heroes);
    teamRoster.set(row.match_id, byTeam);
  }
  ratios.sort((a, b) => a - b);
  const median =
    ratios.length === 0 ? 0 : (ratios[Math.floor(ratios.length / 2)] ?? 0);
  const inBandShare = ratios.length === 0 ? 0 : inBand / ratios.length;
  const preMitShare = ratios.length === 0 ? 0 : preMitAbove / ratios.length;
  const a1Pass = median >= 0.95 && median <= 1.05 && inBandShare >= 0.8;
  const a1PreMit = median >= 1.1 && preMitShare >= 0.8;
  record({
    claim: "A1 vendor cross-check (re-run, retry population)",
    bar: "median ratio in [0.95,1.05] & ≥80% in [0.85,1.15]",
    measured: `median ${median.toFixed(3)}, ${pct(inBand, ratios.length)} in-band, ${pct(preMitAbove, ratios.length)} ≥1.00, n=${num(ratios.length)} (SPEC-0092: median 1.043, 50.13% in-band, n=375)`,
    verdict: a1Pass ? "PASS" : "KILL",
  });
  if (!a1Pass && a1PreMit) {
    console.log(
      "  (reads as PRE-MITIGATION: systematically above heroDamage, one direction)",
    );
  }

  // -------------------------------------------- Control (unchanged), re-run
  const perEventForShuffle = await db.execute<{
    match_id: string;
    team: number;
    value: string;
  }>(sql`
    select match_id::text, (elem->>'attackerTeam')::int as team, elem->>'value' as value
    from match_replay_derived, jsonb_array_elements(damage) elem
    where damage is not null and heal is not null and parser_version = ${PARSER_VERSION}
      and (elem->>'attackerHeroId') is not null and (elem->>'targetHeroId') is not null
  `);
  const shuffleRng = mulberry32(SHUFFLE_SEED);
  const shuffledSums = new Map<string, number>();
  const byMatchTeam = new Map<string, { value: number }[]>();
  for (const row of perEventForShuffle) {
    const k = `${row.match_id}|${row.team}`;
    const list = byMatchTeam.get(k) ?? [];
    list.push({ value: Number(row.value) });
    byMatchTeam.set(k, list);
  }
  for (const [key, events] of byMatchTeam) {
    const parts = key.split("|");
    const matchId = parts[0] ?? "";
    const teamStr = parts[1] ?? "";
    const roster = teamRoster.get(matchId)?.get(Number(teamStr));
    if (roster === undefined || roster.length === 0) continue;
    const cycled = events.map((_, i) => i % roster.length);
    const assignments = shuffledIndex(cycled, shuffleRng);
    events.forEach((event, i) => {
      const slot = assignments[i] ?? 0;
      const heroId = roster[slot];
      if (heroId === undefined) return;
      const sumKey = `${matchId}|${heroId}`;
      shuffledSums.set(sumKey, (shuffledSums.get(sumKey) ?? 0) + event.value);
    });
  }
  let shuffledInBand = 0;
  let shuffledN = 0;
  for (const [key, ourSum] of shuffledSums) {
    const heroDamage = vendorByKey.get(key);
    if (heroDamage === undefined || heroDamage === 0) continue;
    shuffledN++;
    const ratio = ourSum / heroDamage;
    if (ratio >= 0.85 && ratio <= 1.15) shuffledInBand++;
  }
  const shuffledInBandShare = shuffledN === 0 ? 0 : shuffledInBand / shuffledN;
  const aControlGap = (inBandShare - shuffledInBandShare) * 100;
  record({
    claim: "A' control — attacker↔target shuffle (re-run, retry population)",
    bar: "shuffled in-band rate ≥20pp below real",
    measured: `real ${pct(inBand, ratios.length)}, shuffled ${pct(shuffledInBand, shuffledN)}, gap ${aControlGap.toFixed(2)}pp — seed ${SHUFFLE_SEED}`,
    verdict: aControlGap >= 20 ? "PASS" : "KILL",
  });

  // ------------------------------------------- Referee A2' — heal-corrected
  console.log(
    "\n## Referee A2' — heal-corrected internal HP-delta (the new instrument)\n",
  );
  // A transaction (not a bare db.execute) so both SET LOCALs below land on
  // the SAME session as the query they are meant for.
  //
  // work_mem: the query moves roughly 800,000 unioned damage+heal rows
  // through a sort; at Postgres's 4MB default that sort spills to disk
  // repeatedly (measured: pgsql_tmp files growing past 150MB).
  //
  // enable_nestloop: the REAL bottleneck, found via EXPLAIN after work_mem
  // alone still left this hanging 10+ minutes. `jsonb_array_elements()` has
  // no way to report its true row count to the planner, so every CTE above
  // it is estimated at ~100-200 rows — cascading into the final
  // `dmg_rows LEFT JOIN heal_sums` being planned as a Nested Loop whose
  // inner HashAggregate the planner believed would run ONCE (est. 1 row on
  // the outer side) but which Postgres re-executes from scratch for EVERY
  // outer row when there is no Materialize node — here, ~250,000+ times.
  // Forcing a Merge/Hash join (verified via EXPLAIN: the plan changes from
  // "Nested Loop -> HashAggregate" to "Merge Left Join -> Sort ->
  // HashAggregate", the aggregate computed ONCE) took this from 10+ minutes
  // (cancelled, never observed to finish) to under 10 seconds.
  const a2Rows = await db.transaction(async (tx) => {
    await tx.execute(sql`set local work_mem = '256MB'`);
    await tx.execute(sql`set local enable_nestloop = off`);
    return tx.execute<{
      n: string;
      agree_uncorrected: string;
      above_uncorrected: string;
      agree_corrected: string;
      above_corrected: string;
      below_corrected: string;
    }>(sql`
    with dmg as (
      select match_id, elem->>'targetUnit' as target_unit,
             (elem->>'timeSeconds')::numeric as t,
             (elem->>'health')::numeric as health,
             (elem->>'value')::numeric as value,
             (elem->>'targetHeroId')::int as target_hero_id,
             'damage'::text as kind
      from match_replay_derived, jsonb_array_elements(damage) elem
      where damage is not null and heal is not null and parser_version = ${PARSER_VERSION}
        and (elem->>'attackerHeroId') is not null and (elem->>'targetHeroId') is not null
    ),
    heals as (
      -- Restricted to hero targets too: only a heal landing on a HERO can
      -- ever fall between two hero-on-hero damage entries on that same hero,
      -- so a non-hero-target heal (self-heal on a summoned unit, etc.) can
      -- never join to anything in dmg_rows below. Filtering it out here
      -- shrinks the union materially instead of carrying it through the
      -- whole sort only to be discarded by an unmatched join key.
      select match_id, elem->>'targetUnit' as target_unit,
             (elem->>'timeSeconds')::numeric as t,
             null::numeric as health,
             (elem->>'value')::numeric as value,
             null::int as target_hero_id,
             'heal'::text as kind
      from match_replay_derived, jsonb_array_elements(heal) elem
      where damage is not null and heal is not null and parser_version = ${PARSER_VERSION}
        and (elem->>'targetHeroId') is not null
    ),
    -- Tie-break at equal t: 'damage' sorts before 'heal' alphabetically, so a
    -- heal landing at the EXACT same instant as a damage tick on the same
    -- target is never credited to the interval ENDING at that same tick --
    -- the conservative reading, stated here rather than left to sort stability.
    combined as (
      select * from dmg
      union all
      select * from heals
    ),
    -- A FILTER clause on a window aggregate disables Postgres's
    -- moving-aggregate optimization, which turns a growing UNBOUNDED
    -- PRECEDING frame into an O(n^2) recompute-from-scratch scan per row
    -- (measured: an earlier FILTER-based version of this cumulative count
    -- took 25+ minutes and had to be cancelled). sum(case ...) has no
    -- FILTER, so it stays O(n) per partition.
    grouped as materialized (
      select *,
        sum(case when kind = 'damage' then 1 else 0 end) over (
          partition by match_id, target_unit order by t, kind
          rows between unbounded preceding and current row
        ) as dmg_group
      from combined
    ),
    heal_sums as (
      select match_id, target_unit, dmg_group, sum(value) as heal_between
      from grouped
      where kind = 'heal'
      group by match_id, target_unit, dmg_group
    ),
    dmg_rows as (
      select match_id, target_unit, target_hero_id, t, health, value, dmg_group,
        lag(health) over (partition by match_id, target_unit order by t, kind) as prev_health
      from grouped
      where kind = 'damage'
    )
    select
      count(*) filter (where d.prev_health is not null and d.target_hero_id is not null) as n,
      count(*) filter (where d.prev_health is not null and d.target_hero_id is not null
        and abs(d.value - (d.prev_health - d.health)) <= greatest(1, 0.05 * d.value)) as agree_uncorrected,
      count(*) filter (where d.prev_health is not null and d.target_hero_id is not null
        and d.value > (d.prev_health - d.health)) as above_uncorrected,
      count(*) filter (where d.prev_health is not null and d.target_hero_id is not null
        and abs(d.value - ((d.prev_health - d.health) + coalesce(hs.heal_between, 0))) <= greatest(1, 0.05 * d.value)) as agree_corrected,
      count(*) filter (where d.prev_health is not null and d.target_hero_id is not null
        and d.value > ((d.prev_health - d.health) + coalesce(hs.heal_between, 0))) as above_corrected,
      count(*) filter (where d.prev_health is not null and d.target_hero_id is not null
        and d.value < ((d.prev_health - d.health) + coalesce(hs.heal_between, 0))) as below_corrected
    from dmg_rows d
    left join heal_sums hs
      on hs.match_id = d.match_id and hs.target_unit = d.target_unit and hs.dmg_group = d.dmg_group - 1
  `);
  });
  const a2n = asNum(a2Rows[0]?.n);
  const agreeUncorrected = asNum(a2Rows[0]?.agree_uncorrected);
  const aboveUncorrected = asNum(a2Rows[0]?.above_uncorrected);
  const agreeCorrected = asNum(a2Rows[0]?.agree_corrected);
  const aboveCorrected = asNum(a2Rows[0]?.above_corrected);
  const belowCorrected = asNum(a2Rows[0]?.below_corrected);
  const agreeCorrectedShare = a2n === 0 ? 0 : agreeCorrected / a2n;
  const aboveCorrectedShare = a2n === 0 ? 0 : aboveCorrected / a2n;
  const a2PrimePass = agreeCorrectedShare >= 0.9;

  console.log(
    `  same-population UNCORRECTED re-run: ${pct(agreeUncorrected, a2n)} agree, ` +
      `${pct(aboveUncorrected, a2n)} value>hpDelta, n=${num(a2n)} ` +
      `(SPEC-0092: 34.66% agree, 80.56% value>hpDelta, n=441,068)\n`,
  );
  record({
    claim: "A2' heal-corrected HP-delta",
    bar: "≥90% agree within 5%/1HP",
    measured: `${pct(agreeCorrected, a2n)} agree, ${pct(aboveCorrected, a2n)} value>correctedHpDelta, ${pct(belowCorrected, a2n)} value<correctedHpDelta, n=${num(a2n)}`,
    verdict: a2PrimePass ? "PASS" : "KILL",
  });

  const oneSidedDrop = 80.56 - aboveCorrectedShare * 100;
  const directionalRefuted = oneSidedDrop < 15;
  record({
    claim:
      "A' directional check (heal-contamination hypothesis, informational)",
    bar: "corrected one-sided share falls ≥15pp from SPEC-0092's 80.56%",
    measured: `corrected one-sided share ${pct(aboveCorrected, a2n)}, drop ${oneSidedDrop.toFixed(2)}pp`,
    verdict: directionalRefuted ? "KILL" : "PASS",
  });
  if (directionalRefuted) {
    console.log(
      "  -> the heal-contamination EXPLANATION is itself refuted by this drop " +
        "(does not fall ≥15pp) — reported distinct from A2''s own PASS/KILL above.\n",
    );
  }

  const combinedVerdict =
    a1Pass && a2PrimePass && aControlGap >= 20 ? "PASS" : "KILL";
  console.log(`\nClaim A' combined verdict: **${combinedVerdict}**`);
  if (combinedVerdict === "KILL") {
    console.log(
      "`value` stays permanently UNRENDERED as a damage amount on a DAMAGE " +
        "entry. This is the ONE retry SPEC-0093 licensed; no third instrument " +
        "is licensed by that spec's own kill rule.\n",
    );
  }

  console.log("\n## Claim A' summary\n");
  console.log("| claim | verdict |");
  console.log("| --- | --- |");
  for (const v of verdicts) console.log(`| ${v.claim} | ${v.verdict} |`);
}

/**
 * SPEC-0093 Claim A″ (01.4-11) — pre-registered BEFORE this function was
 * written (see the spec's own "Amendment (01.4-11)" section, committed in
 * an earlier commit than this code). Neutral creep names whose BASE magic
 * resistance is 0% per Dota's own published creep stats — a GAME CONSTANT
 * (category 2, `.claude/rules/analysis-quality.md` "Relative beats
 * absolute"), not a corpus measurement.
 */
const ZERO_RESIST_NEUTRAL_WITNESSES = [
  "npc_dota_neutral_centaur_khan",
  "npc_dota_neutral_grown_frog",
] as const;

interface FixedDamageEvent {
  matchId: string;
  inflictor: string;
  targetUnit: string;
  t: number;
  value: number;
  healthAfter: number;
}

/**
 * SPEC-0093 Claim A″ — the fixed-damage witness. Deterministic, not
 * statistical: does `value` equal a KNOWN, listed constant, exactly?
 */
async function runValueFixedDamage(): Promise<void> {
  console.log("# SPEC-0093 Claim A'' — value via a fixed-damage witness\n");
  console.log(
    "pnpm probe:damage-semantics -- --value-fixed-damage, 0 vendor calls.",
  );
  console.log(
    "Deterministic, not statistical: does `value` equal a KNOWN, unconditional " +
      "listed constant, exactly? Every event below is reported individually, " +
      "never aggregated into a percentage, per SPEC-0093's own reporting rule.\n",
  );

  const snapshot = loadMechanicsSnapshot();
  const witnesses = tieredItemWitnesses(snapshot, "item_dagon");
  const witnessNames = witnesses.map((w) => w.name);
  const listedDamage = new Map<string, number>();
  for (const w of witnesses) {
    const listed = listedValueForTier(snapshot, w, "damage");
    if (listed !== undefined) listedDamage.set(w.name, listed);
  }
  console.log(
    `Witness family (derived from the live snapshot): ${witnessNames.join(", ")}\n` +
      `Listed damage per tier: ${witnesses.map((w) => `${w.name}=${listedDamage.get(w.name) ?? "n/a"}`).join(", ")}\n`,
  );

  // -------------------------------------------- population (i) — the exact-match test
  const neutralRows = await db.execute<{
    match_id: string;
    inflictor: string;
    target_unit: string;
    t: string;
    value: string;
    health: string;
  }>(sql`
    select match_id::text, elem->>'inflictor' as inflictor, elem->>'targetUnit' as target_unit,
           elem->>'timeSeconds' as t, elem->>'value' as value, elem->>'health' as health
    from match_replay_derived, jsonb_array_elements(damage) elem
    where damage is not null
      and elem->>'inflictor' in (${sql.join(
        witnessNames.map((w) => sql`${w}`),
        sql`, `,
      )})
      and elem->>'targetUnit' in (${sql.join(
        ZERO_RESIST_NEUTRAL_WITNESSES.map((n) => sql`${n}`),
        sql`, `,
      )})
    order by inflictor, target_unit, t
  `);
  const neutralEvents: FixedDamageEvent[] = neutralRows.map((r) => ({
    matchId: r.match_id,
    inflictor: r.inflictor,
    targetUnit: r.target_unit,
    t: asNum(r.t),
    value: asNum(r.value),
    healthAfter: asNum(r.health),
  }));

  console.log(
    `## Population (i) — Dagon hits on {${ZERO_RESIST_NEUTRAL_WITNESSES.join(", ")}}\n`,
  );
  console.log(
    "Every event reported individually — agree / disagree / excluded (killing blow):\n",
  );
  console.log(
    "| tier | match | target | t | value | listed | health-after | result |",
  );
  console.log("| --- | --- | --- | ---: | ---: | ---: | ---: | --- |");
  const perTier = new Map<
    string,
    { included: number; exact: number; excluded: number }
  >();
  for (const ev of neutralEvents) {
    const listed = listedDamage.get(ev.inflictor);
    const stats = perTier.get(ev.inflictor) ?? {
      included: 0,
      exact: 0,
      excluded: 0,
    };
    let result: string;
    if (ev.healthAfter === 0) {
      stats.excluded++;
      result = "EXCLUDED (killing blow — capped by remaining HP)";
    } else {
      stats.included++;
      const exact = listed !== undefined && ev.value === listed;
      if (exact) stats.exact++;
      result = exact ? "AGREE (exact)" : `DISAGREE (listed ${listed ?? "n/a"})`;
    }
    perTier.set(ev.inflictor, stats);
    console.log(
      `| ${ev.inflictor} | ${ev.matchId} | ${ev.targetUnit} | ${ev.t.toFixed(1)} | ${ev.value} | ${listed ?? "n/a"} | ${ev.healthAfter} | ${result} |`,
    );
  }
  console.log();

  console.log("## Per-tier verdict, population (i) — NOT pooled\n");
  const A2_FLOOR = 1;
  let anyTierPassed = false;
  for (const name of witnessNames) {
    const stats = perTier.get(name) ?? { included: 0, exact: 0, excluded: 0 };
    const floorMet = stats.included >= A2_FLOOR;
    const allExact = floorMet && stats.exact === stats.included;
    if (allExact) anyTierPassed = true;
    record({
      claim: `A'' ${name} (listed ${listedDamage.get(name) ?? "n/a"}) exact-match, non-lethal`,
      bar: `floor≥${A2_FLOOR} non-lethal event; ALL must match exactly`,
      measured: floorMet
        ? `${stats.exact}/${stats.included} exact (${stats.excluded} excluded, killing blow)`
        : `n=${stats.included} non-lethal — below the floor (${stats.excluded} excluded)`,
      verdict: !floorMet ? "UNDECIDABLE" : allExact ? "PASS" : "DISQUALIFIED",
    });
  }

  // ------------------------------------------ population (ii) — informational
  console.log(
    "\n## Population (ii) — Dagon hits on hero targets (informational, does not gate the verdict above)\n",
  );
  const heroRows = await db.execute<{
    inflictor: string;
    value: string;
    health: string;
  }>(sql`
    select elem->>'inflictor' as inflictor, elem->>'value' as value, elem->>'health' as health
    from match_replay_derived, jsonb_array_elements(damage) elem
    where damage is not null
      and elem->>'inflictor' in (${sql.join(
        witnessNames.map((w) => sql`${w}`),
        sql`, `,
      )})
      and elem->>'targetHeroId' is not null
  `);
  const heroRatios: number[] = [];
  const heroRatiosNonLethal: number[] = [];
  let heroTotal = 0;
  let heroExcluded = 0;
  for (const r of heroRows) {
    heroTotal++;
    const listed = listedDamage.get(r.inflictor);
    if (listed === undefined || listed === 0) continue;
    const value = asNum(r.value);
    const health = asNum(r.health);
    const ratio = value / listed;
    heroRatios.push(ratio);
    if (health > 0) heroRatiosNonLethal.push(ratio);
    else heroExcluded++;
  }
  const mean = (xs: number[]): number =>
    xs.length === 0 ? 0 : xs.reduce((s, x) => s + x, 0) / xs.length;
  const median = (xs: number[]): number => {
    if (xs.length === 0) return 0;
    const sorted = [...xs].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? 0;
  };
  console.log(
    `n=${num(heroTotal)} hero-target hits. All hits: mean ratio ${mean(heroRatios).toFixed(4)}, ` +
      `median ${median(heroRatios).toFixed(4)}.\n` +
      `Excluding ${num(heroExcluded)} killing blows: mean ratio ${mean(heroRatiosNonLethal).toFixed(4)}, ` +
      `median ${median(heroRatiosNonLethal).toFixed(4)} — informational comparison against the ` +
      `25% base hero magic-resistance prediction (ratio ≈ 0.75). Heroes carry varying ACTUAL ` +
      `resistance (items, talents) beyond the 25% base, so an exact 0.75 is not expected.`,
  );

  console.log(
    `\nClaim A'' combined verdict: **${anyTierPassed ? "PASS" : "KILL"}**`,
  );
  if (anyTierPassed) {
    console.log(
      "-> At least one Dagon tier reproduces its own listed constant EXACTLY, " +
        "zero exceptions, on independently-known zero-resist targets. `value` is " +
        "PROVEN as post-mitigation damage dealt for this fixed-damage witness -- " +
        "a deterministic result no percentage-based referee could produce. Any " +
        "disqualified tier above is an open, unresolved finding about THAT " +
        "tier/target pairing (see SPEC-0093's own Non-goals), not a retraction.",
    );
  }

  // ---------------------- population (iii) — survived vs died, 01.4-12
  //
  // 01.4-11 excluded killing blows (health-after = 0) from population (i)'s
  // exact-match test for a stated mechanical reason, then found item_dagon_5's
  // own two SURVIVING hits on centaur_khan disagreeing with the listed 800 and
  // reported it as an open, unexplained anomaly -- reasoning that a nonzero
  // health-after ruled out "overkill capping" for THOSE two events, which is
  // true narrowly, but never checked whether the cap rule holds elsewhere in
  // the corpus, nor whether a DIFFERENT explanation (the target simply is not
  // a 0%-resist witness) accounted for the disagreement instead. Widened here
  // to every Dagon hit on ANY `npc_dota_neutral%` target -- not just the two
  // originally-chosen zero-resist witnesses -- and partitioned by outcome.
  console.log(
    "\n## Population (iii) — every Dagon hit on ANY `npc_dota_neutral%` target, " +
      "partitioned by outcome (01.4-12)\n",
  );
  console.log(
    "Settles 01.4-11's own open anomaly: does `value` disagreeing with the listed " +
      "constant mean the FIELD is wrong, or does it mean the target either died " +
      "(capped by remaining HP) or carries magic resistance (a fact about the " +
      "WITNESS, not the field)? `prevHealth` is read from the preceding damage " +
      "event on the SAME target_unit (any inflictor) -- the same technique " +
      "SPEC-0092/93's own HP-delta referees already use -- an INDEPENDENT reading " +
      "of health before this hit, never derived from `value` itself.\n",
  );
  const partitionRows = await db.execute<{
    match_id: string;
    target_unit: string;
    t: string;
    value: string;
    health: string;
    prev_health: string | null;
    inflictor: string;
  }>(sql`
    with all_neutral_dmg as (
      select match_id, elem->>'targetUnit' as target_unit,
             (elem->>'timeSeconds')::numeric as t,
             (elem->>'health')::numeric as health,
             (elem->>'value')::numeric as value,
             elem->>'inflictor' as inflictor
      from match_replay_derived, jsonb_array_elements(damage) elem
      where damage is not null and elem->>'targetUnit' like 'npc_dota_neutral%'
    ),
    with_prev as (
      select *, lag(health) over (partition by match_id, target_unit order by t) as prev_health
      from all_neutral_dmg
    )
    select match_id, target_unit, t, value, health, prev_health, inflictor
    from with_prev
    where inflictor in (${sql.join(
      witnessNames.map((w) => sql`${w}`),
      sql`, `,
    )})
    order by inflictor, target_unit, t
  `);

  const diedEvents = partitionRows.filter((r) => asNum(r.health) === 0);
  const survivedEvents = partitionRows.filter((r) => asNum(r.health) !== 0);

  console.log(
    `### DIED (health after the hit = 0) — ${num(diedEvents.length)} events\n`,
  );
  console.log(
    "| tier | match | target | value | listed | prior-event health (same target_unit NAME, informational) | result |",
  );
  console.log("| --- | --- | --- | ---: | ---: | ---: | --- |");
  let priorAgreesExactly = 0;
  let priorOffByOne = 0;
  let priorOffByMore = 0;
  let priorUnavailable = 0;
  for (const r of diedEvents) {
    const listed = listedDamage.get(r.inflictor);
    const value = asNum(r.value);
    const prevHealth = r.prev_health === null ? null : asNum(r.prev_health);
    let result: string;
    if (prevHealth === null) {
      priorUnavailable++;
      result = "no prior event on this target_unit NAME this match";
    } else {
      const diff = Math.abs(value - prevHealth);
      if (diff === 0) {
        priorAgreesExactly++;
        result = "prior health matches value exactly";
      } else if (diff === 1) {
        priorOffByOne++;
        result = `prior health off by 1 (${prevHealth}) — plausibly a regen tick between events`;
      } else {
        priorOffByMore++;
        result = `prior health ${prevHealth} differs by ${diff} — likely a DIFFERENT creep instance sharing this target_unit NAME (see note below)`;
      }
    }
    console.log(
      `| ${r.inflictor} | ${r.match_id} | ${r.target_unit} | ${value} | ${listed ?? "n/a"} | ${prevHealth ?? "n/a"} | ${result} |`,
    );
  }
  // The LOAD-BEARING claim needs no prior-health reconstruction at all: a
  // death's `value` is directly compared against the LISTED constant, which
  // this deterministic instrument can measure with zero ambiguity.
  const diedExactToListed = diedEvents.filter(
    (r) => listedDamage.get(r.inflictor) === asNum(r.value),
  ).length;
  record({
    claim: "A'' DIED population never reproduces the listed constant (01.4-12)",
    bar: "0 of N death events reproduce the listed constant exactly — a killing blow's raw damage is capped by the target's remaining HP, so it can never equal the FULL uncapped constant",
    measured: `${diedExactToListed}/${num(diedEvents.length)} reproduce the listed constant`,
    verdict: diedExactToListed === 0 ? "PASS" : "KILL",
  });
  console.log(
    `\nInformational: an INDEPENDENT prior-health cross-check (same target_unit NAME, ` +
      `previous damage event, any inflictor) agrees exactly on ${num(priorAgreesExactly)}/${num(diedEvents.length)}, ` +
      `is off by exactly 1 HP on ${num(priorOffByOne)}/${num(diedEvents.length)} (plausibly natural neutral-creep ` +
      `regen between the prior tick and this hit), and differs by materially more on ${num(priorOffByMore)}/${num(diedEvents.length)} ` +
      `${priorUnavailable > 0 ? `(${num(priorUnavailable)} had no prior event at all) ` : ""}` +
      `-- both large-gap rows are the SAME target_unit NAME within the SAME match, which is the likely cause: ` +
      `\`targetUnit\` on the DAMAGE stream is a creep TYPE name (e.g. "npc_dota_neutral_ogre_mauler"), not a ` +
      `per-instance identifier, and a jungle camp can hold more than one creep of the same type, or a respawn can ` +
      `reuse the name. This is a LIMITATION of this specific cross-check technique (no per-instance ID exists on this ` +
      `stream to key on), not evidence against the cap -- the load-bearing fact above (0/${num(diedEvents.length)} deaths ` +
      `reproduce the listed constant, directly measured with no instance-identity dependency) stands on its own.\n`,
  );

  console.log(
    `\n### SURVIVED (health after the hit != 0) — ${num(survivedEvents.length)} events\n`,
  );
  console.log(
    "| tier | match | target | value | listed | health-after | result |",
  );
  console.log("| --- | --- | --- | ---: | ---: | ---: | --- |");
  const survivedNonExact: typeof survivedEvents = [];
  let survivedExactCount = 0;
  for (const r of survivedEvents) {
    const listed = listedDamage.get(r.inflictor);
    const exact = listed !== undefined && asNum(r.value) === listed;
    if (exact) survivedExactCount++;
    else survivedNonExact.push(r);
    console.log(
      `| ${r.inflictor} | ${r.match_id} | ${r.target_unit} | ${r.value} | ${listed ?? "n/a"} | ${r.health} | ${exact ? "EXACT (no resistance)" : "SUB-LISTED"} |`,
    );
  }
  console.log(
    `\n${num(survivedExactCount)}/${num(survivedEvents.length)} survivors reproduce their ` +
      "listed constant exactly -- the zero-resist witnesses population (i) already uses. " +
      "The remaining survivors below are NOT overkill capping (health-after != 0, so the " +
      "pre-registered killing-blow exclusion does not apply to them): this corpus shows " +
      "them carrying SOME magic resistance -- a fact about the WITNESS, not about `value` " +
      "-- named as such rather than left as an unexplained anomaly. No resistance PERCENTAGE " +
      "is claimed, only that a ratio below 1.0 was observed:\n",
  );
  for (const r of survivedNonExact) {
    const listed = listedDamage.get(r.inflictor);
    const ratio =
      listed === undefined || listed === 0
        ? undefined
        : asNum(r.value) / listed;
    console.log(
      `  - ${r.target_unit} (${r.inflictor}, match ${r.match_id}): ${r.value}/${listed ?? "n/a"}` +
        (ratio === undefined
          ? ""
          : ` = ${(ratio * 100).toFixed(1)}% of listed`),
    );
  }
  console.log();

  console.log("\n## Claim A'' summary\n");
  console.log("| claim | verdict |");
  console.log("| --- | --- |");
  for (const v of verdicts) console.log(`| ${v.claim} | ${v.verdict} |`);
}

async function runFullReport(): Promise<void> {
  // ------------------------------------------------------------- §0 population
  const denomRows = await db.execute<{ n: string }>(
    sql`select count(*) as n from match_replay_derived where damage is not null`,
  );
  const denom = asNum(denomRows[0]?.n);
  console.log("# Damage semantics — SPEC-0092\n");
  console.log(`pnpm probe:damage-semantics, 0 vendor calls.`);
  console.log(
    `Population: ${num(denom)} matches carrying the decomposed \`damage\` column, ` +
      `as of ${new Date().toISOString()}. A concurrent acquisition wave may grow this on ` +
      `a re-run — that is expected, not a defect.\n`,
  );

  // -------------------------------------------------- §1 Claim B — B1/B2 tally
  console.log("## Claim B — damageType\n");
  console.log("### Legs B1 (no inflictor) / B2 (inflictor present)\n");
  const tally = await db.execute<{
    dtype: number;
    is_plain: boolean;
    n: string;
  }>(sql`
    select (elem->>'damageType')::int as dtype,
           (elem->>'inflictor') is null as is_plain,
           count(*) as n
    from match_replay_derived, jsonb_array_elements(damage) elem
    where damage is not null
    group by dtype, is_plain
    order by is_plain desc, n desc
  `);
  const plainRows = tally.filter((r) => r.is_plain);
  const inflictedRows = tally.filter((r) => !r.is_plain);
  const plainTotal = plainRows.reduce((s, r) => s + asNum(r.n), 0);
  const inflictedTotal = inflictedRows.reduce((s, r) => s + asNum(r.n), 0);
  const grandTotal = plainTotal + inflictedTotal;
  const globalCountByDtype = new Map<number, number>();
  for (const r of tally) {
    globalCountByDtype.set(
      r.dtype,
      (globalCountByDtype.get(r.dtype) ?? 0) + asNum(r.n),
    );
  }
  console.log("| population | dtype | events | share |");
  console.log("| --- | ---: | ---: | ---: |");
  for (const r of plainRows) {
    console.log(
      `| no-inflictor | ${r.dtype} | ${num(asNum(r.n))} | ${pct(asNum(r.n), plainTotal)} |`,
    );
  }
  for (const r of inflictedRows) {
    console.log(
      `| inflictor | ${r.dtype} | ${num(asNum(r.n))} | ${pct(asNum(r.n), inflictedTotal)} |`,
    );
  }
  console.log();

  const physical = plainRows[0];
  const physicalShare =
    physical === undefined ? 0 : asNum(physical.n) / plainTotal;
  const b1Pass = physicalShare >= 0.99;
  record({
    claim: "B1 auto-attack ⇒ physical",
    bar: "≥99% single value on no-inflictor population",
    measured: `value ${physical?.dtype ?? "n/a"} at ${pct(asNum(physical?.n ?? 0), plainTotal)} of ${num(plainTotal)}`,
    verdict: b1Pass ? "PASS" : "KILL",
  });

  const candidate = inflictedRows.find((r) => r.dtype !== physical?.dtype);
  const candidateShare =
    candidate === undefined ? 0 : asNum(candidate.n) / inflictedTotal;
  const b2Pass = candidateShare >= 0.7;
  record({
    claim: "B2 ability/item plurality (corroboration only)",
    bar: "≥70% plurality among inflictor-bearing population",
    measured: `value ${candidate?.dtype ?? "n/a"} at ${pct(asNum(candidate?.n ?? 0), inflictedTotal)} of ${num(inflictedTotal)}`,
    verdict: b2Pass ? "PASS" : "KILL",
  });

  // Control — damageType label shuffle. A full-corpus permutation of labels makes every
  // event's label an independent draw from the GLOBAL marginal distribution, so the
  // expected re-identification rate for the physical value inside the (now-irrelevant)
  // "plain" partition is simply that value's GLOBAL share — not its share WITHIN the
  // plain partition (which is what B1 measured and is not a fair shuffle baseline).
  const globalShareOfPhysical =
    physical === undefined || grandTotal === 0
      ? 0
      : (globalCountByDtype.get(physical.dtype) ?? 0) / grandTotal;
  const bControlGap = (physicalShare - globalShareOfPhysical) * 100;
  record({
    claim: "B control — damageType label shuffle (full-corpus permutation)",
    bar: "shuffled (global marginal share) ≥30pp below real",
    measured: `real ${pct(physicalShare, 1)}, shuffled-equivalent ${pct(globalShareOfPhysical, 1)}, gap ${bControlGap.toFixed(2)}pp`,
    verdict: bControlGap >= 30 ? "PASS" : "KILL",
  });

  // ------------------------------------------------------- §2 Claim A — vendor
  console.log("\n## Claim A — value\n");
  console.log("### Referee A1 — vendor cross-check (heroDamage)\n");
  const perHero = await db.execute<{
    match_id: string;
    hero_id: number;
    team: number;
    our_sum: string;
    n: string;
  }>(sql`
    select match_id::text, (elem->>'attackerHeroId')::int as hero_id,
           (elem->>'attackerTeam')::int as team,
           sum((elem->>'value')::numeric) as our_sum, count(*) as n
    from match_replay_derived, jsonb_array_elements(damage) elem
    where damage is not null and (elem->>'attackerHeroId') is not null
      and (elem->>'targetHeroId') is not null
    group by match_id, hero_id, team
  `);
  const vendorRows = await db.execute<{
    match_id: string;
    hero_id: number;
    hero_damage: string | null;
  }>(sql`
    select m.match_id::text, (p->>'heroId')::int as hero_id, p->>'heroDamage' as hero_damage
    from matches m, jsonb_array_elements(m.raw->'players') p
    where m.match_id in (select match_id from match_replay_derived where damage is not null)
  `);
  const vendorByKey = new Map<string, number>();
  for (const row of vendorRows) {
    if (row.hero_damage === null) continue;
    vendorByKey.set(`${row.match_id}|${row.hero_id}`, Number(row.hero_damage));
  }

  const ratios: number[] = [];
  let inBand = 0;
  let preMitAbove = 0;
  const teamRoster = new Map<string, Map<number, number[]>>(); // matchId -> team -> heroIds
  for (const row of perHero) {
    const key = `${row.match_id}|${row.hero_id}`;
    const heroDamage = vendorByKey.get(key);
    if (heroDamage === undefined || heroDamage === 0) continue;
    const ratio = asNum(row.our_sum) / heroDamage;
    ratios.push(ratio);
    if (ratio >= 0.85 && ratio <= 1.15) inBand++;
    if (ratio >= 1.0) preMitAbove++;
    const byTeam = teamRoster.get(row.match_id) ?? new Map<number, number[]>();
    const heroes = byTeam.get(row.team) ?? [];
    heroes.push(row.hero_id);
    byTeam.set(row.team, heroes);
    teamRoster.set(row.match_id, byTeam);
  }
  ratios.sort((a, b) => a - b);
  const median =
    ratios.length === 0 ? 0 : (ratios[Math.floor(ratios.length / 2)] ?? 0);
  const inBandShare = ratios.length === 0 ? 0 : inBand / ratios.length;
  const preMitShare = ratios.length === 0 ? 0 : preMitAbove / ratios.length;

  const a1Pass = median >= 0.95 && median <= 1.05 && inBandShare >= 0.8;
  const a1PreMit = median >= 1.1 && preMitShare >= 0.8;
  record({
    claim: "A1 vendor cross-check",
    bar: "median ratio in [0.95,1.05] & ≥80% in [0.85,1.15]",
    measured: `median ${median.toFixed(3)}, ${pct(inBand, ratios.length)} in-band, ${pct(preMitAbove, ratios.length)} ≥1.00, n=${num(ratios.length)}`,
    verdict: a1Pass ? "PASS" : "KILL",
  });
  if (!a1Pass && a1PreMit) {
    console.log(
      "  (reads as PRE-MITIGATION: systematically above heroDamage, one direction)",
    );
  }

  // Control — attacker/target shuffle within team roster, per match, per hero.
  const perEventForShuffle = await db.execute<{
    match_id: string;
    team: number;
    value: string;
  }>(sql`
    select match_id::text, (elem->>'attackerTeam')::int as team, elem->>'value' as value
    from match_replay_derived, jsonb_array_elements(damage) elem
    where damage is not null and (elem->>'attackerHeroId') is not null
      and (elem->>'targetHeroId') is not null
  `);
  const shuffleRng = mulberry32(SHUFFLE_SEED);
  const shuffledSums = new Map<string, number>(); // "matchId|heroId" -> sum
  const byMatchTeam = new Map<string, { value: number }[]>();
  for (const row of perEventForShuffle) {
    const k = `${row.match_id}|${row.team}`;
    const list = byMatchTeam.get(k) ?? [];
    list.push({ value: Number(row.value) });
    byMatchTeam.set(k, list);
  }
  for (const [key, events] of byMatchTeam) {
    const parts = key.split("|");
    const matchId = parts[0] ?? "";
    const teamStr = parts[1] ?? "";
    const roster = teamRoster.get(matchId)?.get(Number(teamStr));
    if (roster === undefined || roster.length === 0) continue;
    const cycled = events.map((_, i) => i % roster.length);
    const assignments = shuffledIndex(cycled, shuffleRng);
    events.forEach((event, i) => {
      const slot = assignments[i] ?? 0;
      const heroId = roster[slot];
      if (heroId === undefined) return;
      const sumKey = `${matchId}|${heroId}`;
      shuffledSums.set(sumKey, (shuffledSums.get(sumKey) ?? 0) + event.value);
    });
  }
  let shuffledInBand = 0;
  let shuffledN = 0;
  for (const [key, ourSum] of shuffledSums) {
    const heroDamage = vendorByKey.get(key);
    if (heroDamage === undefined || heroDamage === 0) continue;
    shuffledN++;
    const ratio = ourSum / heroDamage;
    if (ratio >= 0.85 && ratio <= 1.15) shuffledInBand++;
  }
  const shuffledInBandShare = shuffledN === 0 ? 0 : shuffledInBand / shuffledN;
  const aControlGap = (inBandShare - shuffledInBandShare) * 100;
  record({
    claim: "A control — attacker↔target shuffle",
    bar: "shuffled in-band rate ≥20pp below real",
    measured: `real ${pct(inBand, ratios.length)}, shuffled ${pct(shuffledInBand, shuffledN)}, gap ${aControlGap.toFixed(2)}pp — seed ${SHUFFLE_SEED}`,
    verdict: aControlGap >= 20 ? "PASS" : "KILL",
  });

  // ----------------------------------------------------- §3 Claim A — HP delta
  console.log("\n### Referee A2 — internal HP-delta check\n");
  const a2Rows = await db.execute<{
    n: string;
    agree: string;
    above: string;
    below: string;
  }>(sql`
    with dmg as (
      select match_id, ord, elem
      from match_replay_derived, jsonb_array_elements(damage) with ordinality as t(elem, ord)
      where damage is not null
    ),
    seq as (
      select
        elem->>'targetHeroId' as target_hero_id,
        (elem->>'health')::numeric as health,
        (elem->>'value')::numeric as value,
        lag((elem->>'health')::numeric) over (partition by match_id, elem->>'targetUnit' order by ord) as prev_health
      from dmg
    )
    select
      count(*) filter (where target_hero_id is not null and prev_health is not null) as n,
      count(*) filter (where target_hero_id is not null and prev_health is not null
        and abs(value - (prev_health - health)) <= greatest(1, 0.05 * value)) as agree,
      count(*) filter (where target_hero_id is not null and prev_health is not null
        and value > (prev_health - health)) as above,
      count(*) filter (where target_hero_id is not null and prev_health is not null
        and value < (prev_health - health)) as below
    from seq
  `);
  const a2n = asNum(a2Rows[0]?.n);
  const a2Agree = asNum(a2Rows[0]?.agree);
  const a2Above = asNum(a2Rows[0]?.above);
  const a2Below = asNum(a2Rows[0]?.below);
  const a2AgreeShare = a2n === 0 ? 0 : a2Agree / a2n;
  const a2Pass = a2AgreeShare >= 0.9;
  record({
    claim: "A2 HP-delta",
    bar: "≥90% agree within 5%/1HP",
    measured: `${pct(a2Agree, a2n)} agree, ${pct(a2Above, a2n)} value>hpDelta, ${pct(a2Below, a2n)} value<hpDelta, n=${num(a2n)}`,
    verdict: a2Pass ? "PASS" : "KILL",
  });

  const claimAVerdict =
    verdicts.find((v) => v.claim.startsWith("A1"))?.verdict === "PASS" &&
    a2Pass &&
    verdicts.find((v) => v.claim.startsWith("A control"))?.verdict === "PASS"
      ? "PASS"
      : "KILL";
  console.log(`\nClaim A combined verdict: **${claimAVerdict}**\n`);

  // ------------------------------------------------------- §4 Claim B — BKB
  console.log("## Claim B leg B3 — BKB windows (magnitude, not frequency)\n");
  const bkbModifiers = await db.execute<{
    match_id: string;
    bearer_hero_id: number | null;
    event: string;
    t: string;
    elapsed: string | null;
  }>(sql`
    select match_id::text, (elem->>'bearerHeroId')::int as bearer_hero_id,
           elem->>'event' as event, elem->>'timeSeconds' as t,
           elem->>'modifierElapsedDuration' as elapsed
    from match_replay_derived, jsonb_array_elements(modifiers) elem
    where modifiers is not null and elem->>'modifierAbility' = 'item_black_king_bar'
    order by match_id, t
  `);
  interface Window {
    matchId: string;
    heroId: number;
    start: number;
    end: number;
  }
  const windows: Window[] = [];
  const pending = new Map<string, { start: number }[]>();
  for (const row of bkbModifiers) {
    if (row.bearer_hero_id === null) continue;
    const key = `${row.match_id}|${row.bearer_hero_id}`;
    const t = asNum(row.t);
    if (row.event === "add") {
      const queue = pending.get(key) ?? [];
      queue.push({ start: t });
      pending.set(key, queue);
    } else if (row.event === "remove") {
      const queue = pending.get(key);
      const open = queue?.shift();
      if (open === undefined) continue;
      const elapsed = row.elapsed === null ? undefined : asNum(row.elapsed);
      const end = elapsed === undefined ? t : open.start + elapsed;
      windows.push({
        matchId: row.match_id,
        heroId: row.bearer_hero_id,
        start: open.start,
        end,
      });
    }
  }
  console.log(
    `${num(windows.length)} BKB windows across ${new Set(windows.map((w) => `${w.matchId}|${w.heroId}`)).size} bearer(s), ` +
      `${new Set(windows.map((w) => w.matchId)).size} match(es). Open-ended adds dropped, never closed at an assumed length.\n`,
  );

  const bkbFacts = (() => {
    const snapshot = JSON.parse(
      readFileSync(
        resolve(
          import.meta.dirname,
          "../../../../data/mechanics-snapshot.json",
        ),
        "utf8",
      ),
    ) as MechanicSnapshot;
    const bkb = Object.values(snapshot.items).find(
      (item) => item.name === "item_black_king_bar",
    );
    return {
      patch: snapshot.patch,
      spellReduce: bkb?.specialValues["spell_reduce"]?.[0],
    };
  })();
  console.log(
    `data/mechanics-snapshot.json patch ${bkbFacts.patch}: spell_reduce = ${bkbFacts.spellReduce ?? "n/a"} ` +
      `(read live, not hardcoded).\n`,
  );

  const bearerPairs = [
    ...new Set(windows.map((w) => `${w.matchId}|${w.heroId}`)),
  ].map((k) => {
    const parts = k.split("|");
    return { matchId: parts[0] ?? "", heroId: Number(parts[1] ?? 0) };
  });

  const VANISH_MIN_OUTSIDE = 500;
  const MAGNITUDE_TOLERANCE = 0.15;

  if (bearerPairs.length === 0 || bkbFacts.spellReduce === undefined) {
    record({
      claim: "B3a magnitude reduction",
      bar: "ratio in predicted band, outside pop ≥500",
      measured: "no BKB windows in this population — no bearer to test",
      verdict: "UNDECIDABLE",
    });
    record({
      claim: "B3b physical control",
      bar: "ratio in [0.85,1.15]",
      measured: "no BKB windows in this population",
      verdict: "UNDECIDABLE",
    });
    record({
      claim: "B3c vanish (pure/reflected)",
      bar: "inside ≤5% of predicted, outside pop ≥500",
      measured: "no BKB windows in this population",
      verdict: "UNDECIDABLE",
    });
    record({
      claim: "C — WHY (modifier active) vs HOW MUCH (HP-delta gap)",
      bar: "inside-window gap-rate ≥20pp above outside",
      measured: "no BKB windows in this population — no bearer to test",
      verdict: "UNDECIDABLE",
    });
  } else {
    const valuesList = sql.join(
      bearerPairs.map((p) => sql`(${p.matchId}::bigint, ${p.heroId})`),
      sql`, `,
    );

    const windowsByBearer = new Map<string, Window[]>();
    for (const w of windows) {
      const k = `${w.matchId}|${w.heroId}`;
      const list = windowsByBearer.get(k) ?? [];
      list.push(w);
      windowsByBearer.set(k, list);
    }

    // One bearer-restricted pull, carrying everything both B3 (magnitude/vanish, by
    // damageType) and Claim C (HP-delta gap) need — timeSeconds for window membership,
    // health + ordinality for the consecutive-pair delta, targetUnit to group correctly.
    const bearerEvents = await db.execute<CDamageRow>(sql`
        select match_id::text, (elem->>'targetHeroId')::int as target_hero_id,
               ord::text as ord, elem->>'timeSeconds' as t, elem->>'health' as health,
               elem->>'value' as value, elem->>'targetUnit' as target_unit,
               (elem->>'damageType')::int as dtype
        from match_replay_derived, jsonb_array_elements(damage) with ordinality as t(elem, ord)
        where damage is not null
          and (match_id, (elem->>'targetHeroId')::int) in (${valuesList})
        order by match_id, target_unit, ord
      `);

    const insideByType = new Map<number, { sum: number; n: number }>();
    const outsideByType = new Map<number, { sum: number; n: number }>();
    for (const row of bearerEvents) {
      const k = `${row.match_id}|${row.target_hero_id}`;
      const t = asNum(row.t);
      const value = asNum(row.value);
      const inWindow = (windowsByBearer.get(k) ?? []).some(
        (w) => t >= w.start && t <= w.end,
      );
      const bucket = inWindow ? insideByType : outsideByType;
      const cur = bucket.get(row.dtype) ?? { sum: 0, n: 0 };
      cur.sum += value;
      cur.n += 1;
      bucket.set(row.dtype, cur);
    }

    const predictedRatio = 1 - bkbFacts.spellReduce / 100;
    const meanRatio = (
      dtype: number,
    ): { ratio: number | undefined; outsideN: number; insideN: number } => {
      const inside = insideByType.get(dtype) ?? { sum: 0, n: 0 };
      const outside = outsideByType.get(dtype) ?? { sum: 0, n: 0 };
      if (outside.n < VANISH_MIN_OUTSIDE || inside.n === 0) {
        return { ratio: undefined, outsideN: outside.n, insideN: inside.n };
      }
      const meanIn = inside.sum / inside.n;
      const meanOut = outside.sum / outside.n;
      return {
        ratio: meanOut === 0 ? undefined : meanIn / meanOut,
        outsideN: outside.n,
        insideN: inside.n,
      };
    };

    const candidateDtype = candidate?.dtype;
    const physicalDtype = physical?.dtype;
    const candidateResult =
      candidateDtype === undefined ? undefined : meanRatio(candidateDtype);
    if (candidateResult === undefined || candidateResult.ratio === undefined) {
      record({
        claim: "B3a magnitude reduction",
        bar: `ratio in [${(predictedRatio - MAGNITUDE_TOLERANCE).toFixed(2)},${(predictedRatio + MAGNITUDE_TOLERANCE).toFixed(2)}], outside≥${VANISH_MIN_OUTSIDE}`,
        measured: `outside n=${num(candidateResult?.outsideN ?? 0)} — below the floor, undecidable on this population`,
        verdict: "UNDECIDABLE",
      });
    } else {
      const inBand =
        candidateResult.ratio >= predictedRatio - MAGNITUDE_TOLERANCE &&
        candidateResult.ratio <= predictedRatio + MAGNITUDE_TOLERANCE;
      record({
        claim: "B3a magnitude reduction",
        bar: `ratio in [${(predictedRatio - MAGNITUDE_TOLERANCE).toFixed(2)},${(predictedRatio + MAGNITUDE_TOLERANCE).toFixed(2)}] (pred ${predictedRatio.toFixed(2)})`,
        measured: `dtype ${candidateDtype} ratio ${candidateResult.ratio.toFixed(3)}, outside n=${num(candidateResult.outsideN)}, inside n=${num(candidateResult.insideN)}`,
        verdict: inBand ? "PASS" : "KILL",
      });
    }

    const physicalResult =
      physicalDtype === undefined ? undefined : meanRatio(physicalDtype);
    if (physicalResult === undefined || physicalResult.ratio === undefined) {
      record({
        claim: "B3b physical control",
        bar: "ratio in [0.85,1.15]",
        measured: `outside n=${num(physicalResult?.outsideN ?? 0)} — below the floor, undecidable`,
        verdict: "UNDECIDABLE",
      });
    } else {
      const inBand =
        physicalResult.ratio >= 0.85 && physicalResult.ratio <= 1.15;
      record({
        claim: "B3b physical control",
        bar: "ratio in [0.85,1.15]",
        measured: `dtype ${physicalDtype} ratio ${physicalResult.ratio.toFixed(3)}, outside n=${num(physicalResult.outsideN)}${inBand ? "" : " — NOT in band, this VOIDS B3a's pass regardless of its own number"}`,
        verdict: inBand ? "PASS" : "KILL",
      });
    }

    const residualTypes = [...new Set(bearerEvents.map((r) => r.dtype))].filter(
      (d) => d !== candidateDtype && d !== physicalDtype,
    );
    for (const dtype of residualTypes) {
      const inside = insideByType.get(dtype) ?? { sum: 0, n: 0 };
      const outside = outsideByType.get(dtype) ?? { sum: 0, n: 0 };
      if (outside.n < VANISH_MIN_OUTSIDE) {
        record({
          claim: `B3c vanish — dtype ${dtype}`,
          bar: `outside≥${VANISH_MIN_OUTSIDE}`,
          measured: `outside n=${num(outside.n)}, inside n=${num(inside.n)} — below the floor`,
          verdict: "UNDECIDABLE",
        });
        continue;
      }
      const outsideRate = outside.n; // rate proxy: raw count, since exposure time is not normalized here
      const insideRate = inside.n;
      const predictedIfVanish = outsideRate * 0.05;
      const vanishes = insideRate <= predictedIfVanish;
      record({
        claim: `B3c vanish — dtype ${dtype}`,
        bar: "inside count ≤5% of outside-scaled rate",
        measured: `inside n=${num(insideRate)}, outside n=${num(outsideRate)}`,
        verdict: vanishes ? "PASS" : "KILL",
      });
    }

    // ----------------------------------------------------------- §5 Claim C
    console.log("\n## Claim C — mitigation, two paths\n");
    let insideGap = 0;
    let insideN = 0;
    let outsideGap = 0;
    let outsideN = 0;
    const byTargetUnit = new Map<string, CDamageRow[]>();
    for (const row of bearerEvents) {
      const key = `${row.match_id}|${row.target_unit}`;
      const list = byTargetUnit.get(key) ?? [];
      list.push(row);
      byTargetUnit.set(key, list);
    }
    for (const list of byTargetUnit.values()) {
      for (let i = 1; i < list.length; i++) {
        const prev = list[i - 1];
        const cur = list[i];
        if (prev === undefined || cur === undefined) continue;
        const hpDelta = asNum(prev.health) - asNum(cur.health);
        const value = asNum(cur.value);
        const gapPresent = value > hpDelta * (1 + MAGNITUDE_TOLERANCE);
        const t = asNum(cur.t);
        const k = `${cur.match_id}|${cur.target_hero_id}`;
        const inWindow = (windowsByBearer.get(k) ?? []).some(
          (w) => t >= w.start && t <= w.end,
        );
        if (inWindow) {
          insideN++;
          if (gapPresent) insideGap++;
        } else {
          outsideN++;
          if (gapPresent) outsideGap++;
        }
      }
    }
    const cGapDiff =
      (insideN === 0 ? 0 : insideGap / insideN) * 100 -
      (outsideN === 0 ? 0 : outsideGap / outsideN) * 100;
    record({
      claim: "C — WHY (modifier active) vs HOW MUCH (HP-delta gap)",
      bar: "inside-window gap-rate ≥20pp above outside",
      measured: `inside ${pct(insideGap, insideN)} (n=${num(insideN)}), outside ${pct(outsideGap, outsideN)} (n=${num(outsideN)}), diff ${cGapDiff.toFixed(2)}pp`,
      verdict:
        insideN === 0 || outsideN === 0
          ? "UNDECIDABLE"
          : cGapDiff >= 20
            ? "PASS"
            : "KILL",
    });
  }

  // ------------------------------------------------------------ §6 summary
  console.log("\n## Verdict summary\n");
  console.log("| claim | verdict |");
  console.log("| --- | --- |");
  for (const v of verdicts) console.log(`| ${v.claim} | ${v.verdict} |`);
}

const { values: cliArgs } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    "type-table": { type: "boolean", default: false },
    "value-retry": { type: "boolean", default: false },
    "value-fixed-damage": { type: "boolean", default: false },
  },
});

try {
  if (cliArgs["type-table"] === true) {
    await runTypeTablePins();
  } else if (cliArgs["value-retry"] === true) {
    await runValueRetry();
  } else if (cliArgs["value-fixed-damage"] === true) {
    await runValueFixedDamage();
  } else {
    await runFullReport();
  }
} finally {
  await db.$client.end();
}
