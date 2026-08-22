import { parseArgs } from "node:util";

import { sql } from "drizzle-orm";

import {
  conditionsEvaluable,
  conditionsHold,
  EPISODE_RULES,
  HERO_NAMES,
  type EpisodeFacts,
  type EpisodeRule,
  type EpisodeRuleConditions,
  type MatchEpisodes,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:episode-rules -- --list        # every rule: status, scope, validation numbers
 * pnpm probe:episode-rules -- --validate    # the etalon comparison, per rule (SPEC-0069)
 * ```
 *
 * The knowledge base's verification protocol, executable. 0 vendor calls:
 * reads `match_episode_facts`, `matches` and `corpus_labels` only, one match
 * at a time (the `probe:attribution` OOM lesson).
 *
 * **Bars pre-registered here, before any validation number existed
 * (2026-08-15):**
 * - a rule's condemned behavior must be RARER in the etalon (Immortal
 *   ladder corpus) than in the target population, with a relative reduction
 *   of at least `1 − RELATIVE_REDUCTION_BAR`;
 * - each side needs `MIN_SCOPE_EPISODES` in-scope episodes, or the rule
 *   STAYS DRAFT with «cells too thin» — absence, never a zero-backed pass;
 * - **the scrambled control**: the same conditions over every OTHER hero
 *   (the scope's complement) must NOT separate etalon from target at the
 *   same bar. If the complement separates too, the rule measures the game,
 *   not the hero — the SPEC-0055 shuffle lesson — and the rule FAILS its
 *   control regardless of its own numbers.
 *
 * Validation numbers land ON the rule in
 * `packages/core/src/analysis/lessons/episode-rules/index.ts` — this probe
 * prints the exact block to carry over, so the transcription is a diff a
 * review can read, and `rules.test.ts` pins that a status above draft
 * carries numbers that back it.
 */

/**
 * The reference population for positional rules. **NOT the Immortal etalon,
 * and the reason is a measured fact (2026-08-15):** the high-mmr cohort is a
 * 2024-09…2025-02 leaderboard sample whose playback window expired years
 * before capture existed — it has ZERO positional episodes and can never
 * gain any. public:DIVINE is the highest bracket the parser waves covered
 * with episodes (247 matches), and the ladder's requirement is «a
 * higher-bracket comparison», which Divine satisfies against the target
 * bands. A FRESH high-mmr acquisition (ingest → capture → acquire, within
 * the vendor windows) upgrades the reference to Immortal — until then this
 * constant states what the comparison actually is.
 */
const DEFAULT_REFERENCE_COHORT = "public:DIVINE";

const MIN_SCOPE_EPISODES = 30;
/** etalonShare must be ≤ this × targetShare. */
const RELATIVE_REDUCTION_BAR = 0.8;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    list: { type: "boolean" },
    validate: { type: "boolean" },
    reference: { type: "string" },
    "avail-coverage": { type: "boolean" },
    "avail-fire": { type: "boolean" },
    "avail-postmortem": { type: "boolean" },
  },
});

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

const pctOf = (share: number): string => `${(100 * share).toFixed(1)}%`;

function printList(): void {
  console.log(`${EPISODE_RULES.length} rules in the knowledge base\n`);
  for (const rule of EPISODE_RULES) {
    const heroes = rule.heroIds
      .map((id) => HERO_NAMES[id] ?? `hero ${id}`)
      .join(", ");
    console.log(`${rule.id} [${rule.status}]`);
    console.log(
      `  heroes: ${heroes} · roles: ${rule.positionScope?.join(",") ?? "any"} · phase: ${rule.phaseScope ?? "any"} · verified by: ${rule.verifiedBy}`,
    );
    console.log(`  conditions: ${JSON.stringify(rule.conditions)}`);
    if (rule.validation === undefined) {
      // The two paths up the ladder print differently (review finding,
      // 2026-08-15): a mechanics-basis rule never gets a validation block —
      // printing «draft» beside [shipped] would contradict the tool's own
      // purpose.
      if (rule.verifiedBy !== "etalon-corpus") {
        console.log(
          `  basis: mechanics (${rule.verifiedBy}) — etalon comparison is a diagnostic in sourceNote` +
            (rule.founderReviewed === undefined
              ? ""
              : ` · founder-reviewed ${rule.founderReviewed}`),
        );
      } else {
        console.log("  validation: — (draft until the probe writes numbers)");
      }
    } else {
      const v = rule.validation;
      console.log(
        `  validation ${v.date}: etalon ${pctOf(v.etalonShare)} (${v.etalonEpisodes}) vs target ${pctOf(v.targetShare)} (${v.targetEpisodes}) · scrambled separates: ${v.scrambledSeparates}`,
      );
    }
    console.log("");
  }
}

interface Tally {
  scoped: number;
  matched: number;
  complementScoped: number;
  complementMatched: number;
}

const emptyTally = (): Tally => ({
  scoped: 0,
  matched: 0,
  complementScoped: 0,
  complementMatched: 0,
});

function inPhaseScope(rule: EpisodeRule, episode: EpisodeFacts): boolean {
  if (rule.phaseScope === undefined) return true;
  return episode.phase !== undefined && episode.phase.label === rule.phaseScope;
}

async function runValidate(reference: string): Promise<void> {
  const idRows = await db.execute<{ id: string }>(
    sql`select match_id::text as id from match_episode_facts order by id`,
  );
  console.log(
    `${idRows.length} banked episode rows · reference = cohort '${reference}' · ` +
      `bars: min ${MIN_SCOPE_EPISODES}/side, etalon ≤ ${RELATIVE_REDUCTION_BAR}×target, complement must not separate\n` +
      `NOTE: positionScope is NOT applied at validation (roles unresolved corpus-wide) — ` +
      `hero scope carries it; stated rather than hidden.\n`,
  );

  // rule id → population → tally
  const tallies = new Map<string, { etalon: Tally; target: Tally }>();
  for (const rule of EPISODE_RULES) {
    tallies.set(rule.id, { etalon: emptyTally(), target: emptyTally() });
  }

  let skippedNoMatch = 0;
  for (const row of idRows) {
    const matchId = Number(row.id);
    const bank = await db.execute<{ raw: unknown }>(
      sql`select raw from match_episode_facts where match_id = ${matchId} limit 1`,
    );
    const episodes = bank[0]?.raw as MatchEpisodes | undefined;
    if (episodes === undefined) continue;

    const cached = await db.execute<{ raw: unknown }>(
      sql`select raw from matches where match_id = ${matchId} limit 1`,
    );
    if (cached[0]?.raw === undefined) {
      skippedNoMatch += 1;
      continue;
    }
    const match = mapStratzMatch(cached[0].raw);

    const labels = await db.execute<{ cohort: string }>(
      sql`select cohort from corpus_labels where match_id = ${matchId}`,
    );
    const isEtalon = labels.some((label) => label.cohort.startsWith(reference));

    for (const episode of episodes.episodes) {
      const player = match.players[episode.slot];
      if (player === undefined || player.heroId !== episode.victimHeroId) {
        // A slot/hero mismatch means the roster order this bank assumed does
        // not hold — count nothing rather than mis-side a mapHalf condition.
        continue;
      }
      const ctx = { isRadiant: player.isRadiant };
      for (const rule of EPISODE_RULES) {
        const tally = tallies.get(rule.id);
        if (tally === undefined) continue;
        const side = isEtalon ? tally.etalon : tally.target;
        const inScope =
          rule.heroIds.includes(episode.victimHeroId) &&
          inPhaseScope(rule, episode);
        const complementScope =
          !rule.heroIds.includes(episode.victimHeroId) &&
          inPhaseScope(rule, episode);
        // The denominator is EVALUABLE episodes only: an absent factor is a
        // coverage fact, and counting it as «behavior absent» would let the
        // thinner-covered population look better-behaved for free.
        if (!conditionsEvaluable(rule.conditions, episode)) continue;
        if (inScope) {
          side.scoped += 1;
          if (conditionsHold(rule.conditions, episode, ctx)) side.matched += 1;
        } else if (complementScope) {
          side.complementScoped += 1;
          if (conditionsHold(rule.conditions, episode, ctx)) {
            side.complementMatched += 1;
          }
        }
      }
    }
  }
  if (skippedNoMatch > 0) {
    console.log(`skipped (no cached match): ${skippedNoMatch}\n`);
  }

  const today = new Date().toISOString().slice(0, 10);
  for (const rule of EPISODE_RULES) {
    const tally = tallies.get(rule.id);
    if (tally === undefined) continue;
    const { etalon, target } = tally;
    const etalonShare =
      etalon.scoped === 0 ? 0 : etalon.matched / etalon.scoped;
    const targetShare =
      target.scoped === 0 ? 0 : target.matched / target.scoped;
    const complementEtalonShare =
      etalon.complementScoped === 0
        ? 0
        : etalon.complementMatched / etalon.complementScoped;
    const complementTargetShare =
      target.complementScoped === 0
        ? 0
        : target.complementMatched / target.complementScoped;

    const cellsOk =
      etalon.scoped >= MIN_SCOPE_EPISODES &&
      target.scoped >= MIN_SCOPE_EPISODES;
    const barMet =
      cellsOk && etalonShare <= RELATIVE_REDUCTION_BAR * targetShare;
    // A thin complement is INCONCLUSIVE, never «control passed» (review
    // finding, 2026-08-15): a phase-scoped rule whose spike table covers one
    // hero has an EMPTY complement by construction, and reading that silence
    // as a passed control would print BAR MET with the control never run.
    const complementCellsOk =
      target.complementScoped >= MIN_SCOPE_EPISODES &&
      etalon.complementScoped >= MIN_SCOPE_EPISODES;
    const scrambledSeparates =
      complementCellsOk &&
      complementEtalonShare <= RELATIVE_REDUCTION_BAR * complementTargetShare;

    console.log(`${rule.id} [${rule.status}]`);
    console.log(
      `  scope:      etalon ${etalon.matched}/${etalon.scoped} (${pctOf(etalonShare)}) · target ${target.matched}/${target.scoped} (${pctOf(targetShare)})`,
    );
    console.log(
      `  complement: etalon ${etalon.complementMatched}/${etalon.complementScoped} (${pctOf(complementEtalonShare)}) · target ${target.complementMatched}/${target.complementScoped} (${pctOf(complementTargetShare)})`,
    );
    if (!cellsOk) {
      console.log(
        `  verdict: CELLS TOO THIN (min ${MIN_SCOPE_EPISODES}/side) — the rule stays draft; the blocker is coverage, not the idea`,
      );
    } else if (scrambledSeparates) {
      console.log(
        `  verdict: CONTROL FAILED — the complement separates the same way, so this measures the game, not the hero`,
      );
    } else if (!complementCellsOk) {
      console.log(
        `  verdict: CONTROL INCONCLUSIVE (complement cells under ${MIN_SCOPE_EPISODES}/side) — the rule stays draft: a bar without its control is not a validation`,
      );
    } else if (barMet) {
      console.log(
        `  verdict: BAR MET — carry this block onto the rule and flip status to validated:`,
      );
      console.log(
        `  validation: { date: "${today}", etalonShare: ${etalonShare.toFixed(4)}, targetShare: ${targetShare.toFixed(4)}, etalonEpisodes: ${etalon.scoped}, targetEpisodes: ${target.scoped}, scrambledSeparates: false }`,
      );
    } else {
      console.log(
        `  verdict: BAR NOT MET (needs etalon ≤ ${RELATIVE_REDUCTION_BAR}×target) — the rule stays draft; no threshold rescue (kill rule)`,
      );
    }
    console.log("");
  }
}

/**
 * SPEC-0080 §C, stage 1 — COVERAGE, and nothing else.
 *
 * Run BEFORE a candidate condition set exists, deliberately. §C's C2 carries
 * two clauses and one of them — `|E| ≥ 5,000` — is computable from the
 * denominator alone, with no fire count and no threshold anywhere near it;
 * §D's D0 says the same thing in its own words («computed FIRST, because it
 * needs no signal number»). Printing the availability population's SIZE and
 * its hero distribution therefore commits nobody to anything: it reports which
 * heroes the vocabulary can speak about at all, which is what makes a
 * candidate choice a scoping decision rather than a fishing expedition.
 *
 * It reads no condition, evaluates no rule and computes no share. One match at
 * a time (the `probe:attribution` OOM lesson).
 */
async function runAvailabilityCoverage(): Promise<void> {
  const idRows = await db.execute<{ id: string }>(
    sql`select match_id::text as id from match_episode_facts order by id`,
  );

  let episodes = 0;
  let withAvailability = 0;
  let withResources = 0;
  let withBoth = 0;
  const byHero = new Map<number, { total: number; avail: number }>();

  for (const row of idRows) {
    const matchId = Number(row.id);
    const bank = await db.execute<{ raw: unknown }>(
      sql`select raw from match_episode_facts where match_id = ${matchId} limit 1`,
    );
    const banked = bank[0]?.raw as MatchEpisodes | undefined;
    if (banked === undefined) continue;
    for (const episode of banked.episodes) {
      episodes += 1;
      const hasAvail = episode.availability !== undefined;
      const hasRes = episode.resources !== undefined;
      if (hasAvail) withAvailability += 1;
      if (hasRes) withResources += 1;
      if (hasAvail && hasRes) withBoth += 1;
      const cell = byHero.get(episode.victimHeroId) ?? { total: 0, avail: 0 };
      cell.total += 1;
      if (hasAvail) cell.avail += 1;
      byHero.set(episode.victimHeroId, cell);
    }
  }

  const rate = (n: number, d: number): string =>
    `${n}/${d} (${d === 0 ? "—" : pctOf(n / d)})`;

  console.log(
    `${idRows.length} banked match rows · ${episodes} episodes · COVERAGE ONLY (no condition, no fire count)\n`,
  );
  console.log(`resources present:    ${rate(withResources, episodes)}`);
  console.log(`availability present: ${rate(withAvailability, episodes)}`);
  console.log(`both present:         ${rate(withBoth, episodes)}`);
  console.log(
    `\nSPEC-0080 §C2 denominator floor: |E| >= 5000. ` +
      `An availability condition set makes \`conditionsEvaluable\` require ` +
      `\`availability\`, so |E| <= ${withAvailability} for ANY such set, before ` +
      `a single further scope narrows it.\n`,
  );

  const heroes = [...byHero.entries()]
    .filter(([, cell]) => cell.avail > 0)
    .sort((a, b) => b[1].avail - a[1].avail);
  console.log(
    `heroes carrying at least one availability-covered episode: ${heroes.length}`,
  );
  for (const [heroId, cell] of heroes) {
    console.log(
      `  ${HERO_NAMES[heroId] ?? `hero ${heroId}`} (${heroId}): ${rate(cell.avail, cell.total)}`,
    );
  }
}

