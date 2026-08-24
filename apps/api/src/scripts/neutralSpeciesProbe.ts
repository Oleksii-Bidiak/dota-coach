import type { CsEvent, DerivedCreepDeath } from "@dotacoach/core";
import { mapStratzPlayback } from "@dotacoach/dota-client";
import { eq, isNotNull } from "drizzle-orm";

import { alignByOrder } from "../corpus/creepAlignment";
import { readDerivedCreepDeaths } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchPlayback, matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:neutral-species` — WHICH creep was it, and is its camp ancient?
 * **0 vendor calls.**
 *
 * The founder's correction, 2026-08-06, and it was the right one: the unit
 * NAME is already the identification. `npc_dota_neutral_dark_troll_warlord` is
 * Valve's own word for what died, the combat log carries it on every event,
 * and 46 distinct neutral keys appear in this corpus. Nothing needs decoding
 * to answer "what creep was that" — the previous probe hedged about camp
 * LOCATION and let that hedge spill onto a question that was never open.
 *
 * One thing the name alone does not settle unambiguously is the split he
 * named: **normal camp or ancient camp**. Guessing it from the string
 * ("ancient_frog sounds ancient") is exactly the ADR-0015 failure. So this
 * classifies each name against a source that already means something —
 * STRATZ's own `isAncient`, joined event by event through the same
 * order-based alignment SPEC-0037 §F used to decode npcId.
 *
 * Two sources that never spoke to each other agreeing on 46 species is
 * evidence; disagreeing is a species worth a second look, and either way the
 * verdict is measured rather than remembered.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

/** §F's measured ceiling: every true pair lands within 2.03 s corpus-wide. */
const MAX_SHIFT_SECONDS = 2.5;

/** Below this a name's verdict is one lucky join, not a classification. */
const MIN_EVENTS = 20;

interface Species {
  aligned: number;
  ancient: number;
  neutral: number;
  matches: Set<number>;
}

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

  const species = new Map<string, Species>();
  let matchesUsed = 0;

  for (const row of rows) {
    let creeps: DerivedCreepDeath[] | undefined;
    try {
      creeps = readDerivedCreepDeaths(row.derived, Number(row.matchId));
    } catch {
      continue;
    }
    if (creeps === undefined) continue;
    const playback = mapStratzPlayback(row.playback);
    matchesUsed += 1;

    for (const player of playback.players) {
      const theirs = player.csEvents ?? [];
      // Denies excluded for the same reason §F excludes them: STRATZ does not
      // carry them, and leaving ours in shifts every later event by one.
      const ours = creeps
        .filter(
          (death) => death.attackerHeroId === player.heroId && !death.isDeny,
        )
        .sort((a, b) => a.timeSeconds - b.timeSeconds);
      if (theirs.length === 0 || ours.length === 0) continue;

      for (const pair of alignByOrder<DerivedCreepDeath, CsEvent>(
        ours,
        theirs,
        {
          maxShiftSeconds: MAX_SHIFT_SECONDS,
        },
      )) {
        if (!pair.ours.target.startsWith("npc_dota_neutral_")) continue;
        const seen = species.get(pair.ours.target) ?? {
          aligned: 0,
          ancient: 0,
          neutral: 0,
          matches: new Set<number>(),
        };
        seen.aligned += 1;
        if (pair.theirs.isAncient) seen.ancient += 1;
        if (pair.theirs.isNeutral) seen.neutral += 1;
        seen.matches.add(Number(row.matchId));
        species.set(pair.ours.target, seen);
      }
    }
  }

  const judged = [...species].filter(([, s]) => s.aligned >= MIN_EVENTS);
  const unanimous = judged.filter(
    ([, s]) => s.ancient === 0 || s.ancient === s.aligned,
  );
  const ancient = judged.filter(([, s]) => s.ancient === s.aligned);

  console.log(
    "# Which creep was it, and is its camp ancient? (0 vendor calls)\n",
  );
  console.log(
    `${matchesUsed} matches carry BOTH our parse and a STRATZ capture — the ` +
      `only ones a join can judge. **${species.size}** neutral species seen, ` +
      `**${judged.length}** with at least ${MIN_EVENTS} aligned events.\n`,
  );
  console.log(
    `**The name is the identification and needs no decoding**: the combat log ` +
      `carries Valve's own key on every event. What is measured here is only ` +
      `the normal/ancient split, against STRATZ's \`isAncient\` — a field the ` +
      `combat log never sees.\n`,
  );
  console.log(
    `**${unanimous.length}/${judged.length} species get a unanimous verdict** ` +
      `— every aligned event of that name agreed. ${ancient.length} are ` +
      `ancient-camp species.\n`,
  );

  console.log("| species | aligned | matches | ancient | verdict |");
  console.log("| --- | ---: | ---: | ---: | --- |");
  for (const [name, s] of judged.sort((a, b) => b[1].aligned - a[1].aligned)) {
    const share = s.ancient / s.aligned;
    const verdict =
      s.ancient === s.aligned
        ? "**ancient**"
        : s.ancient === 0
          ? "normal"
          : `SPLIT (${(100 * share).toFixed(1)}% ancient)`;
    console.log(
      `| ${name.replace("npc_dota_neutral_", "")} | ${s.aligned} | ` +
        `${s.matches.size} | ${s.ancient} | ${verdict} |`,
    );
  }

  const thin = [...species].filter(([, s]) => s.aligned < MIN_EVENTS);
  if (thin.length > 0) {
    console.log(
      `\nBelow the ${MIN_EVENTS}-event bar and therefore unjudged, named ` +
        `rather than dropped: ` +
        thin
          .sort((a, b) => b[1].aligned - a[1].aligned)
          .map(
            ([name, s]) =>
              `${name.replace("npc_dota_neutral_", "")} (${s.aligned})`,
          )
          .join(", ") +
        ".",
    );
  }
  // The second reading, printed rather than applied. §F measured that a
  // handful of aligned pairs slip in any order-based join — "single slipped
  // pairs among thousands" — so a species at 99.6% is not a species that
  // appears in two camp tiers. Both readings are shown because choosing
  // between them is the founder's, exactly as §F's own two readings were.
  const NEAR = 0.99;
  const nearlyAncient = judged.filter(
    ([, s]) => s.ancient / s.aligned >= NEAR && s.ancient !== s.aligned,
  );
  const nearlyNormal = judged.filter(
    ([, s]) => s.ancient > 0 && s.ancient / s.aligned <= 1 - NEAR,
  );
  console.log(
    `\n## How the split verdicts read\n\n` +
      `Under strict unanimity ${ancient.length} species are ancient. Allowing ` +
      `the slipped-pair rate §F already measured (≥${100 * NEAR}% agreement), ` +
      `**${ancient.length + nearlyAncient.length}** are` +
      (nearlyAncient.length === 0
        ? ""
        : ` — the ${nearlyAncient.length} that join them are ` +
          nearlyAncient
            .map(
              ([n, s]) =>
                `${n.replace("npc_dota_neutral_", "")} (${s.aligned - s.ancient} stray of ${s.aligned})`,
            )
            .join(", ")) +
      `.` +
      (nearlyNormal.length === 0
        ? ""
        : ` The same tolerance keeps ` +
          nearlyNormal
            .map(
              ([n, s]) =>
                `${n.replace("npc_dota_neutral_", "")} (${s.ancient} of ${s.aligned})`,
            )
            .join(", ") +
          ` normal.`) +
      `\n`,
  );

  // The check that would have caught a guess. Nothing here reads the string
  // to classify — this only reports where the string and the measurement
  // disagree, which is the case worth knowing about.
  const misleading = judged.filter(
    ([name, s]) => name.includes("ancient") && s.ancient / s.aligned < NEAR,
  );
  if (misleading.length > 0) {
    console.log(
      `## The names that would have fooled a guess\n\n` +
        misleading
          .map(
            ([name, s]) =>
              `- \`${name}\` — **not an ancient-camp creep**: ${s.ancient} of ` +
              `${s.aligned} aligned events across ${s.matches.size} matches.`,
          )
          .join("\n") +
        `\n\nThe word in the key is not the camp tier. Classifying these from ` +
        `the string is exactly the ADR-0015 failure, and it is why the split ` +
        `is measured against a vendor flag the combat log never sees.\n`,
    );
  }
} finally {
  await db.$client.end();
}
