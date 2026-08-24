import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  heroName,
  measureCreepStreamCoverage,
  type CreepStreamCoverage,
  type CsEvent,
  type DerivedCreepDeath,
} from "@dotacoach/core";
import { mapStratzPlayback } from "@dotacoach/dota-client";
import { eq, isNotNull } from "drizzle-orm";

import { alignByOrder } from "../corpus/creepAlignment";
import { readDerivedCreepDeaths } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchPlayback, matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * SPEC-0037 §F — the npcId decode table. **0 vendor calls**: every match with
 * both a banked `match_playback` row and our own parse.
 *
 *   pnpm replay:decode             # report
 *   pnpm replay:decode -- --sweep  # what each join setting costs
 *   pnpm replay:decode -- --write  # also regenerate the shipped table
 *
 * SPEC-0035 probed `npcId` and left the ban standing: the ints ARE cross-match
 * identities, but WHICH creep each one is was never established, because the
 * only decode source would be a community table the repo does not trust
 * unverified. A `.dem` is that source, and it is Valve's own — the combat log
 * names the unit that died (`npc_dota_creep_badguys_melee`) where STRATZ gives
 * an opaque int for the same event.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const write = process.argv.includes("--write");
const sweep = process.argv.includes("--sweep");

/**
 * §F's evidence bar, read the STRICT way: an id must appear at least this often
 * **inside a single match** before that match counts as evidence.
 *
 * The spec's sentence — "unanimous across every joined event in every match
 * where it appears ≥10 times" — admits a looser reading where 10 is a total
 * across the corpus. The strict reading admits fewer ids, so it is the one that
 * ships; the report prints what the looser one would add, and that difference
 * is the founder's to spend, not this tool's.
 */
const MIN_EVENTS_PER_MATCH = 10;

/**
 * The alignment's time ceiling, tightened from the module default of 5 s.
 *
 * MEASURED: on a clean single-match join every true pair lands within 1.07 s,
 * and the corpus maximum is 2.03 s. A ceiling of 5 s buys nothing except the
 * chance for a slipped pair to find a partner — which is precisely how one
 * stray event contradicts an id that 10,000 events agree on. See the sweep.
 */
const MAX_SHIFT_SECONDS = 2.5;

/**
 * Valve's own naming: a neutral's unit key starts with `npc_dota_neutral_`.
 * Used only as a COMPATIBILITY check against STRATZ's `isNeutral`, which
 * SPEC-0030 verified as consumable on every event — so a pair that disagrees
 * about it is not the same event, whatever the clock says.
 */
const looksNeutral = (unitName: string): boolean =>
  unitName.startsWith("npc_dota_neutral_");

interface IdEvidence {
  /** unit name -> how many joined events said so, across all matches. */
  names: Map<string, number>;
  /** Matches in which this id reached MIN_EVENTS_PER_MATCH. */
  qualifyingMatches: number;
  matches: Set<number>;
  total: number;
  /**
   * One verdict per QUALIFYING match: the name that match's events named most.
   * A per-match vote is not a corpus-wide percentage — inside one match an id
   * is one creep type, so a single slipped pair among 400 is noise with a known
   * cause, while a match that genuinely decoded the id differently is the
   * contradiction §F's rule is about. Kept alongside the per-event counts so
   * both readings can be reported instead of one being assumed.
   */
  matchVerdicts: Map<string, number>;
}

interface JoinSettings {
  maxShiftSeconds: number;
  /** Refuse pairs whose neutrality disagrees. */
  requireNeutralityMatch: boolean;
  /**
   * Skip heroes whose stream falls further than the residue behind Valve's own
   * last-hit counter — a summoner whose Serpent Wards or treants last-hit for
   * them without the log flagging a hero.
   *
   * Only ever true for the comparison line: the alignment matches by ORDER, so
   * such a hero aligns confidently and wrongly, and this is how much that costs
   * the table. Which of the two readings ships is the founder's to decide, so
   * both are printed and neither is applied quietly.
   */
  dropIncompleteHeroes: boolean;
}