/**
 * SPEC-0080 §C, stage 2 — THE CANDIDATE, written down before its fire count
 * exists.
 *
 * Declared in commit `6fbfd3f`'s successor and measured only in the commit
 * after that, so `git log --oneline -- apps/api/src/scripts/episodeRulesProbe.ts`
 * is the evidence that the condition set predates the number, the way §C's own
 * freeze hash is the evidence that the BAR predates it.
 *
 * **Ogre Magi (84), support, died under a quarter of his own health bar with at
 * least one carried item still running a cooldown.**
 *
 * Chosen on MECHANISM, not on a count. The datafeed says Ogre's kit holds no
 * mobility and no save — Fireblast is a single-target stun, Bloodlust an
 * ally-cast buff, Multicast a passive amplifier — which the knowledge base
 * already ships as `episode:ogre-magi:hp-is-not-an-escape`. A hero whose kit
 * contains no out has only ITEMS for outs, which is the one hero shape where
 * the possession ∧ readiness term the vocabulary actually carries
 * (`onCooldownCount`) is load-bearing rather than decorative. It also satisfies
 * the standing instruction in `docs/ANALYSIS-ROUTES.md`'s killed table — it
 * changes the POPULATION rather than re-asking «were you disabled» through a
 * new field.
 *
 * The health leg is a FRACTION, never an absolute: SPEC-0080 §B2 verified
 * `m_iHealth`/`m_iMaxHealth` at 88.0 pp of placebo separation, and
 * `.claude/rules/analysis-quality.md` § Relative beats absolute puts «died
 * under 400 HP» in the category that rots silently.
 */
