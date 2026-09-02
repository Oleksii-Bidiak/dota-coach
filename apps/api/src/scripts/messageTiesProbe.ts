import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { sql } from "drizzle-orm";

import { createDb } from "../db";
import { derivedStreamColumn } from "../db/derivedPayload";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:message-ties
 * pnpm probe:message-ties -- --json
 * ```
 *
 * Answers the three frozen ties from `docs/REPLAY-FIELD-BARS.md` §
 * "The message-layer bar" (01.5-07) — the bar itself, its denominator
 * definition, and the three named ties were committed 2026-08-30, before any
 * of this data existed. **0 vendor calls.** Reads only `matchMetadataPlayers`
 * (01.5-03/05), the damage/heal/playerStats/creepDeaths/modifiers streams
 * already banked, and the vendor roster cached in `matches.raw` (ADR-0006) —
 * never the composed `getDerived`/`derivedPayload()` read, which OOM-killed
 * Postgres on this corpus twice already (`pnpm damage:summary`,
 * `pnpm report:candidates`). Every stream read goes through
 * `derivedStreamColumn`, in batches, one stream at a time.
 *
 * **Three outcomes, not two.** `UNBUILDABLE` is a member of `TieVerdict`
 * distinct from `PASS`/`KILL`, and the two inherited minimums — >=100
 * samples, >=5 replays (`§ "The entity-layer batch bar (01.7-09)"`) — are
 * checked in `classifyTie` BEFORE any ratio is computed. A `0/0` pair can
 * never read as a vacuous PASS; it reads UNBUILDABLE.
 *
 * **No identity field exists on the scoreboard itself.**
 * `DerivedMatchMetadataPlayer` carries `matchId`/`teamNumber`/`playerSlot`
 * as its only join keys — no hero id. Every combat-log stream this probe
 * reads is keyed by hero id (`attackerHeroId`/`bearerHeroId`/`sourceHeroId`),
 * so a per-player tie needs a THIRD source relating `playerSlot` to hero id
 * for the SAME match. `matches.raw.players[]` (the vendor cache, ADR-0006)
 * carries `playerSlot`/`heroId` together on the same entry — the same
 * roster `playerResourceProbe.ts`'s PROVEN slot-join referee (01.7-10,
 * `docs/DATA-VERDICTS.md` row 42, 100.0% over 130 slot×match pairs) already
 * reads from, one step simpler here since the vendor payload states
 * `playerSlot` directly rather than needing conversion through an entity's
 * own Steam64 id. A scoreboard row that cannot be joined to a hero id this
 * way does not resolve for ANY of the three ties — it is not counted
 * against a denominator, because it never became a (player, match) pair in
 * the first place.
 *
 * **Each tie's counterpart column, and why it was chosen (acceptance
 * criterion — recorded again in `docs/REPLAY-FIELD-BARS.md`'s own answers
 * section and in `docs/DATA-VERDICTS.md`):**
 *
 *  - `net_worth_rank` — the LAST known `networth` reading (by `timeSeconds`)
 *    for a hero across the `damage`/`heals`/`playerStats` streams (all three
 *    carry a per-event `networth` field on `DerivedDamageEvent`/
 *    `DerivedHealEvent`/`DerivedPlayerStatsEvent`), ranked descending WITHIN
 *    THE HERO'S OWN TEAM, 0-indexed (competition ranking — ties share a
 *    rank, the next distinct value skips). **A live sample read BEFORE this
 *    column was finalised showed the scoreboard's own `netWorthRank` is
 *    per-team, not a global 1-10 rank across all ten players** — every
 *    observed value sat in 0-4 on BOTH teams, which a global ranking would
 *    never produce; ranking globally first and comparing gave 5.7%
 *    agreement (worse than the ~10% a global rank would hit by chance),
 *    exactly the "read a field as the thing its name suggested" trap this
 *    repo has been burned by twice before. Team comes from the scoreboard's
 *    own `teamNumber` (joined via the SAME roster below), never assumed.
 *    Compared for EXACT rank equality against the scoreboard's
 *    `netWorthRank`.
 *  - `camps_stacked` — count of `creepDeaths` entries whose `target` names a
 *    neutral unit (`npc_dota_neutral_%`) and whose `neutralCampType` is
 *    non-zero, attributed via `attackerHeroId`. This is a PROXY, not a
 *    verified "camp stack" signal — Dota's camp-stack mechanic is not a
 *    combat-log event at all (a player forces an early respawn by attacking
 *    a camp near :53-:59; the creeps that die are ordinary neutral kills).
 *    `neutralCampType` is measured elsewhere (`pnpm probe:neutral-camps`) as
 *    NOT a species label (only 16/45 unit names always carry the same
 *    value) — it is read here only to separate "at an identified neutral
 *    camp" from "not", never to name which camp. Compared for EXACT count
 *    equality against the scoreboard's `campsStacked`.
 *  - `stun_duration` — sum of `modifiers` entries' `stunDuration` on `event
 *    === "add"` only (a `remove` entry carries `modifierElapsedDuration`,
 *    the ACTUAL length, which this tie deliberately does not read — the
 *    scoreboard's own total is being compared against the DECLARED length,
 *    on the same terms the name-collision clause requires), excluding the
 *    `-1` sentinel (`replayDerived.ts`'s own rule: "nothing may treat it as
 *    a length"), attributed via `bearerHeroId` (the hero the stun was
 *    APPLIED to). Compared against the scoreboard's `stunDuration` within a
 *    tolerance of 5% or 1 second, whichever is greater — the same
 *    magnitude-tolerance convention `damageSemanticsProbe.ts`'s A2' referee
 *    already uses, stated here because the two source quantities are
 *    continuous and a whole-match sum can drift from a wire total by
 *    rounding alone.
 */

export const MIN_SAMPLES = 100;
export const MIN_REPLAYS = 5;
export const AGREEMENT_BAR = 0.9;

export type TieVerdict = "PASS" | "KILL" | "UNBUILDABLE";

export interface TieClassification {
  verdict: TieVerdict;
  /** null only when the denominator itself is 0 — nothing to divide. */
  agreementRate: number | null;
}

/**
 * The pure verdict logic (Task 1's own required unit-test surface). The two
 * minimums are checked BEFORE any division — a `0/0` pair, or any pair below
 * either minimum, can never read as a vacuous PASS.
 */
export function classifyTie(
  agreed: number,
  denominator: number,
  replays: number,
): TieClassification {
  if (denominator < MIN_SAMPLES || replays < MIN_REPLAYS) {
    return {
      verdict: "UNBUILDABLE",
      agreementRate: denominator === 0 ? null : agreed / denominator,
    };
  }
  const rate = agreed / denominator;
  return {
    verdict: rate >= AGREEMENT_BAR ? "PASS" : "KILL",
    agreementRate: rate,
  };
}

const FROZEN_BAR =
  '>=90% two-sided agreement with a stated denominator (the count of (player, match) pairs where both sides resolve); inherited minimums >=100 samples and >=5 replays (docs/REPLAY-FIELD-BARS.md § "The message-layer bar")';

export interface TieReport {
  claim: string;
  bar: string;
  column: string;
  measured: string;
  verdict: TieVerdict;
  agreed: number;
  denominator: number;
  replays: number;
}

const num = (value: number): string => value.toLocaleString("en-US");
const pct = (rate: number | null): string =>
  rate === null ? "n/a" : `${(rate * 100).toFixed(1)}%`;

function parseNum(text: string | null | undefined): number | undefined {
  if (text === null || text === undefined) return undefined;
  const n = Number(text);
  return Number.isFinite(n) ? n : undefined;
}

interface PopulationRow {
  matchId: number;
  hasDamage: boolean;
  hasHeal: boolean;
  hasPlayerStats: boolean;
  hasCreepDeaths: boolean;
  hasModifiers: boolean;
}

interface ScoreboardRow {
  matchId: number;
  playerSlot: number;
  teamNumber: number;
  netWorthRank: number | undefined;
  campsStacked: number | undefined;
  stunDuration: number | undefined;
}

/**
 * Standard competition ranking (0-indexed): the highest value gets 0, a tied
 * value shares the same rank, and the next DISTINCT value's rank is its
 * position in the sorted list (ties are not compressed) — the same shape
 * Postgres's own `rank()` produces, reproduced in JS because the ranking
 * here is scoped per (match, team), a grouping the SQL side does not carry
 * (the combat-log streams have no team on every record; the team comes from
 * the scoreboard join instead).
 */
function competitionRank(
  items: readonly { key: string; value: number }[],
): Map<string, number> {
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const ranks = new Map<string, number>();
  sorted.forEach((item, index) => {
    if (index > 0 && sorted[index - 1]!.value === item.value) {
      ranks.set(item.key, ranks.get(sorted[index - 1]!.key)!);
    } else {
      ranks.set(item.key, index);
    }
  });
  return ranks;
}

interface PairAccumulator {
  agreed: number;
  denominator: number;
  replays: Set<number>;
}

function emptyAccumulator(): PairAccumulator {
  return { agreed: 0, denominator: 0, replays: new Set() };
}

/**
 * Everything DB-touching lives behind this function so importing the module
 * (as `messageTiesProbe.test.ts` does, for `classifyTie` above) never opens
 * a database connection or reads `DATABASE_URL` — the same `isMainModule`
 * guard `undecidableBatchMint.ts`/`replayDriftCheck.ts` already use.
 */
export async function computeTies(
  db: ReturnType<typeof createDb>,
): Promise<{ reports: TieReport[]; unresolvedRosterJoins: number }> {
  // ---------------------------------------------------------- population
  const popRows = await db.execute<{
    match_id: string;
    has_damage: boolean;
    has_heal: boolean;
    has_playerstats: boolean;
    has_creepdeaths: boolean;
    has_modifiers: boolean;
  }>(sql`
    select match_id::text as match_id,
      (${derivedStreamColumn("damage")} is not null) as has_damage,
      (${derivedStreamColumn("heals")} is not null) as has_heal,
      (${derivedStreamColumn("playerStats")} is not null) as has_playerstats,
      (${derivedStreamColumn("creepDeaths")} is not null) as has_creepdeaths,
      (${derivedStreamColumn("modifiers")} is not null) as has_modifiers
    from match_replay_derived
    where ${derivedStreamColumn("matchMetadataPlayers")} is not null
    order by match_id
  `);

  const population: PopulationRow[] = popRows.map((r) => ({
    matchId: Number(r.match_id),
    hasDamage: r.has_damage,
    hasHeal: r.has_heal,
    hasPlayerStats: r.has_playerstats,
    hasCreepDeaths: r.has_creepdeaths,
    hasModifiers: r.has_modifiers,
  }));
  const popByMatch = new Map(population.map((p) => [p.matchId, p]));
  const matchIds = population.map((p) => p.matchId);

  const netWorthAcc = emptyAccumulator();
  const campsAcc = emptyAccumulator();
  const stunAcc = emptyAccumulator();
  let unresolvedRosterJoins = 0;

  if (matchIds.length === 0) {
    return {
      reports: buildReports(netWorthAcc, campsAcc, stunAcc),
      unresolvedRosterJoins: 0,
    };
  }

  const matchIdList = sql.join(
    matchIds.map((id) => sql`${id}`),
    sql`, `,
  );

  // -------------------------------------------------------------- roster
  // matches.raw (vendor cache, ADR-0006) — not a derived stream, so it is
  // read directly rather than through `derivedStreamColumn`.
  const rosterRows = await db.execute<{
    match_id: string;
    player_slot: number | null;
    hero_id: number | null;
  }>(sql`
    select m.match_id::text as match_id,
      (p->>'playerSlot')::int as player_slot,
      (p->>'heroId')::int as hero_id
    from matches m, jsonb_array_elements(m.raw->'players') p
    where m.match_id in (${matchIdList})
      and m.raw is not null
      and p->>'playerSlot' is not null
      and p->>'heroId' is not null
  `);
  const rosterMap = new Map<string, number>();
  for (const r of rosterRows) {
    if (r.player_slot === null || r.hero_id === null) continue;
    rosterMap.set(`${r.match_id}|${r.player_slot}`, r.hero_id);
  }

  // ---------------------------------------------------------- scoreboard
  const scoreboardRows = await db.execute<{
    match_id: string;
    player_slot: number;
    team_number: number;
    net_worth_rank: string | null;
    camps_stacked: string | null;
    stun_duration: string | null;
  }>(sql`
    select match_id::text as match_id,
      (elem->>'playerSlot')::int as player_slot,
      (elem->>'teamNumber')::int as team_number,
      elem->>'netWorthRank' as net_worth_rank,
      elem->>'campsStacked' as camps_stacked,
      elem->>'stunDuration' as stun_duration
    from match_replay_derived, jsonb_array_elements(${derivedStreamColumn("matchMetadataPlayers")}) elem
    where ${derivedStreamColumn("matchMetadataPlayers")} is not null
  `);
  const scoreboard: ScoreboardRow[] = scoreboardRows.map((r) => ({
    matchId: Number(r.match_id),
    playerSlot: r.player_slot,
    teamNumber: r.team_number,
    netWorthRank: parseNum(r.net_worth_rank),
    campsStacked: parseNum(r.camps_stacked),
    stunDuration: parseNum(r.stun_duration),
  }));

  // ------------------------------------------------ net_worth_rank source
  // Fetched WITHOUT a rank — the ranking is scoped per (match, team), and
  // team is a fact the scoreboard join carries, not this stream.
  const netWorthRows = await db.execute<{
    match_id: string;
    hero_id: number;
    networth: string;
  }>(sql`
    with samples as (
      select match_id, (elem->>'attackerHeroId')::int as hero_id,
             (elem->>'timeSeconds')::numeric as t,
             (elem->>'networth')::numeric as networth
      from match_replay_derived, jsonb_array_elements(${derivedStreamColumn("damage")}) elem
      where match_id in (${matchIdList})
        and ${derivedStreamColumn("damage")} is not null
        and elem->>'attackerHeroId' is not null and elem->>'networth' is not null
      union all
      select match_id, (elem->>'attackerHeroId')::int as hero_id,
             (elem->>'timeSeconds')::numeric as t,
             (elem->>'networth')::numeric as networth
      from match_replay_derived, jsonb_array_elements(${derivedStreamColumn("heals")}) elem
      where match_id in (${matchIdList})
        and ${derivedStreamColumn("heals")} is not null
        and elem->>'attackerHeroId' is not null and elem->>'networth' is not null
      union all
      select match_id, (elem->>'attackerHeroId')::int as hero_id,
             (elem->>'timeSeconds')::numeric as t,
             (elem->>'networth')::numeric as networth
      from match_replay_derived, jsonb_array_elements(${derivedStreamColumn("playerStats")}) elem
      where match_id in (${matchIdList})
        and ${derivedStreamColumn("playerStats")} is not null
        and elem->>'attackerHeroId' is not null and elem->>'networth' is not null
    )
    select match_id::text as match_id, hero_id, networth::text as networth
    from (
      select distinct on (match_id, hero_id) match_id, hero_id, networth
      from samples
      order by match_id, hero_id, t desc
    ) last_networth
  `);

  // Team comes from the roster + scoreboard join — a hero has a team only
  // when its (match, playerSlot) resolved to a hero id AND that playerSlot's
  // own scoreboard row carries teamNumber (always true here, teamNumber is
  // a required join key on DerivedMatchMetadataPlayer).
  const heroTeamMap = new Map<string, number>(); // `${matchId}|${heroId}` -> teamNumber
  for (const row of scoreboard) {
    const heroId = rosterMap.get(`${row.matchId}|${row.playerSlot}`);
    if (heroId === undefined) continue;
    heroTeamMap.set(`${row.matchId}|${heroId}`, row.teamNumber);
  }

  const byMatchTeam = new Map<string, { key: string; value: number }[]>();
  for (const r of netWorthRows) {
    const heroKey = `${r.match_id}|${r.hero_id}`;
    const team = heroTeamMap.get(heroKey);
    if (team === undefined) continue; // no identity — cannot place in a team group
    const groupKey = `${r.match_id}|${team}`;
    const list = byMatchTeam.get(groupKey) ?? [];
    list.push({ key: heroKey, value: Number(r.networth) });
    byMatchTeam.set(groupKey, list);
  }
  const netWorthRankMap = new Map<string, number>();
  for (const list of byMatchTeam.values()) {
    for (const [key, rank] of competitionRank(list)) {
      netWorthRankMap.set(key, rank);
    }
  }

  // -------------------------------------------------- camps_stacked source
  const campRows = await db.execute<{
    match_id: string;
    hero_id: number;
    camp_events: string;
  }>(sql`
    select match_id::text as match_id, (elem->>'attackerHeroId')::int as hero_id,
      count(*) as camp_events
    from match_replay_derived, jsonb_array_elements(${derivedStreamColumn("creepDeaths")}) elem
    where match_id in (${matchIdList})
      and ${derivedStreamColumn("creepDeaths")} is not null
      and elem->>'attackerHeroId' is not null
      and elem->>'target' like 'npc_dota_neutral_%'
      and coalesce((elem->>'neutralCampType')::int, 0) <> 0
    group by match_id, hero_id
  `);
  const campsMap = new Map<string, number>();
  for (const r of campRows) {
    campsMap.set(`${r.match_id}|${r.hero_id}`, Number(r.camp_events));
  }

  // -------------------------------------------------- stun_duration source
  const stunRows = await db.execute<{
    match_id: string;
    hero_id: number;
    stun_seconds: string;
  }>(sql`
    select match_id::text as match_id, (elem->>'bearerHeroId')::int as hero_id,
      sum((elem->>'stunDuration')::numeric) as stun_seconds
    from match_replay_derived, jsonb_array_elements(${derivedStreamColumn("modifiers")}) elem
    where match_id in (${matchIdList})
      and ${derivedStreamColumn("modifiers")} is not null
      and elem->>'event' = 'add'
      and elem->>'bearerHeroId' is not null
      and elem->>'stunDuration' is not null
      and (elem->>'stunDuration')::numeric <> -1
    group by match_id, hero_id
  `);
  const stunMap = new Map<string, number>();
  for (const r of stunRows) {
    stunMap.set(`${r.match_id}|${r.hero_id}`, Number(r.stun_seconds));
  }

  // ---------------------------------------------------------------- join
  for (const row of scoreboard) {
    const heroId = rosterMap.get(`${row.matchId}|${row.playerSlot}`);
    if (heroId === undefined) {
      unresolvedRosterJoins++;
      continue;
    }
    const key = `${row.matchId}|${heroId}`;
    const popFlags = popByMatch.get(row.matchId);

    // net_worth_rank
    const computedRank = netWorthRankMap.get(key);
    if (row.netWorthRank !== undefined && computedRank !== undefined) {
      netWorthAcc.denominator++;
      netWorthAcc.replays.add(row.matchId);
      if (computedRank === row.netWorthRank) netWorthAcc.agreed++;
    }

    // camps_stacked — resolves whenever the creepDeaths stream is present
    // for this match, even when the computed count is 0 (a real "we looked
    // and found none" answer, not "we never looked").
    if (row.campsStacked !== undefined && popFlags?.hasCreepDeaths === true) {
      const computedCamps = campsMap.get(key) ?? 0;
      campsAcc.denominator++;
      campsAcc.replays.add(row.matchId);
      if (computedCamps === row.campsStacked) campsAcc.agreed++;
    }

    // stun_duration — same "stream present ⇒ 0 is a real answer" rule.
    if (row.stunDuration !== undefined && popFlags?.hasModifiers === true) {
      const computedStun = stunMap.get(key) ?? 0;
      stunAcc.denominator++;
      stunAcc.replays.add(row.matchId);
      const tolerance = Math.max(
        1,
        0.05 * Math.max(row.stunDuration, computedStun),
      );
      if (Math.abs(row.stunDuration - computedStun) <= tolerance)
        stunAcc.agreed++;
    }
  }

  return {
    reports: buildReports(netWorthAcc, campsAcc, stunAcc),
    unresolvedRosterJoins,
  };
}

function buildReports(
  netWorthAcc: PairAccumulator,
  campsAcc: PairAccumulator,
  stunAcc: PairAccumulator,
): TieReport[] {
  const netWorth = classifyTie(
    netWorthAcc.agreed,
    netWorthAcc.denominator,
    netWorthAcc.replays.size,
  );
  const camps = classifyTie(
    campsAcc.agreed,
    campsAcc.denominator,
    campsAcc.replays.size,
  );
  const stun = classifyTie(
    stunAcc.agreed,
    stunAcc.denominator,
    stunAcc.replays.size,
  );

  return [
    {
      claim: "net_worth_rank",
      bar: `${FROZEN_BAR}; computed side: the LAST known per-hero networth (by timeSeconds) across damage/heals/playerStats records, ranked descending WITHIN THE HERO'S OWN TEAM, 0-indexed (competition ranking, ties share a rank) — corrected from an initial global 1-10 ranking after a live sample showed every scoreboard netWorthRank value sits in 0-4 on BOTH teams; exact rank match required, no tolerance`,
      column:
        "damage.networth / heals.networth / playerStats.networth (per-hero, last-known-value), ranked per (match, team) via the scoreboard's own teamNumber, joined to the scoreboard's netWorthRank via matches.raw.players[].playerSlot->heroId",
      measured: `${num(netWorthAcc.agreed)}/${num(netWorthAcc.denominator)} pairs agree (${pct(netWorth.agreementRate)}), ${num(netWorthAcc.replays.size)} replays`,
      verdict: netWorth.verdict,
      agreed: netWorthAcc.agreed,
      denominator: netWorthAcc.denominator,
      replays: netWorthAcc.replays.size,
    },
    {
      claim: "camps_stacked",
      bar: `${FROZEN_BAR}; computed side: count of creepDeaths on an npc_dota_neutral_* target with a non-zero neutralCampType, attributed via attackerHeroId — a PROXY for "neutral-camp events credited to this player", NOT a verified camp-stack signal (Dota's stack mechanic is not itself a combat-log event); exact count match required, no tolerance`,
      column:
        "creepDeaths.neutralCampType (non-zero) + creepDeaths.target (npc_dota_neutral_* filter), attributed via attackerHeroId, joined to the scoreboard's campsStacked via matches.raw.players[].playerSlot->heroId",
      measured: `${num(campsAcc.agreed)}/${num(campsAcc.denominator)} pairs agree (${pct(camps.agreementRate)}), ${num(campsAcc.replays.size)} replays`,
      verdict: camps.verdict,
      agreed: campsAcc.agreed,
      denominator: campsAcc.denominator,
      replays: campsAcc.replays.size,
    },
    {
      claim: "stun_duration",
      bar: `${FROZEN_BAR}; computed side: sum of modifiers.stunDuration on event="add" only (excludes the -1 sentinel, per replayDerived.ts's own rule that nothing may treat it as a length), attributed via bearerHeroId — a DIFFERENT quantity from the scoreboard's own whole-match total per the name-collision clause, never assumed equal; tolerance 5% or 1 second, whichever is greater (the same magnitude-tolerance convention damageSemanticsProbe.ts's A2' referee already uses)`,
      column:
        'modifiers.stunDuration (event="add", excl. -1 sentinel), attributed via bearerHeroId, joined to the scoreboard\'s stunDuration via matches.raw.players[].playerSlot->heroId',
      measured: `${num(stunAcc.agreed)}/${num(stunAcc.denominator)} pairs agree within tolerance (${pct(stun.agreementRate)}), ${num(stunAcc.replays.size)} replays`,
      verdict: stun.verdict,
      agreed: stunAcc.agreed,
      denominator: stunAcc.denominator,
      replays: stunAcc.replays.size,
    },
  ];
}

