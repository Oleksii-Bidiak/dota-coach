import { parseArgs } from "node:util";

import { sql } from "drizzle-orm";

import type { Match, MatchEpisodes, ParsedReplay } from "@dotacoach/core";
import { mapStratzMatch, mapStratzPlayback } from "@dotacoach/dota-client";

import {
  episodesForMatch,
  groupInvolved,
  surpriseFactor,
  CONTROL_UNION_WINDOW_SECONDS,
  CONTROL_WINDOW_SWEEP,
  SURPRISE_PRE_WINDOW_SECONDS,
  SURPRISE_WINDOW_SWEEP,
  EPISODE_BURST_GAP_SECONDS,
  EPISODE_BURST_CAP_SECONDS,
} from "../corpus/episodeFacts";
import {
  buildDisableIntervals,
  emptyPairingAudit,
  unionDisabledSecondsBefore,
} from "../corpus/disableIntervals";
import { ACTIVATABLE_ITEMS } from "../corpus/activatableItems";
import { createPostgresDerivedReplayReader } from "../corpus/derivedReplayReader";
import { readParsedReplay } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { matchEpisodeFacts } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:episodes -- --match <id>          # one match's episodes, factor by factor
 * pnpm probe:episodes -- --coverage            # per-factor coverage + window sweeps + reproduction lines
 * pnpm probe:episodes -- --coverage --write    # the same pass, banked into match_episode_facts
 * ```
 *
 * SPEC-0068 — the inspection door for episode facts, and the bank's only
 * writer. 0 vendor calls, structurally: no vendor client is constructed here.
 *
 * **Memory-safe by construction**: match ids first, then ONE payload at a
 * time — `probe:attribution` OOMed on the default heap by selecting every
 * `raw` in one query (BACKLOG, 2026-08-15), and damage-bearing rows carry
 * ~28,000 entries each.
 */

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    match: { type: "string" },
    coverage: { type: "boolean" },
    write: { type: "boolean" },
  },
});

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);
const replays = createPostgresDerivedReplayReader(db);

// --- shared assembly ---------------------------------------------------------

interface AssembledMatch {
  match: Pick<Match, "matchId" | "durationSeconds" | "players">;
  playback?: ReturnType<typeof mapStratzPlayback>;
  parsed?: ParsedReplay;
}

/** One match's extraction input from the three stores — or a named reason. */
async function assembleMatch(
  matchId: number,
): Promise<AssembledMatch | "no-cached-match" | "no-positions"> {
  const cached = await db.execute<{ raw: unknown }>(
    sql`select raw from matches where match_id = ${matchId} limit 1`,
  );
  const cachedRaw = cached[0]?.raw;
  if (cachedRaw === undefined) return "no-cached-match";
  const match = mapStratzMatch(cachedRaw);

  // Since SPEC-0085 (01.3-07) `match_replay_derived` carries one column per
  // stream plus `raw` for the residue; `getDerived` composes them back into
  // one payload (`derivedPayload()`) before `readParsedReplay` ever sees the
  // result — a bare `select raw` here would silently read a decomposed row
  // as no-positions (.planning/WINDOWS.md id 4, CR-01's already-logged twin
  // of the four sibling defects this same wave fixed).
  const derivedRaw = await replays.getDerived(matchId);
  const parsed =
    derivedRaw === undefined ? undefined : readParsedReplay(derivedRaw, match);

  let playback = parsed?.playback;
  if (playback === undefined) {
    const playbackRows = await db.execute<{ raw: unknown }>(
      sql`select raw from match_playback where match_id = ${matchId} limit 1`,
    );
    const playbackRaw = playbackRows[0]?.raw;
    if (playbackRaw !== undefined && playbackRaw !== null) {
      playback = mapStratzPlayback(playbackRaw);
    }
  }
  if (playback === undefined) return "no-positions";

  return {
    match,
    ...(playback === undefined ? {} : { playback }),
    ...(parsed === undefined ? {} : { parsed }),
  };
}

const pct = (part: number, whole: number): string =>
  whole === 0 ? "n/a" : `${((100 * part) / whole).toFixed(1)}%`;

// --- --match: one match, factor by factor ------------------------------------

async function printMatch(matchId: number): Promise<void> {
  const assembled = await assembleMatch(matchId);
  if (typeof assembled === "string") {
    console.log(`match ${matchId}: ${assembled}`);
    return;
  }
  const result = episodesForMatch({
    match: assembled.match,
    ...(assembled.playback === undefined
      ? {}
      : { playback: assembled.playback }),
    ...(assembled.parsed === undefined
      ? {}
      : { parsedReplay: assembled.parsed }),
    activatableItems: ACTIVATABLE_ITEMS,
  });
  if (result === undefined) {
    console.log(`match ${matchId}: no death anchors in any input`);
    return;
  }
  console.log(
    `match ${matchId} — ${result.episodes.length} episodes, deaths from ${result.deathSource}, version ${result.episodeVersion}\n`,
  );
  const mark = (present: unknown): string =>
    present === undefined ? "·" : "✓";
  console.log(
    "clock    victim slot ctl pos prs srp dmg itm prc res avl  killer / price / left / held",
  );
  for (const episode of result.episodes) {
    const clock = `${Math.floor(Math.abs(episode.clockSeconds) / 60)}:${String(
      Math.floor(Math.abs(episode.clockSeconds) % 60),
    ).padStart(2, "0")}`;
    const price =
      episode.price === undefined
        ? ""
        : `gold ${episode.price.goldLost ?? "—"} · down ${
            episode.price.downtimeSeconds?.toFixed(1) ?? "—"
          }s · ~${episode.price.unfarmedGoldEstimate ?? "—"} unfarmed`;
    // Fractions, never absolute points — the vocabulary's own unit, printed in
    // the unit a reader will quote.
    const left =
      episode.resources === undefined
        ? ""
        : ` · hp ${(episode.resources.healthFraction * 100).toFixed(0)}%` +
          ` mp ${(episode.resources.manaFraction * 100).toFixed(0)}%`;
    const held =
      episode.availability === undefined
        ? ""
        : ` · held ${episode.availability.options.length}` +
          ` (${episode.availability.onCooldownCount} on cd,` +
          ` ${episode.availability.unreadableCandidates} unreadable,` +
          ` ${episode.availability.abilityCandidatesExcluded} abilities excluded)`;
    console.log(
      `${(episode.preHorn ? "-" : " ") + clock}  h${String(episode.victimHeroId).padEnd(4)} ${String(
        episode.slot,
      ).padEnd(
        4,
      )} ${mark(episode.control)}   ${mark(episode.positioning)}   ${mark(
        episode.presence,
      )}   ${mark(episode.surprise)}   ${mark(episode.damage)}   ${mark(
        episode.items,
      )}   ${mark(episode.price)}   ${mark(episode.resources)}   ${mark(
        episode.availability,
      )}   ${
        episode.killer === undefined
          ? "—"
          : `${episode.killer.kind}${episode.killer.heroId === undefined ? "" : ` h${episode.killer.heroId}`}`
      }  ${price}${left}${held}`,
    );
  }
}

// --- --coverage: the banked population, one payload at a time ----------------

interface Coverage {
  attempted: number;
  noCachedMatch: number;
  noPositions: number;
  noAnchors: number;
  episoded: number;
  withParse: number;
  bySource: { derived: number; "cached-match": number };
  episodes: number;
  factorPresent: Record<string, number>;
  partial: number;
  corpsesRejected: number;
  corpsesRejectedForwardSubset: number;
  controlCovered: number;
  controlTail: number;
  controlSweepTail: Map<number, number>;
  surpriseCovered: number;
  surpriseVisible: number;
  surpriseSweep: Map<number, { covered: number; visible: number }>;
  goldLostPresent: number;
  phasePresent: number;
  downtimePresent: number;
  /** Availability, reported as counts rather than as one share: «no options»
   * and «options existed and could not be read» are different answers, and a
   * table that merged them would be the partial-availability problem wearing
   * a percentage. */
  availabilityOptions: number;
  availabilityOnCooldown: number;
  availabilityUnreadable: number;
  availabilityAbilityExcluded: number;
  availabilityEmpty: number;
  written: number;
}

const FACTOR_KEYS = [
  "control",
  "positioning",
  "presence",
  "surprise",
  "damage",
  "items",
  "price",
  // Phase 1.1 — the two entity-state factors. Their share is EXPECTED to be
  // small: they exist only on matches re-parsed by a parser that reads entity
  // state, which is forward-only (ADR-0013) rather than a defect.
  "resources",
  "availability",
] as const;

async function runCoverage(write: boolean): Promise<void> {
  // Ids only — the payloads follow one at a time.
  const idRows = await db.execute<{ id: string }>(
    sql`select match_id::text as id from match_replay_derived
        union
        select match_id::text as id from match_playback
        order by id`,
  );

  const coverage: Coverage = {
    attempted: 0,
    noCachedMatch: 0,
    noPositions: 0,
    noAnchors: 0,
    episoded: 0,
    withParse: 0,
    bySource: { derived: 0, "cached-match": 0 },
    episodes: 0,
    factorPresent: Object.fromEntries(FACTOR_KEYS.map((key) => [key, 0])),
    partial: 0,
    corpsesRejected: 0,
    corpsesRejectedForwardSubset: 0,
    controlCovered: 0,
    controlTail: 0,
    controlSweepTail: new Map(CONTROL_WINDOW_SWEEP.map((w) => [w, 0])),
    surpriseCovered: 0,
    surpriseVisible: 0,
    surpriseSweep: new Map(
      SURPRISE_WINDOW_SWEEP.map((w) => [w, { covered: 0, visible: 0 }]),
    ),
    goldLostPresent: 0,
    phasePresent: 0,
    downtimePresent: 0,
    availabilityOptions: 0,
    availabilityOnCooldown: 0,
    availabilityUnreadable: 0,
    availabilityAbilityExcluded: 0,
    availabilityEmpty: 0,
    written: 0,
  };

  for (const row of idRows) {
    const matchId = Number(row.id);
    coverage.attempted += 1;
    let assembled: AssembledMatch | "no-cached-match" | "no-positions";
    try {
      assembled = await assembleMatch(matchId);
    } catch (error) {
      // A malformed row is a named failure, never a silent skip.
      console.error(`match ${matchId}: ${String(error)}`);
      continue;
    }
    if (assembled === "no-cached-match") {
      coverage.noCachedMatch += 1;
      continue;
    }
    if (assembled === "no-positions") {
      coverage.noPositions += 1;
      continue;
    }
    const result = episodesForMatch({
      match: assembled.match,
      ...(assembled.playback === undefined
        ? {}
        : { playback: assembled.playback }),
      ...(assembled.parsed === undefined
        ? {}
        : { parsedReplay: assembled.parsed }),
      activatableItems: ACTIVATABLE_ITEMS,
    });
    if (result === undefined) {
      coverage.noAnchors += 1;
      continue;
    }
    coverage.episoded += 1;
    if (assembled.parsed !== undefined) coverage.withParse += 1;
    coverage.bySource[result.deathSource] += 1;
    accumulate(coverage, result, assembled);

    if (write) {
      await db
        .insert(matchEpisodeFacts)
        .values({
          matchId,
          raw: result,
          episodeVersion: result.episodeVersion,
        })
        .onConflictDoUpdate({
          target: matchEpisodeFacts.matchId,
          set: {
            raw: result,
            episodeVersion: result.episodeVersion,
            computedAt: new Date(),
          },
        });
      coverage.written += 1;
    }
  }

  printCoverage(coverage, write);
}

function accumulate(
  coverage: Coverage,
  result: MatchEpisodes,
  assembled: AssembledMatch,
): void {
  const modifiers = assembled.parsed?.modifiers;
  const damage = assembled.parsed?.damage;
  const hasForward = modifiers !== undefined && damage !== undefined;

  // The sweep passes re-anchor with the SAME imported helpers — a different
  // window through the same code path, never a second implementation
  // (the goldLostAlignment sweep rule).
  const disables =
    modifiers === undefined
      ? undefined
      : buildDisableIntervals(modifiers, emptyPairingAudit());
  const involved = groupInvolved(damage, modifiers);

  for (const episode of result.episodes) {
    coverage.episodes += 1;
    if (episode.partial) coverage.partial += 1;
    for (const key of FACTOR_KEYS) {
      if (episode[key] !== undefined) {
        coverage.factorPresent[key] = (coverage.factorPresent[key] ?? 0) + 1;
      }
    }
    if (episode.presence !== undefined) {
      coverage.corpsesRejected += episode.presence.enemyCorpsesRejected;
      if (hasForward) {
        coverage.corpsesRejectedForwardSubset +=
          episode.presence.enemyCorpsesRejected;
      }
    }
    if (episode.control !== undefined) {
      coverage.controlCovered += 1;
      // SPEC-0049's tail edge, strict (`isTailDeath` semantics): the
      // reproduction line the spec's bar reads.
      if (episode.control.unionDisabledSeconds > 5 + 1e-6) {
        coverage.controlTail += 1;
      }
      const intervals = disables?.get(episode.victimHeroId) ?? [];
      for (const window of CONTROL_WINDOW_SWEEP) {
        const union = unionDisabledSecondsBefore(
          intervals,
          episode.timeSeconds,
          window,
        );
        if (union > 5 + 1e-6) {
          coverage.controlSweepTail.set(
            window,
            (coverage.controlSweepTail.get(window) ?? 0) + 1,
          );
        }
      }
    }
    if (episode.surprise !== undefined) {
      coverage.surpriseCovered += 1;
      if (episode.surprise.visibleToEnemy) coverage.surpriseVisible += 1;
    }
    if (episode.damage !== undefined && involved !== undefined) {
      for (const window of SURPRISE_WINDOW_SWEEP) {
        const swept = surpriseFactor(
          involved.get(episode.victimHeroId) ?? [],
          // The victim's side is recoverable from the input roster; presence in
          // the sweep only needs the flag disjunction, so reuse the episode's
          // banked reading when the window is the voting one.
          isRadiantOf(assembled.match, episode.victimHeroId),
          episode.damage.burstStartSeconds,
          window,
        );
        if (swept !== undefined) {
          const cell = coverage.surpriseSweep.get(window);
          if (cell !== undefined) {
            cell.covered += 1;
            if (swept.visibleToEnemy) cell.visible += 1;
          }
        }
      }
    }
    if (episode.price?.goldLost !== undefined) coverage.goldLostPresent += 1;
    if (episode.phase !== undefined) coverage.phasePresent += 1;
    if (episode.price?.downtimeSeconds !== undefined) {
      coverage.downtimePresent += 1;
    }
    if (episode.availability !== undefined) {
      coverage.availabilityOptions += episode.availability.options.length;
      coverage.availabilityOnCooldown += episode.availability.onCooldownCount;
      coverage.availabilityUnreadable +=
        episode.availability.unreadableCandidates;
      coverage.availabilityAbilityExcluded +=
        episode.availability.abilityCandidatesExcluded;
      if (episode.availability.options.length === 0) {
        coverage.availabilityEmpty += 1;
      }
    }
  }
}

function isRadiantOf(match: Pick<Match, "players">, heroId: number): boolean {
  return (
    match.players.find((player) => player.heroId === heroId)?.isRadiant === true
  );
}

function printCoverage(coverage: Coverage, write: boolean): void {
  console.log(
    `${coverage.attempted} matches attempted (derived ∪ playback), 0 vendor calls`,
  );
  console.log(
    `  episoded ${coverage.episoded} (with own parse ${coverage.withParse}) · ` +
      `no cached match ${coverage.noCachedMatch} · no positions ${coverage.noPositions} · no anchors ${coverage.noAnchors}`,
  );
  console.log(
    `  death anchors: derived ${coverage.bySource.derived} · cached-match ${coverage.bySource["cached-match"]}`,
  );
  console.log(
    `\n${coverage.episodes} episodes; partial ${pct(coverage.partial, coverage.episodes)}`,
  );
  // Every factor as `n/denominator (pct)`. The denominator is printed rather
  // than implied because a share alone cannot be checked, and because the two
  // Phase 1.1 factors are expected to be a small share of a large denominator
  // — the shape a bare percentage makes look like a defect.
  console.log("per-factor presence (present/episodes):");
  for (const key of FACTOR_KEYS) {
    const present = coverage.factorPresent[key] ?? 0;
    console.log(
      `  ${key.padEnd(12)} ${`${present}/${coverage.episodes}`.padStart(14)}  (${pct(
        present,
        coverage.episodes,
      )})`,
    );
  }

  console.log(
    `\ncorpse rejections (SPEC-0057's alive test): ${coverage.corpsesRejected} total · ` +
      `${coverage.corpsesRejectedForwardSubset} on the forward-covered subset\n` +
      `  reproduction reference: SPEC-0057 recorded 369 over its 192-match / 16,304-death population.\n` +
      `  Verified 2026-08-15: the forward subset nets to EXACTLY 369 once matches acquired after that\n` +
      `  spec's run are subtracted (381 − 12 on 4 fresh matches) — re-verify the same way after any wave.`,
  );

  console.log(
    `\ncontrol (window ${CONTROL_UNION_WINDOW_SECONDS} s): covered ${coverage.controlCovered} · ` +
      `tail (union > 5 s) ${pct(coverage.controlTail, coverage.controlCovered)}\n` +
      `  reproduction references: SPEC-0049's 9.6% is 142/1,474 on the ORIGINAL 16 matches; on the\n` +
      `  192-match population SPEC-0057's bracket table pools to ~11% — THAT is the comparable figure.\n` +
      `  window sweep (tail share by union window):`,
  );
  for (const window of CONTROL_WINDOW_SWEEP) {
    console.log(
      `    ${String(window).padStart(2)} s → ${pct(
        coverage.controlSweepTail.get(window) ?? 0,
        coverage.controlCovered,
      )}`,
    );
  }

  console.log(
    `\nsurprise (pre-window ${SURPRISE_PRE_WINDOW_SECONDS} s before a ${EPISODE_BURST_GAP_SECONDS}/${EPISODE_BURST_CAP_SECONDS} s burst): ` +
      `covered ${coverage.surpriseCovered} · visible ${pct(coverage.surpriseVisible, coverage.surpriseCovered)}\n` +
      `  pre-window sweep (coverage → visible share):`,
  );
  for (const window of SURPRISE_WINDOW_SWEEP) {
    const cell = coverage.surpriseSweep.get(window);
    console.log(
      `    ${String(window).padStart(2)} s → ${cell?.covered ?? 0} covered, ${pct(
        cell?.visible ?? 0,
        cell?.covered ?? 0,
      )} visible`,
    );
  }

  console.log(
    `\nprice: gold-lost paired on ${coverage.goldLostPresent} episodes · downtime measured on ${coverage.downtimePresent}`,
  );
  console.log(
    `phase (SPEC-0069 spikes): present on ${coverage.phasePresent} episodes — grows with the spike table`,
  );

  const availabilityCovered = coverage.factorPresent["availability"] ?? 0;
  console.log(
    `\nresources / availability (Phase 1.1 entity-state factors):\n` +
      `  resources    ${coverage.factorPresent["resources"] ?? 0}/${coverage.episodes} (${pct(
        coverage.factorPresent["resources"] ?? 0,
        coverage.episodes,
      )})\n` +
      `  availability ${availabilityCovered}/${coverage.episodes} (${pct(
        availabilityCovered,
        coverage.episodes,
      )})\n` +
      `  on the covered episodes: ${coverage.availabilityOptions} options, of which ` +
      `${coverage.availabilityOnCooldown} still on cooldown (${pct(
        coverage.availabilityOnCooldown,
        coverage.availabilityOptions,
      )})\n` +
      `  dropped candidates: ${coverage.availabilityUnreadable} unreadable · ` +
      `${coverage.availabilityAbilityExcluded} ability slots excluded (ownership UNFALSIFIED)\n` +
      `  episodes with an EMPTY option list: ${coverage.availabilityEmpty} — «held nothing readable»,\n` +
      `  which is a different answer from the ${coverage.episodes - availabilityCovered} episodes with no factor at all.\n` +
      `  A SMALL share here is the expected shape: both streams exist only on matches parsed by a\n` +
      `  parser that reads entity state, and replay acquisition is forward-only (ADR-0013).`,
  );
  if (write) {
    console.log(
      `\nbanked: ${coverage.written} rows upserted into match_episode_facts`,
    );
  } else {
    console.log(`\nread-only pass — nothing written (add --write to bank)`);
  }
}

// --- entry -------------------------------------------------------------------

try {
  if (args.values.match !== undefined) {
    await printMatch(Number(args.values.match));
  } else if (args.values.coverage === true) {
    await runCoverage(args.values.write === true);
  } else {
    console.log(
      "usage: pnpm probe:episodes -- --match <id> | --coverage [--write]",
    );
  }
} finally {
  await db.$client.end();
}