const CANDIDATE = {
  heroIds: [84] as const,
  positionScope: ["pos4", "pos5"] as const,
  phaseScope: undefined,
  conditions: {
    maxHealthFraction: 0.25,
    minItemsOnCooldown: 1,
  } satisfies EpisodeRuleConditions,
};

/**
 * The pre-registered sweep. §C's C3 needs at least three swept values, each
 * with its own fire rate, so a condition that only works at one point is
 * visible as a threshold found by looking (the SPEC-0053 shape). Both legs are
 * swept, because a sweep of one leg with the other pinned would hide exactly
 * the coupling C3 exists to expose.
 */
const SWEEP: readonly { label: string; conditions: EpisodeRuleConditions }[] = [
  {
    label: "hp<=0.15 & onCd>=1",
    conditions: { maxHealthFraction: 0.15, minItemsOnCooldown: 1 },
  },
  {
    label: "hp<=0.25 & onCd>=1",
    conditions: { maxHealthFraction: 0.25, minItemsOnCooldown: 1 },
  },
  {
    label: "hp<=0.35 & onCd>=1",
    conditions: { maxHealthFraction: 0.35, minItemsOnCooldown: 1 },
  },
  {
    label: "hp<=0.50 & onCd>=1",
    conditions: { maxHealthFraction: 0.5, minItemsOnCooldown: 1 },
  },
  {
    label: "hp<=0.25 & onCd>=2",
    conditions: { maxHealthFraction: 0.25, minItemsOnCooldown: 2 },
  },
  {
    label: "hp<=0.25 & onCd>=3",
    conditions: { maxHealthFraction: 0.25, minItemsOnCooldown: 3 },
  },
];

