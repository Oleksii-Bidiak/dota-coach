import { sql } from "drizzle-orm";

import { mapStratzMatch } from "@dotacoach/dota-client";
import {
  BRACKETS,
  bracketPairKey,
  bracketPairLabel,
  type Bracket,
  type PlayerPlayback,
} from "@dotacoach/core";

import {
  buildDisableIntervals,
  disableActiveWithin,
  disableBeganWithin,
  emptyPairingAudit,
  unionDisabledSecondsBefore,
  type PairingAudit,
} from "../corpus/disableIntervals";
import {
  CROWD_BUCKETS,
  coPresentByRadius,
  coPresentByRegion,
  emptyCrowdDistribution,
  freshSampleAt,
  isTailDeath,
  livingSampleAt,
  PROXIMITY_RADIUS_UNITS,
  recordCrowd,
  sharesOf,
  SOLO_CATCH_MIN_SOLO_SHARE,
  TAIL_MIN_SECONDS,
  TEAMFIGHT_MAX_SOLO_SHARE,
  TEAMFIGHT_MIN_THREE_PLUS_SHARE,
  verdictOf,
  type CrowdBucket,
  type CrowdDistribution,
  type FreshSample,
} from "../corpus/disableCrowd";
import {
  readDerivedHeroDeaths,
  readDerivedModifiers,
  readDerivedPlayback,
} from "../corpus/readDerivedPlayback";
import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createDb } from "../db";
import { derivedPayload, rawResidueColumn } from "../db/derivedPayload";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:disable-crowd
 * ```
 *
 * SPEC-0057 — **the 9.6% disable tail against the big-fight confound.**
 * 0 vendor calls, banked parses only.
 *
 * SPEC-0049 measured that 9.6% of deaths carry ≥5 s of union disable in their
 * final 10 s and wrote down the debt it did not pay: «the confound "5–10 s of
 * disable just means a big teamfight" is NOT measured here». A chain of
 * control from three heroes measures the ENEMY TEAM's coordination and the
 * draft's disable weight, not the victim's mistake, and a detector on the
 * uncontrolled tail would blame players for being focused — the confidently
 * wrong counterfactual `analysis-quality.md` exists to prevent.
 *
 * **This probe buys the verdict, not a detector.** §Scope forbids shipping
 * anything from these numbers regardless of what they say; outcome (ii) of §D
 * licenses a FOLLOW-UP spec and nothing else. No insight id, no i18n key,
 * nothing under `packages/core/src/analysis`.
 *
 * **Two populations, and which one does what was a founder decision
 * (2026-08-13): control on 16, measurement on 192.** SPEC-0049 ran on the 16
 * matches banked before the SPEC-0052 wave; the wave took the modifier stream
 * to 192. So the run reprints SPEC-0049's own denominators FIRST — «the
 * control that must match before anything NEW is claimed», acceptance
 * criterion 1 — and then measures §B and §C over all 192, which is what lets
 * both stand on one denominator (§A.1: «a changed denominator is a changed
 * question») and what makes §C's per-band read possible at all (§A.3).
 */

/**
 * The SPEC-0052 coverage wave landed 2026-08-12 and took the modifier stream
 * from 16 matches to 192; SPEC-0049 measured on 2026-08-11. A derived row
 * banked before this instant is therefore one SPEC-0049 saw.
 *
 * It is a population RULE rather than a list of ids, and the control below is
 * what proves it selected the right rows: if a re-parse ever disturbs
 * `fetched_at`, the reprint fails and the run stops instead of quietly
 * measuring a different corpus.
 */
const SPEC_0049_CUTOFF = "2026-08-12T00:00:00Z";

/**
 * SPEC-0049 §A.1's published facts, which this run may not re-derive. Any of
 * them failing to reproduce stops the run before a new number is printed.
 */
const SPEC_0049_DEATHS = 1474;
const SPEC_0049_TAIL_PERCENT = 9.6;
const SPEC_0049_ACTIVE_AT_5_PERCENT = 75.4;
/** SPEC-0049 §B.1 and §B.2, every published row — all of them are checked. */
const SPEC_0049_BEGAN_PERCENT = new Map([
  [3, 56.7],
  [5, 69.7],
  [10, 81.2],
]);
const SPEC_0049_ACTIVE_PERCENT = new Map([
  [3, 70.4],
  [5, 75.4],
  [10, 83.0],
]);
/** Percentage points a reprint may drift and still count as reproduced. */
const CONTROL_TOLERANCE = 0.05;

/** SPEC-0049 §B.3's window: the final seconds a death's disables are read over. */
const DISABLED_SECONDS_WINDOW = 10;

/** The windows rule (`analysis-quality.md`): a cell thinner than this is
 * flagged rather than quietly compared. */
const MIN_BAND_MATCHES = 15;

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);

const pct = (n: number, of: number): string =>
  of === 0 ? "—" : `${((n / of) * 100).toFixed(1)}%`;
const share = (n: number, of: number): number => (of === 0 ? 0 : n / of);
const quantile = (values: number[], at: number): number => {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[
    Math.min(sorted.length - 1, Math.floor(at * (sorted.length - 1)))
  ]!;
};
const seconds = (value: number): string =>
  Number.isNaN(value) ? "—" : `${value.toFixed(1)}s`;

/** One hero death, reduced to what §B/§C/§D read. */
interface DeathRecord {
  isReference: boolean;
  /** Bracket PAIR of the match; absent when the lobby was uncalibrated. */
  band?: Bracket;
  unionSeconds: number;
  /** Absent ⇒ this death is excluded from the crowd tables, see `excluded`. */
  regionCoPresent?: number;
  radiusCoPresent?: number;
  excluded?: "victim-sample" | "enemy-stream";
  /** Enemies alive AND sampled at the death — the crowd's own denominator. */
  enemiesSampled: number;
}

// Since SPEC-0085 (01.3-07) a decomposed row's modifiers may live in its own
// column rather than in `raw` — either shape counts as present.
const modifiersRawColumn = rawResidueColumn();
const rows = await db.execute<{ match_id: string; is_reference: boolean }>(
  sql`select match_id::text,
             (fetched_at < ${SPEC_0049_CUTOFF}::timestamptz) as is_reference
        from match_replay_derived
       where (jsonb_exists(${modifiersRawColumn}, 'modifiers') OR modifiers IS NOT NULL)
       order by match_id`,
);

const referenceIds = rows
  .filter((row) => row.is_reference)
  .map((row) => row.match_id);
console.log(
  `${rows.length} banked match(es) carry the modifier stream; ` +
    `${referenceIds.length} of them predate the SPEC-0052 wave and are the ` +
    `SPEC-0049 reference population.`,
);
console.log(`reference ids: ${referenceIds.join(", ")}\n`);

const deaths: DeathRecord[] = [];
const referenceAudit = emptyPairingAudit();
const corpusAudit = emptyPairingAudit();
/** The §B.1/§B.2 control counters, reference population only. */
const beganWithin = new Map<number, number>();
const activeWithin = new Map<number, number>();
const CONTROL_WINDOWS = [3, 5, 10];
for (const window of CONTROL_WINDOWS) {
  beganWithin.set(window, 0);
  activeWithin.set(window, 0);
}
const bandOfMatch = new Map<number, Bracket | undefined>();
let skippedUncached = 0;
let skippedNoDeaths = 0;
let positionSamples = 0;
let positionSamplesOnWholeSecond = 0;
/** Enemy-slots saved from being counted as co-present while already dead. */
let corpsesRejected = 0;

const mergeAudit = (target: PairingAudit, source: PairingAudit): void => {
  target.matched += source.matched;
  target.openEnded += source.openEnded;
  target.orphanRemoves += source.orphanRemoves;
  target.missingElapsed += source.missingElapsed;
  target.stackEntries += source.stackEntries;
  target.residuals.push(...source.residuals);
};

for (const row of rows) {
  const matchId = Number(row.match_id);
  const cached = await cache.getMatch(matchId);
  if (cached === undefined || cached === null) {
    skippedUncached += 1;
    continue;
  }
  const match = mapStratzMatch(cached);

  // The damage stream is by far the largest key of the row and nothing here
  // reads it, so it is dropped in SQL. A cost choice, and safe only because
  // the three readers below are called directly: no code in this file can
  // mistake «not selected» for «not banked». Since SPEC-0085 (01.3-07) the
  // payload is composed from its per-stream columns first (`derivedPayload()`)
  // so a decomposed row's modifiers/heroDeaths/positions are visible here at
  // all — `raw` alone no longer carries them.
  const derived = await db.execute<{ raw: unknown }>(
    sql`select (${derivedPayload()} - 'damage') as raw
          from match_replay_derived
         where match_id = ${matchId}`,
  );
  const raw = derived[0]?.raw;
  if (raw === undefined) {
    skippedUncached += 1;
    continue;
  }

  const modifiers = readDerivedModifiers(raw, matchId);
  const heroDeaths = readDerivedHeroDeaths(raw, matchId);
  if (modifiers === undefined || heroDeaths === undefined) {
    skippedNoDeaths += 1;
    continue;
  }
  const playback = readDerivedPlayback(raw, match);

  const band =
    match.bracket === undefined ? undefined : bracketPairKey(match.bracket);
  bandOfMatch.set(matchId, band);

  const positionsOf = new Map<number, PlayerPlayback["positions"]>();
  for (const player of playback.players) {
    positionsOf.set(player.heroId, player.positions);
    for (const sample of player.positions ?? []) {
      positionSamples += 1;
      if (Number.isInteger(sample.timeSeconds)) {
        positionSamplesOnWholeSecond += 1;
      }
    }
  }
  const sideOf = new Map(
    match.players.map((player) => [player.heroId, player.isRadiant]),
  );
  // Every hero's own deaths, so «alive at this instant» is answered from the
  // stream that knows rather than inferred from a sample's age.
  const deathTimesOf = new Map<number, number[]>();
  for (const death of heroDeaths) {
    const times = deathTimesOf.get(death.victimHeroId) ?? [];
    times.push(death.timeSeconds);
    deathTimesOf.set(death.victimHeroId, times);
  }

  const matchAudit = emptyPairingAudit();
  const disablesByBearer = buildDisableIntervals(modifiers, matchAudit);
  mergeAudit(corpusAudit, matchAudit);
  if (row.is_reference) mergeAudit(referenceAudit, matchAudit);

  for (const death of heroDeaths) {
    const at = death.timeSeconds;
    const victim = death.victimHeroId;
    const disables = disablesByBearer.get(victim) ?? [];

    if (row.is_reference) {
      for (const window of CONTROL_WINDOWS) {
        if (disableBeganWithin(disables, at, window)) {
          beganWithin.set(window, (beganWithin.get(window) ?? 0) + 1);
        }
        if (disableActiveWithin(disables, at, window)) {
          activeWithin.set(window, (activeWithin.get(window) ?? 0) + 1);
        }
      }
    }

    const record: DeathRecord = {
      isReference: row.is_reference,
      ...(band === undefined ? {} : { band }),
      unionSeconds: unionDisabledSecondsBefore(
        disables,
        at,
        DISABLED_SECONDS_WINDOW,
      ),
      enemiesSampled: 0,
    };

    // §B. The victim's own side decides who the enemies are; a hero the cached
    // roster does not know cannot have enemies resolved and is excluded.
    const victimIsRadiant = sideOf.get(victim);
    // The victim's own death is AT `at`, and `livingSampleAt` only disqualifies
    // a death strictly before it — so this is the victim's position an instant
    // before they died, not a hole.
    const victimAt = livingSampleAt(
      positionsOf.get(victim),
      deathTimesOf.get(victim),
      at,
    );
    if (victimIsRadiant === undefined || victimAt === undefined) {
      record.excluded = "victim-sample";
      deaths.push(record);
      continue;
    }

    const enemyHeroIds = match.players
      .filter((player) => player.isRadiant !== victimIsRadiant)
      .map((player) => player.heroId);
    // Completeness (SPEC-0027, and the SPEC-0029 D3 precedent for
    // `nearestAllyMapShare`): a hero with NO stream at all makes the crowd
    // count a lower bound of an unknown amount, so the death is excluded and
    // counted rather than quietly under-counted. A hero WITH a stream and no
    // fresh sample is a different answer — they were dead, and correctly not
    // co-present.
    const missingStream = enemyHeroIds.some(
      (heroId) => positionsOf.get(heroId) === undefined,
    );
    if (missingStream) {
      record.excluded = "enemy-stream";
      deaths.push(record);
      continue;
    }

    const enemiesAt: FreshSample[] = [];
    for (const heroId of enemyHeroIds) {
      const sample = livingSampleAt(
        positionsOf.get(heroId),
        deathTimesOf.get(heroId),
        at,
      );
      if (sample !== undefined) enemiesAt.push(sample);
      // The size of the correction this rule makes, so it is a measured number
      // rather than a claim: an enemy whose sample is fresh but who had already
      // died is a CORPSE the co-presence count would otherwise have credited.
      else if (freshSampleAt(positionsOf.get(heroId), at) !== undefined) {
        corpsesRejected += 1;
      }
    }
    record.enemiesSampled = enemiesAt.length;
    record.regionCoPresent = coPresentByRegion(victimAt, enemiesAt);
    record.radiusCoPresent = coPresentByRadius(victimAt, enemiesAt);
    deaths.push(record);
  }
}

// ---------------------------------------------------------------------------
// The control — SPEC-0049's population, reprinted before anything new
// ---------------------------------------------------------------------------

const reference = deaths.filter((death) => death.isReference);
const referenceTail = reference.filter((death) =>
  isTailDeath(death.unionSeconds),
);
const referenceTailPercent =
  share(referenceTail.length, reference.length) * 100;
const referenceActive5 = activeWithin.get(5) ?? 0;
const referenceActive5Percent = share(referenceActive5, reference.length) * 100;

console.log("=== CONTROL — SPEC-0049's own population, reprinted first.");
console.log("Acceptance criterion 1: the control must match before anything");
console.log("NEW is claimed. A drift here means this run is measuring a");
console.log("different corpus, and no number below it may be quoted.\n");

const verdictLine = (
  label: string,
  measured: number,
  expected: number,
  format: (value: number) => string,
): { line: string; ok: boolean } => {
  const ok = Math.abs(measured - expected) <= CONTROL_TOLERANCE;
  return {
    ok,
    line: `  ${label.padEnd(34)} ${format(measured).padStart(8)}   ${
      ok
        ? `→ reproduces ${format(expected)}`
        : `→ DIFFERS, SPEC-0049 says ${format(expected)}`
    }`,
  };
};

const controlChecks = [
  verdictLine("hero deaths", reference.length, SPEC_0049_DEATHS, (value) =>
    String(value),
  ),
  verdictLine(
    `tail (>${TAIL_MIN_SECONDS}s union in ${DISABLED_SECONDS_WINDOW}s)`,
    referenceTailPercent,
    SPEC_0049_TAIL_PERCENT,
    (value) => `${value.toFixed(1)}%`,
  ),
  verdictLine(
    "a disable ACTIVE within 5s",
    referenceActive5Percent,
    SPEC_0049_ACTIVE_AT_5_PERCENT,
    (value) => `${value.toFixed(1)}%`,
  ),
  // Every window SPEC-0049 published, not just the one the spec's acceptance
  // sentence names. A control that prints six numbers and checks one is a
  // table that LOOKS verified: an edit could move the 3 s row and nothing
  // would stop the run (review, 2026-08-13).
  ...CONTROL_WINDOWS.flatMap((window) => [
    verdictLine(
      `began within ${window}s`,
      share(beganWithin.get(window) ?? 0, reference.length) * 100,
      SPEC_0049_BEGAN_PERCENT.get(window)!,
      (value) => `${value.toFixed(1)}%`,
    ),
    verdictLine(
      `active within ${window}s`,
      share(activeWithin.get(window) ?? 0, reference.length) * 100,
      SPEC_0049_ACTIVE_PERCENT.get(window)!,
      (value) => `${value.toFixed(1)}%`,
    ),
  ]),
];
for (const check of controlChecks) console.log(check.line);
console.log(
  `\n  the pairing, on the reference rows: ${referenceAudit.matched} intervals · ` +
    `${referenceAudit.openEnded} open-ended · ${referenceAudit.orphanRemoves} orphan removes · ` +
    `${referenceAudit.missingElapsed} missing elapsed · residual median ` +
    `${quantile(referenceAudit.residuals, 0.5).toFixed(3)}s p95 ${quantile(referenceAudit.residuals, 0.95).toFixed(3)}s`,
);

if (controlChecks.some((check) => !check.ok)) {
  console.error(
    `\nSTOP — the control did not reproduce. SPEC-0057 acceptance criterion 1:\n` +
      `«9.6% and 1,474 reprint or the run stops». Nothing new is printed.\n` +
      `The reference population selected by fetched_at < ${SPEC_0049_CUTOFF} is\n` +
      `${referenceIds.length} match(es), listed above — check whether a re-parse moved a row\n` +
      `into or out of it before reading anything else.`,
  );
  await db.$client.end();
  process.exit(1);
}

// ---------------------------------------------------------------------------
// The corpus the measurement runs on — the same control, widened
// ---------------------------------------------------------------------------

const corpusTail = deaths.filter((death) => isTailDeath(death.unionSeconds));
console.log(
  `\n=== the measurement population — all ${rows.length - skippedUncached - skippedNoDeaths} readable match(es)`,
);
console.log(
  `  hero deaths ${deaths.length} · tail ${corpusTail.length} ${pct(corpusTail.length, deaths.length)} ` +
    `(SPEC-0049's 16 matches read ${SPEC_0049_TAIL_PERCENT}%)`,
);
console.log(
  `  union disabled seconds: median ${seconds(
    quantile(
      deaths.map((d) => d.unionSeconds),
      0.5,
    ),
  )} · ` +
    `p90 ${seconds(
      quantile(
        deaths.map((d) => d.unionSeconds),
        0.9,
      ),
    )}`,
);
console.log(
  `  the pairing, corpus-wide: ${corpusAudit.matched} intervals · ${corpusAudit.openEnded} open-ended · ` +
    `${corpusAudit.orphanRemoves} orphan removes · ${corpusAudit.missingElapsed} missing elapsed · ` +
    `residual median ${quantile(corpusAudit.residuals, 0.5).toFixed(3)}s p95 ${quantile(corpusAudit.residuals, 0.95).toFixed(3)}s`,
);
console.log(
  `  skipped: ${skippedUncached} uncached/unreadable · ${skippedNoDeaths} without a hero-death stream`,
);
console.log(
  `  position samples on a whole second: ${pct(positionSamplesOnWholeSecond, positionSamples)} of ${positionSamples} ` +
    `— the 1 Hz grid the freshness rule assumes, measured rather than assumed`,
);