async function main(): Promise<number> {
  const { values: cliArgs } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      json: { type: "boolean", default: false },
    },
  });
  const asJson = cliArgs.json === true;

  loadEnvFiles();
  const env = loadEnv(process.env);
  if (env.DATABASE_URL === undefined) {
    console.error("DATABASE_URL is not set — the banked rows live there");
    return 2;
  }
  const db = createDb(env.DATABASE_URL);
  try {
    const { reports, unresolvedRosterJoins } = await computeTies(db);

    if (asJson) {
      console.log(JSON.stringify({ verdicts: reports }, null, 2));
      return 0;
    }

    console.log("# The three frozen message-layer ties — 01.5-07\n");
    console.log(
      "pnpm probe:message-ties, 0 vendor calls. Reads matchMetadataPlayers " +
        "(01.5-03/05) plus damage/heals/playerStats/creepDeaths/modifiers, " +
        "each via derivedStreamColumn, one stream at a time — never the " +
        "composed payload.\n",
    );
    console.log(
      `Scoreboard rows that could not be joined to a hero id via ` +
        `matches.raw.players[]: ${num(unresolvedRosterJoins)} (excluded ` +
        `from every tie's denominator — no identity, no pair).\n`,
    );
    console.log("| claim | verdict | agreed/denominator | replays | bar |");
    console.log("| --- | --- | --- | --- | --- |");
    for (const r of reports) {
      console.log(
        `| ${r.claim} | ${r.verdict} | ${num(r.agreed)}/${num(r.denominator)} | ${num(r.replays)} | ${r.bar} |`,
      );
    }
    console.log();
    for (const r of reports) {
      console.log(`## ${r.claim}\n`);
      console.log(`- bar: ${r.bar}`);
      console.log(`- column: ${r.column}`);
      console.log(`- measured: ${r.measured}`);
      console.log(`- verdict: **${r.verdict}**\n`);
    }
    return 0;
  } finally {
    await db.$client.end();
  }
}

const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  const code = await main();
  process.exit(code);
}