/**
 * SPEC-0080 §C, stage 3 — the fire rate, read against a bar frozen at
 * `0c89253`.
 *
 * No `matches` join and no side resolution, unlike `runValidate`: the guard
 * there exists so a roster mismatch cannot mis-side a `mapHalf` condition, and
 * this candidate states no `mapHalf`. Not joining is therefore the honest
 * version rather than the cheap one — there is nothing for the join to protect.
 *
 * `positionScope` is NOT applied, exactly as `--validate` states for itself:
 * roles are unresolved corpus-wide, hero scope carries the narrowing, and the
 * consequence is that the printed denominator is WIDER than the shipped rule's
 * would be. Stated rather than hidden — and it can only help the candidate,
 * never hurt it, since a rule firing on two of Ogre's five possible positions
 * would have a smaller |E| still.
 */
async function runAvailabilityFire(): Promise<void> {
  const idRows = await db.execute<{ id: string }>(
    sql`select match_id::text as id from match_episode_facts order by id`,
  );

  let allEpisodes = 0;
  // The candidate's own cells.
  let scopedEvaluable = 0;
  let scopedFired = 0;
  // The complement — every OTHER hero, same conditions. This is what «the
  // condition describes the game rather than a decision» means concretely:
  // the disable-presence corpse was exactly a condition whose complement
  // looked the same as its scope.
  let complementEvaluable = 0;
  let complementFired = 0;
  const sweepCells = SWEEP.map(() => ({ evaluable: 0, fired: 0 }));

  for (const row of idRows) {
    const matchId = Number(row.id);
    const bank = await db.execute<{ raw: unknown }>(
      sql`select raw from match_episode_facts where match_id = ${matchId} limit 1`,
    );
    const banked = bank[0]?.raw as MatchEpisodes | undefined;
    if (banked === undefined) continue;
    for (const episode of banked.episodes) {
      allEpisodes += 1;
      const ctx = { isRadiant: true };
      const inScope = CANDIDATE.heroIds.includes(episode.victimHeroId as 84);
      if (conditionsEvaluable(CANDIDATE.conditions, episode)) {
        const holds = conditionsHold(CANDIDATE.conditions, episode, ctx);
        if (inScope) {
          scopedEvaluable += 1;
          if (holds) scopedFired += 1;
        } else {
          complementEvaluable += 1;
          if (holds) complementFired += 1;
        }
      }
      if (!inScope) continue;
      SWEEP.forEach((variant, index) => {
        if (!conditionsEvaluable(variant.conditions, episode)) return;
        const cell = sweepCells[index];
        if (cell === undefined) return;
        cell.evaluable += 1;
        if (conditionsHold(variant.conditions, episode, ctx)) cell.fired += 1;
      });
    }
  }

  const rate = (n: number, d: number): string =>
    `${n}/${d} (${d === 0 ? "—" : pctOf(n / d)})`;

  console.log(
    `${idRows.length} banked match rows · ${allEpisodes} episodes\n` +
      `candidate: hero ${CANDIDATE.heroIds.join(",")} (${HERO_NAMES[84] ?? "?"}) · ` +
      `roles ${CANDIDATE.positionScope.join(",")} (NOT applied — roles unresolved corpus-wide) · ` +
      `conditions ${JSON.stringify(CANDIDATE.conditions)}\n` +
      `bar frozen at 0c89253, before this probe existed\n`,
  );
  console.log(
    `|E| evaluable (scoped):   ${rate(scopedEvaluable, allEpisodes)} of all banked episodes`,
  );
  console.log(
    `|F| fired:                ${rate(scopedFired, scopedEvaluable)}  <- fireRate`,
  );
  console.log(
    `base rate (complement):   ${rate(complementFired, complementEvaluable)}`,
  );
  console.log("\nthreshold sweep (C3):");
  SWEEP.forEach((variant, index) => {
    const cell = sweepCells[index];
    if (cell === undefined) return;
    console.log(
      `  ${variant.label.padEnd(22)} ${rate(cell.fired, cell.evaluable)}`,
    );
  });

  const fireRate = scopedEvaluable === 0 ? 0 : scopedFired / scopedEvaluable;
  console.log(
    "\ngate, in §C's pre-registered order C1 -> C2 -> C3 -> C4 -> C5:",
  );
  const c1 = fireRate < 0.5;
  console.log(
    `  C1 base-rate ceiling (fireRate < 0.50): ${c1 ? "PASS" : "CLOSES HERE"} — ${pctOf(fireRate)}`,
  );
  if (!c1) {
    console.log("  nothing further is measured; no text is written.");
    return;
  }
  const c2rate = fireRate >= 0.005;
  const c2den = scopedEvaluable >= 5000;
  console.log(
    `  C2 usefulness floor (fireRate >= 0.005 over |E| >= 5000): ` +
      `rate ${c2rate ? "PASS" : "FAIL"} (${pctOf(fireRate)}), ` +
      `denominator ${c2den ? "PASS" : "FAIL"} (|E| = ${scopedEvaluable}) — ` +
      `${c2rate && c2den ? "PASS" : "CLOSES HERE"}`,
  );
  if (!(c2rate && c2den)) {
    console.log(
      "  the direction closes at C2; C3, C4 and C5 are not read, per the pre-registered order.",
    );
    console.log(
      "  the honest prior for scale: the BKB counterfactual's residue was 21 deaths — 1.4% of all deaths.",
    );
  }
}