// ---------------------------------------------------------------------------
// §B — crowd at the death
// ---------------------------------------------------------------------------

const judged = deaths.filter((death) => death.excluded === undefined);
const excludedVictim = deaths.filter(
  (death) => death.excluded === "victim-sample",
).length;
const excludedEnemy = deaths.filter(
  (death) => death.excluded === "enemy-stream",
).length;

const distributions = {
  region: { tail: emptyCrowdDistribution(), rest: emptyCrowdDistribution() },
  radius: { tail: emptyCrowdDistribution(), rest: emptyCrowdDistribution() },
};
for (const death of judged) {
  const half = isTailDeath(death.unionSeconds) ? "tail" : "rest";
  recordCrowd(
    distributions.region[half],
    death.regionCoPresent!,
    death.unionSeconds,
  );
  recordCrowd(
    distributions.radius[half],
    death.radiusCoPresent!,
    death.unionSeconds,
  );
}

console.log(
  `\n=== §B crowd at the death — how many ENEMIES were with the victim`,
);
console.log(
  `judged ${judged.length} of ${deaths.length} deaths · excluded ${excludedVictim} with no fresh victim sample · ` +
    `${excludedEnemy} where an enemy hero has no position stream at all`,
);
console.log(
  `an enemy who HAS a stream but no sample at the death is not an exclusion — they were dead.`,
);
console.log(
  `enemy-slots rejected as CORPSES — sample still fresh, but the hero-death stream says\n` +
    `they had already died: ${corpsesRejected}. Freshness alone would have counted every one of\n` +
    `them as an enemy standing on the victim, and they cluster in exactly the multi-kill\n` +
    `fights this spec is about.`,
);
// Printed per half because it is the first thing a `0–1` cell must be read
// against: a victim cannot have three enemies on them if three were dead.
const aliveLine = (label: string, population: DeathRecord[]): string => {
  const alive = population.map((death) => death.enemiesSampled);
  const allFive = population.filter(
    (death) => death.enemiesSampled === 5,
  ).length;
  return (
    `  ${label.padEnd(9)} median ${quantile(alive, 0.5)} · p10 ${quantile(alive, 0.1)} · ` +
    `all five alive ${pct(allFive, population.length)}`
  );
};
console.log(`enemies alive AND sampled at the death:`);
console.log(
  aliveLine(
    "tail",
    judged.filter((death) => isTailDeath(death.unionSeconds)),
  ),
);
console.log(
  aliveLine(
    "non-tail",
    judged.filter((death) => !isTailDeath(death.unionSeconds)),
  ),
);