/**
 * The completeness residue, taken from the corpus rather than picked: across
 * 1,259 hero-matches the misses pile up at 0 (555) and 1–8 (541) and thin out
 * sharply after (87 at 9–24), because kills our filters drop still advance
 * Valve's counter. Above it is a hero missing a whole SOURCE of last hits.
 */
const MAX_RESIDUE_LAST_HITS = 8;

interface BuildResult {
  evidence: Map<number, IdEvidence>;
  matchesUsed: number;
  withoutCreeps: number;
  /** Parses that looked and recorded why the stream is missing. */
  withheld: number;
  vendorEvents: number;
  alignedEvents: number;
  maxShift: number;
  clockDivergence: number;
  /** npcId -> what STRATZ's own events say `isNeutral` is, by majority. */
  vendorNeutralById: Map<number, boolean>;
  /**
   * Per hero per match, how far our stream falls short of Valve's own last-hit
   * counter. This is the alignment's blind spot made visible: §F matches events
   * by ORDER, so a hero missing a third of their last hits aligns confidently
   * and wrongly, and nothing in the table would say so.
   */
  coverage: (CreepStreamCoverage & { matchId: number })[];
}

interface SourceRow {
  matchId: number;
  derived: unknown;
  playback: unknown;
}

function build(rows: SourceRow[], settings: JoinSettings): BuildResult {
  const result: BuildResult = {
    evidence: new Map(),
    matchesUsed: 0,
    withoutCreeps: 0,
    withheld: 0,
    vendorEvents: 0,
    alignedEvents: 0,
    maxShift: 0,
    clockDivergence: 0,
    vendorNeutralById: new Map(),
    coverage: [],
  };
  const neutralVotes = new Map<number, { yes: number; no: number }>();

  for (const row of rows) {
    const creeps = readDerivedCreepDeaths(row.derived, row.matchId);
    if (creeps === undefined) {
      // Two different holes in the denominator, counted apart because the
      // operator's next move differs: a pre-§F row is fixed by re-acquiring,
      // while a withheld one will say the same thing every time until the
      // parser learns hero-owned units.
      if (
        typeof row.derived === "object" &&
        row.derived !== null &&
        "creepDeathsUnavailable" in row.derived
      ) {
        result.withheld += 1;
      } else {
        result.withoutCreeps += 1;
      }
      continue;
    }
    result.matchesUsed += 1;
    const missingByHero = new Map<number, number>();
    for (const hero of measureCreepStreamCoverage(creeps)) {
      result.coverage.push({ matchId: row.matchId, ...hero });
      missingByHero.set(hero.heroId, hero.missing);
    }
    for (const death of creeps) {
      result.clockDivergence = Math.max(
        result.clockDivergence,
        Math.abs(death.timeSeconds - death.clockSeconds),
      );
    }

    const playback = mapStratzPlayback(row.playback);
    // Per-match counts first: §F's bar is about one match, so an id that
    // appears twice in each of ten matches must not borrow their evidence.
    const perMatch = new Map<number, Map<string, number>>();

    for (const player of playback.players) {
      if (
        settings.dropIncompleteHeroes &&
        (missingByHero.get(player.heroId) ?? 0) > MAX_RESIDUE_LAST_HITS
      ) {
        continue;
      }
      const theirs = player.csEvents ?? [];
      // Denies excluded: measured, STRATZ does not carry them, and leaving
      // them in shifts every later event of that hero by one.
      const ours = creeps
        .filter(
          (death) => death.attackerHeroId === player.heroId && !death.isDeny,
        )
        .sort((a, b) => a.timeSeconds - b.timeSeconds);
      result.vendorEvents += theirs.length;
      if (theirs.length === 0 || ours.length === 0) continue;

      const pairs = alignByOrder<DerivedCreepDeath, CsEvent>(ours, theirs, {
        maxShiftSeconds: settings.maxShiftSeconds,
        compatible: settings.requireNeutralityMatch
          ? (mine, vendor) => looksNeutral(mine.target) === vendor.isNeutral
          : undefined,
      });

      for (const pair of pairs) {
        result.alignedEvents += 1;
        result.maxShift = Math.max(
          result.maxShift,
          Math.abs(pair.ours.timeSeconds - pair.theirs.timeSeconds),
        );
        const votes = neutralVotes.get(pair.theirs.npcId) ?? { yes: 0, no: 0 };
        if (pair.theirs.isNeutral || pair.theirs.isAncient) votes.yes += 1;
        else votes.no += 1;
        neutralVotes.set(pair.theirs.npcId, votes);
        const names =
          perMatch.get(pair.theirs.npcId) ?? new Map<string, number>();
        names.set(pair.ours.target, (names.get(pair.ours.target) ?? 0) + 1);
        perMatch.set(pair.theirs.npcId, names);
      }
    }

    for (const [npcId, names] of perMatch) {
      const seen = result.evidence.get(npcId) ?? {
        names: new Map<string, number>(),
        qualifyingMatches: 0,
        matches: new Set<number>(),
        total: 0,
        matchVerdicts: new Map<string, number>(),
      };
      let inThisMatch = 0;
      let verdict = "";
      let verdictCount = 0;
      for (const [name, count] of names) {
        seen.names.set(name, (seen.names.get(name) ?? 0) + count);
        inThisMatch += count;
        if (count > verdictCount) {
          verdict = name;
          verdictCount = count;
        }
      }
      seen.total += inThisMatch;
      seen.matches.add(row.matchId);
      if (inThisMatch >= MIN_EVENTS_PER_MATCH) {
        seen.qualifyingMatches += 1;
        seen.matchVerdicts.set(
          verdict,
          (seen.matchVerdicts.get(verdict) ?? 0) + 1,
        );
      }
      result.evidence.set(npcId, seen);
    }
  }
  for (const [npcId, votes] of neutralVotes) {
    result.vendorNeutralById.set(npcId, votes.yes > votes.no);
  }
  return result;
}