/**
 * The POST-MORTEM, and it is not a gate reading.
 *
 * Run only after a gate has already closed the direction, and it can rescue
 * nothing by construction: it evaluates each leg of the closed candidate ALONE,
 * which is a strictly WEAKER condition than the conjunction that just failed
 * its ceiling. Its whole job is to say WHICH leg carried the base rate, because
 * `docs/ANALYSIS-ROUTES.md`'s killed table asks every row for the rule it
 * leaves behind, and «the conjunction was too common» leaves nothing behind
 * while «this specific leg is near-tautological at a death» leaves a rule the
 * next author can use.
 */
async function runFirePostMortem(): Promise<void> {
  const idRows = await db.execute<{ id: string }>(
    sql`select match_id::text as id from match_episode_facts order by id`,
  );
  const legs: readonly { label: string; conditions: EpisodeRuleConditions }[] =
    [
      { label: "hp<=0.25 alone", conditions: { maxHealthFraction: 0.25 } },
      { label: "hp<=0.50 alone", conditions: { maxHealthFraction: 0.5 } },
      { label: "onCd>=1 alone", conditions: { minItemsOnCooldown: 1 } },
      { label: "onCd>=2 alone", conditions: { minItemsOnCooldown: 2 } },
    ];
  const scoped = legs.map(() => ({ evaluable: 0, fired: 0 }));
  const corpus = legs.map(() => ({ evaluable: 0, fired: 0 }));

  for (const row of idRows) {
    const matchId = Number(row.id);
    const bank = await db.execute<{ raw: unknown }>(
      sql`select raw from match_episode_facts where match_id = ${matchId} limit 1`,
    );
    const banked = bank[0]?.raw as MatchEpisodes | undefined;
    if (banked === undefined) continue;
    for (const episode of banked.episodes) {
      const ctx = { isRadiant: true };
      const inScope = CANDIDATE.heroIds.includes(episode.victimHeroId as 84);
      legs.forEach((leg, index) => {
        if (!conditionsEvaluable(leg.conditions, episode)) return;
        const holds = conditionsHold(leg.conditions, episode, ctx);
        const wide = corpus[index];
        if (wide !== undefined) {
          wide.evaluable += 1;
          if (holds) wide.fired += 1;
        }
        if (!inScope) return;
        const cell = scoped[index];
        if (cell === undefined) return;
        cell.evaluable += 1;
        if (holds) cell.fired += 1;
      });
    }
  }

  const rate = (n: number, d: number): string =>
    `${n}/${d} (${d === 0 ? "—" : pctOf(n / d)})`;
  console.log(
    "post-mortem — each leg ALONE, after the gate closed. Weaker than the conjunction that failed; rescues nothing.\n",
  );
  legs.forEach((leg, index) => {
    const cell = scoped[index];
    const wide = corpus[index];
    if (cell === undefined || wide === undefined) return;
    console.log(
      `  ${leg.label.padEnd(16)} Ogre ${rate(cell.fired, cell.evaluable).padEnd(18)} corpus-wide ${rate(wide.fired, wide.evaluable)}`,
    );
  });
}

try {
  if (args.values.list === true) {
    printList();
  } else if (args.values.validate === true) {
    await runValidate(args.values.reference ?? DEFAULT_REFERENCE_COHORT);
  } else if (args.values["avail-coverage"] === true) {
    await runAvailabilityCoverage();
  } else if (args.values["avail-fire"] === true) {
    await runAvailabilityFire();
  } else if (args.values["avail-postmortem"] === true) {
    await runFirePostMortem();
  } else {
    console.log(
      "usage: pnpm probe:episode-rules -- --list | --validate | --avail-coverage | --avail-fire | --avail-postmortem",
    );
  }
} finally {
  await db.$client.end();
}