const printDistribution = (
  title: string,
  tail: CrowdDistribution,
  rest: CrowdDistribution,
): void => {
  console.log(`\n  ${title}`);
  console.log(
    `    bucket        tail (>${TAIL_MIN_SECONDS}s)              non-tail            tail disable-s (p50/p90)`,
  );
  for (const bucket of CROWD_BUCKETS) {
    const tailCount = tail.counts[bucket];
    const restCount = rest.counts[bucket];
    const tailSeconds = tail.disabledSeconds[bucket];
    console.log(
      `    ${bucket.padEnd(6)}   ${String(tailCount).padStart(6)} ${pct(tailCount, tail.total).padStart(7)}   ` +
        `${String(restCount).padStart(6)} ${pct(restCount, rest.total).padStart(7)}   ` +
        `${seconds(quantile(tailSeconds, 0.5))} / ${seconds(quantile(tailSeconds, 0.9))}`,
    );
  }
  console.log(
    `    total    ${String(tail.total).padStart(6)}            ${String(rest.total).padStart(6)}`,
  );
};

printDistribution(
  "PRIMARY — region co-presence (`regionAt`, shipped vocabulary, no new threshold)",
  distributions.region.tail,
  distributions.region.rest,
);
printDistribution(
  `SENSITIVITY — within ${PROXIMITY_RADIUS_UNITS} units. This is the proximity model SPEC-0030\n  MEASURED AND REJECTED for gifted-space (57.7% of its windows were the laning\n  assignment). It is printed to show whether the reading flips; it never votes.`,
  distributions.radius.tail,
  distributions.radius.rest,
);