/** The one name every qualifying match agreed on — the shipped decode. */
const verdictOf = (entry: IdEvidence): string =>
  [...entry.matchVerdicts.keys()][0] ?? "";

/** Per-EVENT unanimity — §F as first written. Reported, no longer the gate. */
const unanimous = (entry: IdEvidence): boolean => entry.names.size === 1;

/**
 * §F's rule as amended by the founder (2026-08-05): every qualifying MATCH
 * casts one categorical verdict, and an id enters only when they all agree.
 *
 * Still not a percentage in the sense the spec forbade — the unit of agreement
 * is the match, and a match either decodes the id as one creep or it does not.
 * The measurement that forced the amendment: across the corpus **no id was ever
 * decoded differently by two matches**, so the per-event contradictions were
 * never disagreements about identity, only single slipped pairs among
 * thousands — and under the literal reading those slips rejected exactly the
 * lane creeps the 🔴 rows need.
 */
const admittedOf = (result: BuildResult): [number, IdEvidence][] =>
  [...result.evidence]
    .filter(
      ([, entry]) =>
        entry.qualifyingMatches > 0 && entry.matchVerdicts.size === 1,
    )
    .sort((a, b) => b[1].total - a[1].total);

const db = createDb(env.DATABASE_URL);
try {
  const rows = await db
    .select({
      matchId: matchReplayDerived.matchId,
      derived: derivedPayload(),
      playback: matchPlayback.raw,
    })
    .from(matchReplayDerived)
    .innerJoin(
      matchPlayback,
      eq(matchPlayback.matchId, matchReplayDerived.matchId),
    )
    .where(isNotNull(matchPlayback.raw));

  if (sweep) {
    console.log("# SPEC-0037 §F — what each join setting costs\n");
    console.log(
      "| max \\|Δt\\| | neutrality check | aligned | ids admitted | ids contradicted |",
    );
    console.log("| ---: | --- | ---: | ---: | ---: |");
    for (const requireNeutralityMatch of [false, true]) {
      for (const maxShiftSeconds of [5, 3, 2.5, 2, 1.5, 1]) {
        const result = build(rows, {
          maxShiftSeconds,
          requireNeutralityMatch,
          dropIncompleteHeroes: false,
        });
        const contradicted = [...result.evidence].filter(
          ([, entry]) => !unanimous(entry),
        ).length;
        console.log(
          `| ${maxShiftSeconds} s | ${requireNeutralityMatch ? "on" : "off"} | ` +
            `${result.alignedEvents}/${result.vendorEvents} ` +
            `(${((100 * result.alignedEvents) / Math.max(result.vendorEvents, 1)).toFixed(1)}%) | ` +
            `${admittedOf(result).length} | ${contradicted} |`,
        );
      }
    }
    process.exit(0);
  }

  // Neutrality check OFF, measured rather than assumed: the sweep shows it
  // removes not one contradiction (50 either way) while costing 8 points of
  // coverage, which means the name prefix and STRATZ's `isNeutral` disagree on
  // a whole class of units rather than on the strays. A constraint that only
  // refuses good pairs is worse than none.
  const result = build(rows, {
    maxShiftSeconds: MAX_SHIFT_SECONDS,
    requireNeutralityMatch: false,
    dropIncompleteHeroes: false,
  });
  const admitted = admittedOf(result);
  const looserOnly = [...result.evidence].filter(
    ([, entry]) =>
      entry.qualifyingMatches === 0 &&
      entry.total >= MIN_EVENTS_PER_MATCH &&
      unanimous(entry),
  );
  const contradicted = [...result.evidence].filter(
    ([, entry]) => !unanimous(entry),
  );

  console.log("# SPEC-0037 §F — the npcId decode table\n");
  console.log(
    `Matches with both sources: **${result.matchesUsed}**` +
      (result.withoutCreeps === 0
        ? ""
        : ` (plus ${result.withoutCreeps} whose parse predates creep ` +
          `extraction — re-acquire them)`) +
      (result.withheld === 0
        ? ""
        : ` (plus ${result.withheld} where the parser looked and withheld the ` +
          `stream because two owners could equally have made the kills — ` +
          `re-acquiring changes nothing until the parser can tell them apart)`) +
      `. **${result.alignedEvents}** of ${result.vendorEvents} vendor events ` +
      `aligned (${((100 * result.alignedEvents) / Math.max(result.vendorEvents, 1)).toFixed(1)}%), ` +
      `max |Δt| ${result.maxShift.toFixed(2)} s. 0 vendor calls.\n`,
  );
  console.log(
    `Log clock vs the parser's own clock: max divergence ` +
      `**${result.clockDivergence.toFixed(2)} s** across every extracted event.\n`,
  );
  printCoverage(result.coverage);
  console.log(
    `**${admitted.length} ids admitted**, ${contradicted.length} contradicted, ` +
      `${looserOnly.length} unanimous but never reaching ${MIN_EVENTS_PER_MATCH} ` +
      `events inside one match.\n`,
  );

  // What the incomplete heroes cost the table. A second full build rather than
  // an estimate: the alignment is order-based, so removing a hero does not
  // remove "their" pairs, it re-pairs everything after them.
  const complete = build(rows, {
    maxShiftSeconds: MAX_SHIFT_SECONDS,
    requireNeutralityMatch: false,
    dropIncompleteHeroes: true,
  });
  const completeAdmitted = admittedOf(complete);
  console.log(
    `Dropping the heroes whose stream is more than ${MAX_RESIDUE_LAST_HITS} ` +
      `last hits behind Valve's counter — the ones the alignment cannot know ` +
      `it is misreading — gives **${completeAdmitted.length} ids** from ` +
      `${complete.alignedEvents} aligned events, against ${admitted.length} ` +
      `from ${result.alignedEvents}. The shipped table is the first reading; ` +
      `changing that is a founder decision, so both are printed.\n`,
  );

  // The three readings of §F's rule, side by side, because the difference
  // between them is a founder decision and not a tool's to take quietly.
  const strictByEvent = [...result.evidence].filter(
    ([, entry]) => entry.qualifyingMatches > 0 && unanimous(entry),
  );
  const byMatchVote = [...result.evidence].filter(
    ([, entry]) =>
      entry.qualifyingMatches > 0 && entry.matchVerdicts.size === 1,
  );
  const splitVotes = [...result.evidence].filter(
    ([, entry]) => entry.matchVerdicts.size > 1,
  );
  console.log("## How the rule is read, and what each reading admits\n");
  console.log("| reading | ids admitted |");
  console.log("| --- | ---: |");
  console.log(
    `| every joined EVENT agrees (as first written) | ${strictByEvent.length} |\n` +
      `| every qualifying MATCH agrees, one vote each (SHIPPED) | ${byMatchVote.length} |\n` +
      `| ids whose matches disagreed with each other | ${splitVotes.length} |`,
  );
  if (splitVotes.length > 0) {
    console.log(
      `\nMatch-level disagreements: ` +
        splitVotes
          .map(
            ([npcId, entry]) =>
              `${npcId} (${[...entry.matchVerdicts]
                .map(([name, count]) => `${name}×${count}`)
                .join(", ")})`,
          )
          .join("; "),
    );
  }
  console.log("");

  // Independent corroboration. `isNeutral` is a vendor field the join never
  // reads — the sweep measured that constraining on it costs coverage and buys
  // nothing, so it is switched off. That makes it free evidence: if the decoded
  // NAME agrees with the vendor's own flag on the same id, two sources that
  // never spoke to each other are saying the same thing about that creep.
  const flagDisagreements = admitted.filter(
    ([npcId]) =>
      looksNeutral(verdictOf(result.evidence.get(npcId)!)) !==
      (result.vendorNeutralById.get(npcId) ?? false),
  );
  console.log(
    `Cross-check against STRATZ's own \`isNeutral || isAncient\`, fields the ` +
      `join never reads: **${admitted.length - flagDisagreements.length}/${admitted.length}** ` +
      `decoded ids agree with them.\n` +
      `(The two vendor flags are mutually exclusive — every ancient-camp unit ` +
      `we decoded comes back \`isNeutral=false, isAncient=true\`, which is why ` +
      `the check reads both. Finding that out was itself corroboration: the ` +
      `18 ids that disagreed with \`isNeutral\` alone were 17 ancient-camp ` +
      `units and one neutral's summon, a structure the join has no way to ` +
      `invent.)\n`,
  );
  if (flagDisagreements.length > 0) {
    // Named rather than counted, because the count alone reads like an error
    // rate and is not one: every disagreement is a unit whose Valve name says
    // one thing and whose vendor flag says another, which is a fact about the
    // two vocabularies rather than about this table.
    console.log(
      `The ${flagDisagreements.length} that disagree, named so the number is ` +
        `not mistaken for a decode error rate — each is a unit Valve's naming ` +
        `and the vendor's flags classify differently, which is a fact about ` +
        `two vocabularies rather than about this table: ` +
        flagDisagreements
          .map(
            ([npcId, entry]) =>
              `${verdictOf(entry)} (${npcId}, vendor: neutral-or-ancient=` +
              `${result.vendorNeutralById.get(npcId) ?? false})`,
          )
          .join(", ") +
        ".\n",
    );
  }

  console.log("| npcId | unit | events | matches |");
  console.log("| ---: | --- | ---: | ---: |");
  for (const [npcId, entry] of admitted) {
    console.log(
      `| ${npcId} | ${verdictOf(entry)} | ${entry.total} | ${entry.matches.size} |`,
    );
  }

  if (contradicted.length > 0) {
    console.log("\n## Contradicted — these stay banned\n");
    console.log("| npcId | events | names |");
    console.log("| ---: | ---: | --- |");
    for (const [npcId, entry] of contradicted.sort(
      (a, b) => b[1].total - a[1].total,
    )) {
      console.log(
        `| ${npcId} | ${entry.total} | ` +
          `${[...entry.names].map(([n, c]) => `${n}×${c}`).join(", ")} |`,
      );
    }
  }

  if (looserOnly.length > 0) {
    console.log(
      "\n## Excluded only by the per-match bar (the looser reading would admit these)\n",
    );
    console.log("| npcId | unit | events | matches |");
    console.log("| ---: | --- | ---: | ---: |");
    for (const [npcId, entry] of looserOnly.sort(
      (a, b) => b[1].total - a[1].total,
    )) {
      console.log(
        `| ${npcId} | ${verdictOf(entry)} | ${entry.total} | ${entry.matches.size} |`,
      );
    }
  }

  if (write) {
    const target = join(
      dirname(fileURLToPath(import.meta.url)),
      "../../../../packages/core/src/domain/csEventClassTable.ts",
    );
    await writeFile(target, renderTable(admitted, result.matchesUsed), "utf8");
    console.log(`\nwrote ${admitted.length} entries to ${target}`);
  }
} finally {
  await db.$client.end();
}

