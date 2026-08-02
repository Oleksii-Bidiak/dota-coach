import { parseArgs } from "node:util";

import {
  attributeDeaths,
  deathAttributionLesson,
  heroName,
  HERO_NAMES,
  MATCHUP_CARDS,
  type ContextTag,
  type Match,
  type MatchupCard,
  type Role,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createDb } from "../db";
import { corpusLabels, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm cards:coverage` — which enemy hero should get the next matchup card.
 *
 * SPEC-0005 §2 cards are hand-written content, and the BACKLOG rule for growing
 * them is "evidence-ranked batches, next batch = next tier of the corpus
 * trigger table". This produces that table: over every corpus match, how often
 * each enemy hero actually TRIGGERS the §2 attachment — i.e. was the repeat
 * laning killer — split by the context tag the trigger would carry, and whether
 * a card already exists for that pair.
 *
 * It is not a pick-rate table and must not be read as one. A hero can be in
 * half the founder's games and never trigger: Crystal Maiden, Venomancer and
 * Ogre Magi appear in 88 of them and trigger once between them, which is
 * exactly why writing cards by intuition wastes the writing.
 *
 * **The trigger is read from the shipped predicate, never reimplemented.**
 * `deathAttributionLesson` already decides which hero repeats and which tag
 * applies, and it accepts its card list as a parameter. So the script hands it
 * a synthetic card for every hero in both tags and reads the answer back off
 * whichever one it returns. A copy of `repeatLaningKiller` here would be a
 * second definition of the trigger, free to drift from the one that ships —
 * and then the table would rank heroes by a rule no user ever meets.
 *
 * ZERO vendor calls: matches come from the corpus cache and no client is
 * constructed at all.
 */

const CONTEXT_TAGS: readonly ContextTag[] = [
  "deaths-from-rotation",
  "deaths-in-lane",
];

const FOUNDER_STEAM32 = 1088267496;

/**
 * One card per (hero, tag), whose action encodes the pair. `deathAttribution`
 * returns the winning card's `action` verbatim, so the pair can be read back
 * out — this is a measuring instrument, never content.
 */
const PROBE_MARKER = "probe:";
const PROBE_CARDS: readonly MatchupCard[] = Object.keys(HERO_NAMES).flatMap(
  (id) =>
    CONTEXT_TAGS.map((contextTag) => ({
      enemyHeroId: Number(id),
      contextTag,
      why: { en: "", uk: "" },
      action: {
        en: `${PROBE_MARKER}${id}:${contextTag}`,
        uk: `${PROBE_MARKER}${id}:${contextTag}`,
      },
      sourceNote: "probe",
      // Required by type since the 2026-08-03 backfill; a probe card is a
      // measuring instrument, so any resolvable ref satisfies it.
      dependsOn: [{ kind: "ability", id: 5075, field: "desc" }],
    })),
);

interface Trigger {
  heroId: number;
  tag: ContextTag;
}

/** Reads the trigger back out of the probe card the shipped code picked. */
function triggerOf(
  match: Match,
  steamAccountId: number,
  enemyHeroIds: readonly number[],
  role: Role | undefined,
): Trigger | undefined {
  const attributed = attributeDeaths(match, steamAccountId);
  if (attributed === undefined) return undefined;
  const lesson = deathAttributionLesson(
    attributed,
    "en",
    { enemyHeroIds, role },
    PROBE_CARDS,
  );
  if (lesson?.action.text.startsWith(PROBE_MARKER) !== true) return undefined;
  const [, id, tag] = lesson.action.text.split(":");
  return { heroId: Number(id), tag: tag as ContextTag };
}

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { account: { type: "string" } },
});
const account = Number(args.values.account ?? FOUNDER_STEAM32);
if (!Number.isInteger(account) || account <= 0) {
  console.error("--account must be a positive steam32 id");
  process.exit(1);
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — the table is read from the corpus");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

try {
  const rows = await db
    .select({ matchId: corpusLabels.matchId, raw: matches.raw })
    .from(corpusLabels)
    .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
    .where(eq(corpusLabels.cohort, `account:${account}`));

  const covered = new Set(
    MATCHUP_CARDS.map((card) => `${card.enemyHeroId}|${card.contextTag}`),
  );
  // The covered set is role-BLIND, and is only allowed to be while no shipped
  // card is role-scoped. A `appliesToRoles` card would make its pair look
  // covered for every role while `findMatchupCard` rejected it for most of
  // them — the table would then hide a real gap instead of ranking it.
  const roleScoped = MATCHUP_CARDS.filter(
    (card) => card.appliesToRoles !== undefined,
  );
  if (roleScoped.length > 0) {
    console.error(
      `${roleScoped.length} shipped card(s) are role-scoped, and this table cannot see roles in its\n` +
        `"missing card for" column — it would under-report the gap. Teach it roles before trusting it.`,
    );
    process.exit(1);
  }
  const byHero = new Map<
    number,
    { rotation: number; lane: number; roles: Map<string, number> }
  >();
  let analyzed = 0;
  let withDeathEvents = 0;
  let triggered = 0;

  for (const row of rows) {
    const match = mapStratzMatch(row.raw);
    const player = match.players.find((p) => p.steamAccountId === account);
    if (player === undefined) continue;
    analyzed += 1;
    if (player.deathEvents !== undefined) withDeathEvents += 1;

    const enemyHeroIds = match.players
      .filter((p) => p.isRadiant !== player.isRadiant)
      .map((p) => p.heroId);
    const trigger = triggerOf(match, account, enemyHeroIds, player.role);
    if (trigger === undefined) continue;
    triggered += 1;

    const entry = byHero.get(trigger.heroId) ?? {
      rotation: 0,
      lane: 0,
      roles: new Map<string, number>(),
    };
    if (trigger.tag === "deaths-from-rotation") entry.rotation += 1;
    else entry.lane += 1;
    const role = player.role ?? "?";
    entry.roles.set(role, (entry.roles.get(role) ?? 0) + 1);
    byHero.set(trigger.heroId, entry);
  }

  const table = [...byHero.entries()]
    .map(([heroId, e]) => ({
      heroId,
      total: e.rotation + e.lane,
      rotation: e.rotation,
      lane: e.lane,
      roles: [...e.roles.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([role, n]) => `${role}:${n}`)
        .join(" "),
      // A hero is only covered for the tag it actually triggers on.
      missing: CONTEXT_TAGS.filter(
        (tag) =>
          (tag === "deaths-from-rotation" ? e.rotation : e.lane) > 0 &&
          !covered.has(`${heroId}|${tag}`),
      ),
    }))
    .sort((a, b) => b.total - a.total || a.heroId - b.heroId);

  console.log(
    `matchup card coverage — account ${account}, ${analyzed} corpus matches ` +
      `(${withDeathEvents} carry death events), ${triggered} trigger the §2 attachment\n`,
  );
  const header = `${"hero".padEnd(22)} ${"trig".padStart(4)} ${"rot".padStart(4)} ${"lane".padStart(4)}  ${"your roles".padEnd(24)} missing card for`;
  console.log(header);
  console.log("-".repeat(header.length));
  for (const r of table) {
    console.log(
      `${heroName(r.heroId).padEnd(22)} ${String(r.total).padStart(4)} ${String(r.rotation).padStart(4)} ${String(r.lane).padStart(4)}  ` +
        `${r.roles.padEnd(24)} ${r.missing.join(", ")}`,
    );
  }

  const uncovered = table.filter((r) => r.missing.length > 0);
  const uncoveredTriggers = uncovered.reduce((sum, r) => sum + r.total, 0);
  // The only genuinely silent case. A LANE trigger carries just that one tag,
  // so with no lane card `findMatchupCard` returns nothing and
  // `deathAttributionLesson` returns undefined — the insight stays an
  // observation. Every ROTATION trigger has a lesson either way.
  const silent = table
    .filter((r) => !covered.has(`${r.heroId}|deaths-in-lane`))
    .reduce((sum, r) => sum + r.lane, 0);
  const pct = (n: number): string =>
    `${((n / Math.max(triggered, 1)) * 100).toFixed(1)}%`;
  console.log(
    [
      "",
      `${table.length} heroes trigger at least once; ${uncovered.length} of them have no card for the tag they trigger on,`,
      `accounting for ${uncoveredTriggers} of ${triggered} triggers (${pct(uncoveredTriggers)}).`,
      "",
      `Of those, ${silent} (${pct(silent)}) leave the report with NOTHING to teach — and that is the number that matters.`,
      "The other two cases are not silence:",
      "  · a rotation with no card still gets the explicit vision-vs-roamer action (deathAttribution's fallback);",
      "  · a rotation on a hero that has a LANE card gets that card, because findMatchupCard falls through to the",
      "    next tag. A new rotation card there buys specificity, not a lesson where there was none.",
      "",
      `Next batch = the top of the "missing card for" column, weighted toward the lane tag, which is where the silence is.`,
      "A hero absent from this table entirely does not need a card.",
      "0 vendor calls made (no client is constructed).",
    ].join("\n"),
  );
} finally {
  await db.$client.end();
}