// ---------------------------------------------------------------------------
// §C — the relative read
// ---------------------------------------------------------------------------

console.log(
  `\n=== §C tail share per rank band — does the tail shrink as bracket rises?`,
);
console.log(
  `band = the match's own bracket PAIR from STRATZ's lobby average. The replay's`,
);
console.log(
  `per-player rank tiers are NOT read: ADR-0019 gate 2 is closed until the founder`,
);
console.log(`opens it on a measured agreement.\n`);

const bandKeys: (Bracket | undefined)[] = [
  ...BRACKETS.filter((bracket) => bracketPairKey(bracket) === bracket),
  undefined,
];
console.log(
  `  band              matches  deaths   tail   share   median disable-s`,
);
let bandsWithData = 0;
for (const band of bandKeys) {
  const bandDeaths = deaths.filter((death) => death.band === band);
  const matchesInBand = [...bandOfMatch.entries()].filter(
    ([, value]) => value === band,
  ).length;
  if (bandDeaths.length === 0 && matchesInBand === 0) continue;
  bandsWithData += 1;
  const tail = bandDeaths.filter((death) => isTailDeath(death.unionSeconds));
  const thin =
    matchesInBand < MIN_BAND_MATCHES ? "  ⚠ under the windows rule" : "";
  console.log(
    `  ${(band === undefined ? "no bracket" : bracketPairLabel(band)).padEnd(16)} ` +
      `${String(matchesInBand).padStart(7)} ${String(bandDeaths.length).padStart(7)} ` +
      `${String(tail.length).padStart(6)} ${pct(tail.length, bandDeaths.length).padStart(7)}  ` +
      `${seconds(
        quantile(
          bandDeaths.map((d) => d.unionSeconds),
          0.5,
        ),
      ).padStart(8)}${thin}`,
  );
}
if (bandsWithData < 2) {
  console.log(
    `\n  §C is UNANSWERABLE on this corpus: it holds ${bandsWithData} band(s), and a` +
      `\n  comparison needs at least two. Recorded as measured, not re-scoped.`,
  );
}