/**
 * What §F's order-based alignment cannot see by itself.
 *
 * Buckets rather than a pass/fail line, because the edge that matters is a
 * MEASURED residue and not a judgement: on match 8849297323 every one of the
 * ten heroes came up 0–8 short of Valve's counter even where nothing was owned
 * (kills our filters drop still advance it), while the Shadow Shaman came up
 * 109 short because his Serpent Wards last-hit for him without the log ever
 * flagging a hero. So «≤8» is the noise floor the data drew, and everything
 * above it is a hero whose event sequence is missing a source.
 */
function printCoverage(
  coverage: (CreepStreamCoverage & { matchId: number })[],
): void {
  if (coverage.length === 0) return;
  const buckets = [
    { label: "0 — complete", hit: (n: number) => n === 0 },
    { label: "1–8 — the measured residue", hit: (n: number) => n <= 8 },
    { label: "9–24", hit: (n: number) => n <= 24 },
    { label: "25+ — a whole source is missing", hit: () => true },
  ];
  const counts = new Map<string, number>();
  for (const hero of coverage) {
    // The last bucket matches everything, so findIndex always lands.
    const bucket = buckets.find((candidate) => candidate.hit(hero.missing))!;
    counts.set(bucket.label, (counts.get(bucket.label) ?? 0) + 1);
  }

  console.log("## Creep-stream completeness, per hero per match\n");
  console.log(
    `Valve's own last-hit counter says how many last hits a player really had; ` +
      `these are the ones our stream does not carry. **0 vendor calls** — the ` +
      `counter travels on every event we already store.\n`,
  );
  console.log("| missing last hits | hero-matches |");
  console.log("| --- | ---: |");
  for (const bucket of buckets) {
    console.log(`| ${bucket.label} | ${counts.get(bucket.label) ?? 0} |`);
  }

  const worst = [...coverage]
    .sort((a, b) => b.missing - a.missing)
    .slice(0, 10);
  console.log("\n| match | hero | ours | Valve | missing |");
  console.log("| ---: | --- | ---: | ---: | ---: |");
  for (const hero of worst) {
    console.log(
      `| ${hero.matchId} | ${heroName(hero.heroId)} | ${hero.observed} | ` +
        `${hero.reported} | ${hero.missing} |`,
    );
  }
  console.log("");
}

function renderTable(
  admitted: [number, IdEvidence][],
  matchesUsed: number,
): string {
  const entries = [...admitted]
    .sort((a, b) => a[0] - b[0])
    .map(
      ([npcId, entry]) =>
        `  [${npcId}, "${verdictOf(entry)}"],` +
        ` // ${entry.total} events, ${entry.matches.size} matches`,
    )
    .join("\n");
  return `// GENERATED by \`pnpm replay:decode -- --write\` (SPEC-0037 §F).
// Do not edit by hand: every entry is a joined measurement, and a hand-written
// one would be exactly the unverified community table the ban exists against.
//
// Coverage, which this table states rather than implies: built from
// ${matchesUsed} matches carrying BOTH a STRATZ playback capture and our own
// parse of the replay. An id absent here was never seen ${MIN_EVENTS_PER_MATCH}+
// times inside one of those matches, or its joined events disagreed — either
// way it stays banned, and rebuilding after more matches are acquired is the
// only way it changes.

/** npcId → Valve's own unit key, as read off the replays. */
export const CS_EVENT_CLASS_TABLE: ReadonlyMap<number, string> = new Map([
${entries}
]);
`;
}
