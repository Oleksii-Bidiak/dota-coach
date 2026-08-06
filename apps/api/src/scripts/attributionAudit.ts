import { heroName, type Match } from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { readDerivedCreepDeaths } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:attribution` — does the owned-unit attribution agree with
 * Valve's own naming? **0 vendor calls.**
 *
 * SPEC-0037's rule assigns a summon's last hits to a hero by combining two
 * sources: the entity stream proposes owners, and Valve's `last_hits` counter
 * picks one. Neither is the unit's NAME — and many of Valve's unit keys carry
 * the owning hero inside them (`npc_dota_grimstroke_ink_creature`,
 * `npc_dota_lone_druid_bear1`, `npc_dota_wraith_king_skeleton_warrior`).
 *
 * That makes the name a THIRD source the rule never reads, which is exactly
 * the shape §F used to cross-check the npcId decode: two things that never
 * spoke to each other agreeing is evidence, and disagreeing is a defect worth
 * a name. The audit exists because the alternative is trusting a rule nobody
 * ever checked against anything outside itself.
 *
 * **A disagreement is not automatically a bug.** A stolen ability (Rubick)
 * genuinely produces another hero's unit under a new owner, and the run
 * reports enough to tell those apart from real misattributions rather than
 * collapsing both into an error count.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

/** Bare letters and digits, the same reduction the parser's `normalizeUnitName`
 * applies — so "Wraith King" and `npc_dota_wraith_king_skeleton_warrior` meet
 * as "wraithking" and "wraithkingskeletonwarrior". */
const normalize = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The hero this unit's NAME points at, among the ten who played.
 *
 * Undefined when no hero's name appears, or when more than one does — an
 * ambiguous name is not evidence, and forcing a pick would manufacture the
 * disagreements this audit exists to count.
 */
function heroNamedBy(unit: string, match: Match): number | undefined {
  const bare = normalize(unit);
  const hits = match.players
    .map((p) => p.heroId)
    .filter((heroId) => {
      const key = normalize(heroName(heroId));
      // Two letters is not a name; it is a substring accident waiting to
      // happen ("io" appears inside a dozen unit keys).
      return key.length >= 4 && bare.includes(key);
    });
  return hits.length === 1 ? hits[0] : undefined;
}

const db = createDb(env.DATABASE_URL);

try {
  const rows = await db
    .select({
      matchId: matchReplayDerived.matchId,
      derived: matchReplayDerived.raw,
      matchRaw: matches.raw,
    })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId));

  let unitEvents = 0;
  let named = 0;
  let agree = 0;
  const disagreements = new Map<
    string,
    { events: number; matches: Set<number>; sample: string }
  >();

  for (const row of rows) {
    let match: Match;
    let creeps;
    try {
      match = mapStratzMatch(row.matchRaw);
      creeps = readDerivedCreepDeaths(row.derived, Number(row.matchId));
    } catch {
      continue;
    }
    if (creeps === undefined) continue;

    for (const death of creeps) {
      if (death.attackerUnit === undefined) continue;
      unitEvents += 1;
      const namedHero = heroNamedBy(death.attackerUnit, match);
      if (namedHero === undefined) continue;
      named += 1;
      if (namedHero === death.attackerHeroId) {
        agree += 1;
        continue;
      }
      const key = `${death.attackerUnit} → ${heroName(death.attackerHeroId)}`;
      const seen = disagreements.get(key) ?? {
        events: 0,
        matches: new Set<number>(),
        sample: `${heroName(namedHero)} is the hero its NAME points at`,
      };
      seen.events += 1;
      seen.matches.add(Number(row.matchId));
      disagreements.set(key, seen);
    }
  }

  console.log("# Owned-unit attribution vs Valve's own naming\n");
  console.log(
    `${rows.length} parsed matches. **${unitEvents}** creep kills were made by ` +
      `a unit rather than a hero; **${named}** of those carry a hero's name ` +
      `inside the unit key, which is the only subset this audit can judge. ` +
      `0 vendor calls.\n`,
  );
  console.log(
    `**Agreement: ${agree}/${named}** ` +
      `(${((100 * agree) / Math.max(named, 1)).toFixed(3)}%) between the ` +
      `two-source rule and a third source it never reads.\n`,
  );

  if (disagreements.size === 0) {
    console.log("No disagreements.\n");
  } else {
    console.log(
      "| unit → attributed hero | events | matches | the name says |",
    );
    console.log("| --- | ---: | ---: | --- |");
    for (const [key, seen] of [...disagreements].sort(
      (a, b) => b[1].events - a[1].events,
    )) {
      console.log(
        `| ${key} | ${seen.events} | ${seen.matches.size} | ${seen.sample} |`,
      );
    }
    console.log(
      `\n**A disagreement is a QUESTION, not a verdict**, and the two that ` +
        `were chased to the bottom on 2026-08-06 both came back legitimate:\n` +
        `\n- **Rubick dominates this table by design** — a stolen ability ` +
        `genuinely puts another hero's unit under his control, so every ` +
        `\`… → Rubick\` row is the rule being right and the name being stale.\n` +
        `- **\`npc_dota_lone_druid_bear1 → Dark Seer\`** (8 events, match ` +
        `8916185118) looked like the worst possible defect, since the bear is ` +
        `the case SPEC-0037's whole rule was built for. It is not one: those ` +
        `events carry counters 293–302 and Dark Seer's own counter reaches ` +
        `360, while Rubick's tops out at 103 — Valve itself credits them to ` +
        `Dark Seer, and the rule agreed. Wall of Replica is the mechanic that ` +
        `fits, and the 13-second window they land in fits its duration.\n` +
        `\nSo the reading is: check the \`lastHits\` counter on the events ` +
        `before calling any row a bug. The counter is Valve's answer; the ` +
        `name is only a label.\n` +
        `\n**One known false positive in this audit's own method:** a neutral ` +
        `creep whose key contains a hero's name (\`npc_dota_neutral_dark_troll_warlord\` ` +
        `against Troll Warlord) is matched by the substring test and is not a ` +
        `summon at all. Counted, not hidden — the method is a heuristic and ` +
        `saying so is cheaper than pretending it is not.\n`,
    );
  }
} finally {
  await db.$client.end();
}
