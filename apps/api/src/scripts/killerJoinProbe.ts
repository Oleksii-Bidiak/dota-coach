import { heroName, type Match } from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import {
  readDerivedHeroDeaths,
  readDerivedOwnedUnits,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:killer-join` — can the combat log's unit name be joined to the
 * entity CLASS, and is the join trustworthy? **0 vendor calls.**
 *
 * The defect it is aimed at (SPEC-0041, first re-parse):
 * `npc_dota_witch_doctor_death_ward` lands in `other` although it is plainly a
 * summon. The cause is structural — a killer's owner comes from
 * `attributeOwned`, which resolves a unit through Valve's `last_hits` counter,
 * and a death ward never last-hits anything, so it is absent from that map and
 * falls past the `owner != 0` arm.
 *
 * **This probe is a gate, not preparation.** The fix it is measuring may not
 * pass, and a run that says so has done its job. Three things decide it:
 *
 *  1. **The control**, which is the important half. The same join is run on
 *     deaths ALREADY classified `summon`, where Valve's counter has already
 *     named an owner. Two sources that never spoke to each other: agreement is
 *     evidence, disagreement is a defect with a name. It is the shape §F used
 *     on the npcId decode and `probe:attribution` on ownership (99.269%).
 *  2. **Exact tail equality against substring containment**, counted
 *     separately. Containment reaches further and lies more often; which one
 *     ships is a measurement, not a preference — so both are computed here and
 *     only the winner is written into `packages/core`.
 *  3. **Ambiguity**, which must end in silence rather than a pick. Rubick
 *     stealing Death Ward puts one class under two owners inside one match, and
 *     the rule that governs the creep stream already answers that case: exactly
 *     one survivor or nothing (`attributeOwned`).
 *
 * The tail helpers are deliberately LOCAL to this file. The probe exists to
 * choose between two candidate rules; importing the rule it is meant to judge
 * would make the measurement circular.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

/** Bare letters and digits — the same reduction `normalizeUnitName` applies in
 * the parser and `probe:attribution` applies at this end. */
const normalize = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Valve's combat-log key with its namespace removed:
 * `npc_dota_witch_doctor_death_ward` → `witchdoctordeathward`. */
const unitTail = (logName: string): string =>
  normalize(logName.replace(/^npc_dota_/, ""));

/** A Source 2 entity class with its namespace removed:
 * `CDOTA_BaseNPC_Witch_Doctor_Death_Ward` → `witchdoctordeathward`. */
const classTail = (className: string): string =>
  normalize(className.replace(/^CDOTA_(BaseNPC_|Unit_)?/, ""));

/** Radiant is 2 and Dire is 3 on the wire — the same ids `attacker_team`
 * carries, and the reason `neutralTeam` can be 4 without ambiguity. */
const teamOf = (match: Match): Map<number, number> =>
  new Map(match.players.map((p) => [p.heroId, p.isRadiant ? 2 : 3]));

interface Candidate {
  ownerHeroId: number;
  class: string;
}

/** Owners whose unit class shares a tail with this killer's log name, among
 * heroes on the killer's own team. Both rules, so they can be compared. */
function candidatesFor(
  killerUnit: string,
  killerTeam: number,
  owned: readonly { class: string; ownerHeroId: number }[],
  teams: Map<number, number>,
  rule: "exact" | "contains",
): Candidate[] {
  const tail = unitTail(killerUnit);
  if (tail === "") return [];
  const byOwner = new Map<number, Candidate>();
  for (const unit of owned) {
    if (teams.get(unit.ownerHeroId) !== killerTeam) continue;
    const other = classTail(unit.class);
    if (other === "") continue;
    const hit =
      rule === "exact"
        ? other === tail
        : other.includes(tail) || tail.includes(other);
    if (!hit) continue;
    // Keyed by OWNER, not by class: one hero owning the same summon under two
    // classes is one candidate, while two heroes are the ambiguity that must
    // end in silence.
    if (!byOwner.has(unit.ownerHeroId)) {
      byOwner.set(unit.ownerHeroId, {
        ownerHeroId: unit.ownerHeroId,
        class: unit.class,
      });
    }
  }
  return [...byOwner.values()].sort((a, b) => a.ownerHeroId - b.ownerHeroId);
}

interface OtherName {
  deaths: number;
  matchIds: Set<number>;
  exactResolved: number;
  exactAmbiguous: number;
  containsResolved: number;
  containsAmbiguous: number;
  /** What that match DID offer, so a miss is diagnosable rather than a zero. */
  sampleClasses: string[];
  sampleMatchId: number;
}

const db = createDb(env.DATABASE_URL);

try {
  const rows = await db
    .select({
      matchId: matchReplayDerived.matchId,
      derived: derivedPayload(),
      matchRaw: matches.raw,
    })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId));

  let rowsWithDeaths = 0;
  let rowsWithCensus = 0;
  let totalDeaths = 0;
  const byKind = new Map<string, number>();
  const otherNames = new Map<string, OtherName>();

  // The control: deaths the counter already resolved.
  let controlDeaths = 0;
  let controlExactAgree = 0;
  let controlExactDisagree = 0;
  let controlExactSilent = 0;
  let controlContainsAgree = 0;
  let controlContainsDisagree = 0;
  let controlContainsSilent = 0;
  const controlDisagreements = new Map<string, number>();

  for (const row of rows) {
    const matchId = Number(row.matchId);
    let match: Match;
    let heroDeaths;
    let owned;
    try {
      match = mapStratzMatch(row.matchRaw);
      heroDeaths = readDerivedHeroDeaths(row.derived, matchId);
      owned = readDerivedOwnedUnits(row.derived, matchId);
    } catch {
      continue;
    }
    if (heroDeaths === undefined) continue;
    rowsWithDeaths += 1;
    if (owned !== undefined) rowsWithCensus += 1;
    const census = owned ?? [];
    const teams = teamOf(match);

    for (const death of heroDeaths) {
      totalDeaths += 1;
      byKind.set(death.killerKind, (byKind.get(death.killerKind) ?? 0) + 1);

      if (death.killerKind === "other") {
        const seen = otherNames.get(death.killerUnit) ?? {
          deaths: 0,
          matchIds: new Set<number>(),
          exactResolved: 0,
          exactAmbiguous: 0,
          containsResolved: 0,
          containsAmbiguous: 0,
          sampleClasses: census.map((u) => u.class),
          sampleMatchId: matchId,
        };
        seen.deaths += 1;
        seen.matchIds.add(matchId);
        const exact = candidatesFor(
          death.killerUnit,
          death.killerTeam,
          census,
          teams,
          "exact",
        );
        const loose = candidatesFor(
          death.killerUnit,
          death.killerTeam,
          census,
          teams,
          "contains",
        );
        if (exact.length === 1) seen.exactResolved += 1;
        else if (exact.length > 1) seen.exactAmbiguous += 1;
        if (loose.length === 1) seen.containsResolved += 1;
        else if (loose.length > 1) seen.containsAmbiguous += 1;
        otherNames.set(death.killerUnit, seen);
        continue;
      }

      if (
        death.killerKind !== "summon" ||
        death.killerHeroId === undefined ||
        death.killerHeroId === 0
      ) {
        continue;
      }
      controlDeaths += 1;
      const exact = candidatesFor(
        death.killerUnit,
        death.killerTeam,
        census,
        teams,
        "exact",
      );
      const onlyExact = exact.length === 1 ? exact[0] : undefined;
      if (onlyExact === undefined) controlExactSilent += 1;
      else if (onlyExact.ownerHeroId === death.killerHeroId)
        controlExactAgree += 1;
      else {
        controlExactDisagree += 1;
        const key =
          `${death.killerUnit} — counter says ${heroName(death.killerHeroId)}, ` +
          `class join says ${heroName(onlyExact.ownerHeroId)} (${onlyExact.class})`;
        controlDisagreements.set(key, (controlDisagreements.get(key) ?? 0) + 1);
      }
      const loose = candidatesFor(
        death.killerUnit,
        death.killerTeam,
        census,
        teams,
        "contains",
      );
      const onlyLoose = loose.length === 1 ? loose[0] : undefined;
      if (onlyLoose === undefined) controlContainsSilent += 1;
      else if (onlyLoose.ownerHeroId === death.killerHeroId)
        controlContainsAgree += 1;
      else controlContainsDisagree += 1;
    }
  }

  const pct = (part: number, whole: number): string =>
    `${((100 * part) / Math.max(whole, 1)).toFixed(1)}%`;

  console.log("# Can a killer's log name be joined to an entity class?\n");
  console.log(
    `${rows.length} parsed rows, **${rowsWithDeaths}** carrying a hero-death ` +
      `stream and **${rowsWithCensus}** carrying the owned-unit census. ` +
      `${totalDeaths} hero deaths. 0 vendor calls.\n`,
  );

  console.log("## The whole `other` bucket\n");
  console.log(
    "| killer kind | deaths |\n| --- | ---: |\n" +
      [...byKind]
        .sort((a, b) => b[1] - a[1])
        .map(([kind, count]) => `| ${kind} | ${count} |`)
        .join("\n") +
      "\n",
  );

  if (otherNames.size === 0) {
    console.log("No `other` deaths in the corpus.\n");
  } else {
    console.log(
      "| unit | deaths | matches | exact→1 | exact→many | contains→1 | contains→many |",
    );
    console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
    for (const [name, seen] of [...otherNames].sort(
      (a, b) => b[1].deaths - a[1].deaths,
    )) {
      console.log(
        `| \`${name}\` | ${seen.deaths} | ${seen.matchIds.size} | ` +
          `${seen.exactResolved} | ${seen.exactAmbiguous} | ` +
          `${seen.containsResolved} | ${seen.containsAmbiguous} |`,
      );
    }
    console.log(
      "\n**A miss is diagnosable, not a zero** — what the census of one of " +
        "its matches actually offered:\n",
    );
    for (const [name, seen] of [...otherNames].sort(
      (a, b) => b[1].deaths - a[1].deaths,
    )) {
      if (seen.exactResolved > 0) continue;
      console.log(
        `- \`${name}\` (tail \`${unitTail(name)}\`), match ` +
          `${seen.sampleMatchId}: ` +
          (seen.sampleClasses.length === 0
            ? "the census is EMPTY"
            : seen.sampleClasses.map((c) => `\`${classTail(c)}\``).join(", ")),
      );
    }
    console.log("");
  }

  console.log("## The control — the join against Valve's own counter\n");
  console.log(
    `${controlDeaths} deaths are already \`summon\` with an owner the ` +
      `last-hit counter resolved. Running the class join on those asks whether ` +
      `two sources that never speak agree.\n`,
  );
  console.log("| rule | agree | disagree | join silent |");
  console.log("| --- | ---: | ---: | ---: |");
  const judged = (a: number, d: number): string =>
    `${a + d === 0 ? "—" : pct(a, a + d)}`;
  console.log(
    `| exact tail | ${controlExactAgree} (${judged(controlExactAgree, controlExactDisagree)}) | ` +
      `${controlExactDisagree} | ${controlExactSilent} |`,
  );
  console.log(
    `| contains | ${controlContainsAgree} (${judged(controlContainsAgree, controlContainsDisagree)}) | ` +
      `${controlContainsDisagree} | ${controlContainsSilent} |\n`,
  );
  console.log(
    "**`join silent` is not a failure**: the counter resolved those and the " +
      "class join has nothing to add. Only `disagree` is a defect — it is the " +
      "class join naming a different hero than Valve's own counter, on a death " +
      "where the counter is the audited answer.\n",
  );
  if (controlDisagreements.size > 0) {
    console.log("| disagreement | events |\n| --- | ---: |");
    for (const [key, count] of [...controlDisagreements].sort(
      (a, b) => b[1] - a[1],
    )) {
      console.log(`| ${key} | ${count} |`);
    }
    console.log("");
  }
} finally {
  await db.$client.end();
}