// ---------------------------------------------------------------------------
// §D — the verdict, against thresholds pre-registered before these numbers
// ---------------------------------------------------------------------------

const tailShares = sharesOf(distributions.region.tail);
const verdict = verdictOf(tailShares);
const bucketShare = (bucket: CrowdBucket): string =>
  pct(
    distributions.region.tail.counts[bucket],
    distributions.region.tail.total,
  );

console.log(
  `\n=== §D the verdict — pre-registered before any of these numbers existed`,
);
console.log(
  `  decided on the PRIMARY (region) measure over ${distributions.region.tail.total} judged tail deaths:`,
);
console.log(
  `    3+ co-present  ${bucketShare("3+").padStart(7)}   rule (i) needs ≥${(TEAMFIGHT_MIN_THREE_PLUS_SHARE * 100).toFixed(0)}%`,
);
console.log(
  `    0–1 co-present ${bucketShare("0–1").padStart(7)}   rule (i) needs <${(TEAMFIGHT_MAX_SOLO_SHARE * 100).toFixed(0)}%, rule (ii) needs ≥${(SOLO_CATCH_MIN_SOLO_SHARE * 100).toFixed(0)}%`,
);
console.log("");
if (verdict === "teamfight") {
  console.log(
    `  (i) TEAMFIGHT VERDICT — the tail measures enemy coordination. No detector,\n` +
      `      ever, from this framing; EVENT-SOURCES and the SPEC-0049 report get the\n` +
      `      closure note.`,
  );
} else if (verdict === "solo-catch") {
  console.log(
    `  (ii) SOLO-CATCH CANDIDATE — «пійманий соло під повний ланцюг» exists as a\n` +
      `       population. A FOLLOW-UP spec may design a teaching source, bracket-\n` +
      `       relative, with its own gates. THIS spec still ships nothing.`,
  );
} else {
  console.log(
    `  (iii) NEITHER — «не розділилось». Named and numbered above, and left there:\n` +
      `        the middle ground is not massaged toward (i) or (ii).`,
  );
}

await db.$client.end();
process.exit(0);
