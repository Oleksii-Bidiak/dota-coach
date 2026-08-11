import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { sql } from "drizzle-orm";

import { mapStratzMatch } from "@dotacoach/dota-client";
import type {
  DerivedDamageEvent,
  DerivedModifierEvent,
  MechanicSnapshot,
} from "@dotacoach/core";

import { readParsedReplay } from "../corpus/readDerivedPlayback";
import { createPostgresDerivedReplayReader } from "../corpus/derivedReplayReader";
import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:death-state
 * ```
 *
 * SPEC-0045 §C, questions 1–3 and 7: **in what STATE did a hero die?** Over
 * every banked match that carries the modifier stream. 0 vendor calls.
 *
 * **The kill rule this serves is stated in the spec, before these numbers
 * existed:** if no state-at-death measure shows a mechanism, step 3 ships
 * NOTHING and the measurement is the deliverable. So this file is allowed to
 * come back empty, and an empty answer is the answer.
 *
 * It decides nothing on its own. It prints distributions; a detector spec is a
 * separate document that has to argue from them.
 *
 * **SPEC-0049 extends the same run, because the first version measured the
 * wrong quantity.** Its «was the victim disabled» test asks whether a
 * disabling modifier's `add` entry FALLS IN a window before the death — not
 * whether the disable was ACTIVE across it. A stun that began 8 s out and ran
 * through the window was never counted, so those shares are a lower bound of a
 * different number (review, 2026-08-11). This file now pairs each `add` with
 * its `remove`, takes the length off the wire (`modifierElapsedDuration`) and
 * prints how many SECONDS the victim was disabled across their final 10 s —
 * length rather than presence. The BKB control's 60/75/90 guess is replaced by
 * the cooldown Valve's own datafeed states (SPEC-0047: it is 95, i.e. none of
 * the three).
 *
 * The §C kill rule is unchanged and still pre-committed: a re-framed rate that
 * merely restates «you were in a fight» ships nothing, and SPEC-0049 §Scope
 * forbids a detector here regardless of what these numbers turn out to be.
 */

/**
 * How far back from a death counts as «the state you died in».
 *
 * NOT a calibrated threshold and it owes no fire rate yet — it is the probe's
 * measurement window, and the whole point of the run is to see which window a
 * detector could justify. The printout sweeps three of them for that reason.
 */
const WINDOWS_SECONDS = [3, 5, 10];

/**
 * What the SPEC-0045 §C report printed for «began in the window» on these same
 * banked rows.
 *
 * SPEC-0049 §B.1 makes reproducing them the instrument check: the interval
 * pairing below rebuilds the control from its OWN index, so a control that
 * drifts means the pairing is not measuring what it claims, and no new number
 * may be quoted (acceptance criterion 1). A legitimate way for it to drift is a
 * changed population — more banked matches, or a re-parse — which is why the
 * match and death counts print above it.
 */
const CONTROL_EXPECTED_PERCENT = new Map([
  [3, 56.7],
  [5, 69.7],
  [10, 81.2],
]);

/** SPEC-0049 §B.3: the window the disabled-seconds distribution is taken over. */
const DISABLED_SECONDS_WINDOW = 10;

/**
 * Inclusive upper bounds for §B.3, in seconds. `Infinity` exists for the SUM
 * column only: a union of intervals clipped to a 10 s window cannot exceed 10,
 * so a non-zero `>10 s` count is precisely the double-counting the union column
 * removes — printed rather than hidden.
 */
const SECOND_BUCKETS = [
  { label: "0 s", upTo: 0 },
  { label: "0–2 s", upTo: 2 },
  { label: "2–5 s", upTo: 5 },
  { label: "5–10 s", upTo: 10 },
  { label: ">10 s", upTo: Infinity },
];

/** Clipping is float arithmetic; 10.0000000001 belongs in `5–10 s`. */
const EPSILON = 1e-6;

const bucketOf = (seconds: number): number =>
  SECOND_BUCKETS.findIndex((bucket) => seconds <= bucket.upTo + EPSILON);

/** The wire's own typed flags — no name matching, no invented list. */
function disableKind(event: DerivedModifierEvent): string | undefined {
  if (event.stunDuration !== undefined && event.stunDuration > 0) return "stun";
  if (event.rootModifier === true) return "root";
  if (event.silenceModifier === true) return "silence";
  if (event.motionControllerModifier === true) return "motion";
  return undefined;
}

/** SPEC-0049 §A: one disable of one bearer, as an interval on the match clock. */
interface DisableInterval {
  kind: string;
  start: number;
  /**
   * Absent ⇒ **open-ended**: no `remove` for this `add` anywhere in the stream.
   * §A counts such a disable as running until the death, and the report states
   * how many there were rather than folding them in silently.
   */
  end?: number;
}

/**
 * Whether the add→remove join is trustworthy, in numbers.
 *
 * This exists because «we measured durations» and «we measured a join bug» print
 * identically. Every field here is reported; none of them is allowed to be
 * quietly zero.
 */
interface PairingAudit {
  matched: number;
  openEnded: number;
  /** Removes carrying a disable flag with no `add` queued — see the builder. */
  orphanRemoves: number;
  missingElapsed: number;
  stackEntries: number;
  /** `|start + elapsed − removeTime|`: the two readings of one interval's end. */
  residuals: number[];
}

/** `add` before `remove` at an equal timestamp, so an instant expiry pairs with
 * its own `add` rather than with the next one. */
const eventRank = (event: DerivedModifierEvent["event"]): number =>
  event === "add" ? 0 : event === "stack" ? 1 : 2;

/**
 * SPEC-0049 §A — pair each disabling `add` with its `remove` and take the length
 * from `modifierElapsedDuration`, which the wire sets on every remove entry.
 *
 * The instance key is `(bearerHeroId, modifier)` with a FIFO queue: the stream
 * carries no instance id, so two sources applying the same modifier to the same
 * hero are told apart by order alone. That choice is not asserted to be right —
 * `residuals` measures it, since a mis-paired remove puts `start + elapsed`
 * somewhere other than the remove's own timestamp.
 *
 * `audit` is accumulated across matches by the caller.
 */
function buildDisableIntervals(
  events: readonly DerivedModifierEvent[],
  audit: PairingAudit,
): Map<number, DisableInterval[]> {
  const byBearer = new Map<number, DisableInterval[]>();
  const pending = new Map<string, DisableInterval[]>();
  const ordered = [...events].sort(
    (a, b) =>
      a.timeSeconds - b.timeSeconds || eventRank(a.event) - eventRank(b.event),
  );

  for (const event of ordered) {
    // A `stack` entry re-ups a modifier without an add/remove pair; nothing here
    // consumes it, and the count says so out loud.
    if (event.event === "stack") {
      audit.stackEntries += 1;
      continue;
    }
    if (event.bearerHeroId === undefined) continue;
    const key = `${event.bearerHeroId}|${event.modifier}`;

    if (event.event === "add") {
      // The kind comes off the ADD entry: that is the one the existing filter
      // reads, which is what lets the control reproduce from this same index.
      const kind = disableKind(event);
      if (kind === undefined) continue;
      const interval: DisableInterval = { kind, start: event.timeSeconds };
      const bearerList = byBearer.get(event.bearerHeroId) ?? [];
      bearerList.push(interval);
      byBearer.set(event.bearerHeroId, bearerList);
      const queue = pending.get(key) ?? [];
      queue.push(interval);
      pending.set(key, queue);
      continue;
    }

    const interval = pending.get(key)?.shift();
    if (interval === undefined) {
      // **Most removes land here and it means nothing.** The overwhelming
      // majority of the stream is modifiers that are not disables at all — buffs,
      // auras, slows — whose `add` was never queued, so an unmatched remove is
      // usually a different modifier rather than a disable we lost. Only a remove
      // that itself carries a disable flag is evidence of one we failed to open,
      // and only that is counted. (Measured before this filter existed: 82,306
      // unmatched removes against 11 carrying a flag — a diagnostic that would
      // have read as a catastrophic join failure and was noise.)
      if (disableKind(event) !== undefined) audit.orphanRemoves += 1;
      continue;
    }
    const elapsed = event.modifierElapsedDuration;
    if (elapsed === undefined) {
      audit.missingElapsed += 1;
      interval.end = event.timeSeconds;
    } else {
      interval.end = interval.start + elapsed;
      audit.residuals.push(Math.abs(interval.end - event.timeSeconds));
    }
    audit.matched += 1;
  }

  for (const queue of pending.values()) audit.openEnded += queue.length;
  return byBearer;
}

/**
 * Union length of possibly-overlapping intervals.
 *
 * Stun and silence at the same moment are ONE second of being unable to act,
 * not two — and a sum of overlapping intervals can exceed the very window it
 * was clipped to, which is why §B.3 prints both columns and this is the bounded
 * one (founder decision, 2026-08-11).
 */
function unionLength(intervals: readonly [number, number][]): number {
  let total = 0;
  let cursor = -Infinity;
  for (const [start, stop] of [...intervals].sort((a, b) => a[0] - b[0])) {
    const from = Math.max(start, cursor);
    if (stop > from) total += stop - from;
    cursor = Math.max(cursor, stop);
  }
  return total;
}

/**
 * BKB's cooldown as Valve's own datafeed states it (SPEC-0047), replacing the
 * 60/75/90 spread the first run had to sweep because no verified source was in
 * reach.
 *
 * It is a game constant — `analysis-quality.md` category 2 — so the patch it was
 * read on is printed next to it. Absent ⇒ the caller prints `n/a` and drops the
 * row; a missing fact must never arrive as a silent 0.
 */
function loadBkbCooldown(): { seconds?: number; patch: string } {
  const snapshot = JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json"),
      "utf8",
    ),
  ) as MechanicSnapshot;
  const bkb = Object.values(snapshot.items).find(
    (item) => item.name === "item_black_king_bar",
  );
  return { seconds: bkb?.cooldowns?.[0], patch: snapshot.patch };
}

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);
const replays = createPostgresDerivedReplayReader(db);

const rows = await db.execute<{ match_id: string }>(
  sql`select match_id::text from match_replay_derived where raw ? 'modifiers'`,
);
console.log(`${rows.length} banked match(es) carry the modifier stream\n`);

const bkbCooldown = loadBkbCooldown();
const bkbCooldownSeconds = bkbCooldown.seconds;

let deaths = 0;
let deathsWithVictimDamage = 0;
const disabledAt = new Map<number, number>();
const activeAt = new Map<number, number>();
const kinds = new Map<string, number>();
let bkbOwnedAndUnused = 0;
let bkbOwned = 0;
let bkbOnCooldown = 0;
const damageInWindow: number[] = [];
const sourcesInWindow: number[] = [];

const pairing: PairingAudit = {
  matched: 0,
  openEnded: 0,
  orphanRemoves: 0,
  missingElapsed: 0,
  stackEntries: 0,
  residuals: [],
};
/** §B.3, both columns, keyed by `SECOND_BUCKETS` index. */
const unionBuckets = new Map<number, number>();
const sumBuckets = new Map<number, number>();
const unionSecondsPerDeath: number[] = [];
const sumSecondsPerDeath: number[] = [];
/** §A's two readings of «no remove before death», counted as DEATHS affected. */
let deathsWithOpenEndedDisable = 0;
let deathsWithDisableOutlivingThem = 0;

for (const window of WINDOWS_SECONDS) {
  disabledAt.set(window, 0);
  activeAt.set(window, 0);
}

for (const row of rows) {
  const matchId = Number(row.match_id);
  const cached = await cache.getMatch(matchId);
  if (cached === undefined || cached === null) continue;
  const match = mapStratzMatch(cached);
  const parsed = readParsedReplay(await replays.getDerived(matchId), match);
  if (parsed?.modifiers === undefined || parsed.heroDeaths === undefined)
    continue;

  // Indexed once per match: 40,000 events against 100 deaths is a scan per
  // death otherwise, and this loop already reads a whole corpus.
  const damageByVictim = new Map<number, DerivedDamageEvent[]>();
  for (const event of parsed.damage ?? []) {
    if (event.targetHeroId === undefined || event.targetIsSelf === true)
      continue;
    const list = damageByVictim.get(event.targetHeroId) ?? [];
    list.push(event);
    damageByVictim.set(event.targetHeroId, list);
  }
  // SPEC-0049 §A. The control below reads its «began in the window» rates off
  // THIS index too, rather than off a second pass over the `add` entries, so a
  // refactor that dropped or duplicated an `add` shows up as a drifting control.
  //
  // **That is all it proves, and the distinction matters** (review, 2026-08-11):
  // `byBearer` is filled at add-time, before any remove is matched, so the
  // control never exercises the pairing at all. What carries the pairing is the
  // residual `|start + elapsed − removeTime|` in the §A audit — a mis-paired
  // remove is exactly what blows that up. Nobody may cite the control's
  // reproduction as evidence the pairing is right.
  const disablesByBearer = buildDisableIntervals(parsed.modifiers, pairing);

  for (const death of parsed.heroDeaths) {
    deaths += 1;
    const victim = death.victimHeroId;
    const at = death.timeSeconds;

    const disables = disablesByBearer.get(victim) ?? [];

    for (const window of WINDOWS_SECONDS) {
      // The control: did a disable BEGIN in the window (SPEC-0045 §C's measure).
      const began = disables.some(
        (interval) => interval.start <= at && interval.start >= at - window,
      );
      if (began) disabledAt.set(window, (disabledAt.get(window) ?? 0) + 1);
      // SPEC-0049 §B.2: was one ACTIVE at any point in it — the upper measure
      // the review named. Open-ended runs to the death, per §A.
      const active = disables.some(
        (interval) =>
          interval.start <= at && (interval.end ?? Infinity) >= at - window,
      );
      if (active) activeAt.set(window, (activeAt.get(window) ?? 0) + 1);
    }
    for (const interval of disables) {
      if (interval.start > at || interval.start < at - 5) continue;
      kinds.set(interval.kind, (kinds.get(interval.kind) ?? 0) + 1);
    }

    // SPEC-0049 §B.3: how LONG, not whether. Every interval clipped to the final
    // window; the union is what «unable to act» means, the sum is the same
    // material without overlap removal (founder decision — both columns print).
    const clipped: [number, number][] = [];
    let openEndedHere = false;
    let outlivedHere = false;
    for (const interval of disables) {
      if (interval.start > at) continue;
      const start = Math.max(interval.start, at - DISABLED_SECONDS_WINDOW);
      const stop = Math.min(interval.end ?? at, at);
      if (stop <= start) continue;
      clipped.push([start, stop]);
      if (interval.end === undefined) openEndedHere = true;
      else if (interval.end > at) outlivedHere = true;
    }
    if (openEndedHere) deathsWithOpenEndedDisable += 1;
    if (outlivedHere) deathsWithDisableOutlivingThem += 1;
    const unionSeconds = unionLength(clipped);
    const sumSeconds = clipped.reduce((total, [a, b]) => total + (b - a), 0);
    unionSecondsPerDeath.push(unionSeconds);
    sumSecondsPerDeath.push(sumSeconds);
    const unionBucket = bucketOf(unionSeconds);
    const sumBucket = bucketOf(sumSeconds);
    unionBuckets.set(unionBucket, (unionBuckets.get(unionBucket) ?? 0) + 1);
    sumBuckets.set(sumBucket, (sumBuckets.get(sumBucket) ?? 0) + 1);

    const incoming = (damageByVictim.get(victim) ?? []).filter(
      (event) => event.timeSeconds <= at && event.timeSeconds >= at - 5,
    );
    if (incoming.length > 0) {
      deathsWithVictimDamage += 1;
      damageInWindow.push(incoming.reduce((sum, e) => sum + e.value, 0));
      sourcesInWindow.push(
        new Set(incoming.map((e) => e.attackerHeroId ?? -1)).size,
      );
    }

    // §C question 7: the ITEM half, which is what would make step 3 an
    // item-based source. Possession is `bought before the death`, and the pair
    // SPEC-0044 exists for is what makes «and did not use it» answerable.
    const boughtBkb = (parsed.itemPurchases ?? []).some(
      (purchase) =>
        purchase.buyerHeroId === victim &&
        purchase.item === "item_black_king_bar" &&
        purchase.timeSeconds < at,
    );
    if (boughtBkb) {
      bkbOwned += 1;
      const uses = (parsed.itemUses ?? []).filter(
        (use) =>
          use.userHeroId === victim && use.item === "item_black_king_bar",
      );
      const usedRecently = uses.some(
        (use) => use.timeSeconds <= at && use.timeSeconds >= at - 10,
      );
      if (!usedRecently) {
        bkbOwnedAndUnused += 1;
        // **The question that decides whether the finding is real.** «Owned a
        // BKB and did not use it» is not a mistake if the item was on cooldown,
        // and a detector that could not tell the two apart would be the
        // confident counterfactual `analysis-quality.md` bans.
        //
        // SPEC-0049 §B.4: this used to sweep 60/75/90 because the cooldown was
        // out of reach. It is now read from Valve's own datafeed, so the control
        // is one row against a fact instead of three against guesses — and the
        // fact is 95, which none of the three guesses bracketed correctly.
        if (bkbCooldownSeconds !== undefined) {
          const onCooldown = uses.some(
            (use) =>
              use.timeSeconds < at &&
              use.timeSeconds >= at - bkbCooldownSeconds,
          );
          if (onCooldown) bkbOnCooldown += 1;
        }
      }
    }
  }
}

const pct = (n: number, of: number): string =>
  of === 0 ? "n/a" : `${((n / of) * 100).toFixed(1)}%`;
const median = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

const seconds = (value: number): string => `${value.toFixed(1)}s`;
const quantile = (values: number[], share: number): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.floor(share * (sorted.length - 1)),
  );
  return sorted[index] ?? 0;
};

console.log(`hero deaths: ${deaths}\n`);

console.log("=== §B.1 CONTROL — the instrument check, printed before anything");
console.log("new. A drift here means the add→remove pairing is wrong, and no");
console.log(
  "number below it may be quoted (SPEC-0049 acceptance criterion 1).",
);
console.log(
  "\nunder a DISABLE when they died (any of stun/root/silence/motion),",
);
console.log("measured as SPEC-0045 §C measured it — the disable BEGAN in the");
console.log("window:");
for (const window of WINDOWS_SECONDS) {
  const hit = disabledAt.get(window) ?? 0;
  const share = deaths === 0 ? 0 : (hit / deaths) * 100;
  const expected = CONTROL_EXPECTED_PERCENT.get(window);
  const verdict =
    expected === undefined
      ? ""
      : Math.abs(share - expected) <= 0.05
        ? `  → reproduces ${expected.toFixed(1)}%`
        : `  → DIFFERS, the report says ${expected.toFixed(1)}%`;
  console.log(`  within ${window}s   ${hit}  ${pct(hit, deaths)}${verdict}`);
}
console.log("\n  by kind, 5s window (one death can carry several):");
for (const [kind, count] of [...kinds].sort((a, b) => b[1] - a[1])) {
  console.log(`    ${kind.padEnd(10)} ${count}`);
}

console.log(`\n=== §A the add→remove pairing, audited`);
console.log(`  disable intervals closed by a remove        ${pairing.matched}`);
console.log(
  `  open-ended (no remove ANYWHERE in the stream) ${pairing.openEnded}  → counted as running until the death`,
);
console.log(
  `  deaths carrying at least one such interval   ${deathsWithOpenEndedDisable}  ${pct(deathsWithOpenEndedDisable, deaths)}`,
);
console.log(
  `  deaths where a disable outlived them          ${deathsWithDisableOutlivingThem}  ${pct(deathsWithDisableOutlivingThem, deaths)}  → length known, clipped at the death`,
);
console.log(
  `  removes carrying a disable flag with no add   ${pairing.orphanRemoves}  → NO interval built, so the duration measure stays a lower bound by exactly this much`,
);
console.log(
  `  pairs missing modifierElapsedDuration        ${pairing.missingElapsed}  → fell back to the remove's own timestamp`,
);
console.log(
  `  stack entries, ignored by this construction  ${pairing.stackEntries}`,
);
console.log(
  `  residual |start + elapsed − removeTime|:  median ${quantile(pairing.residuals, 0.5).toFixed(3)}s  p95 ${quantile(pairing.residuals, 0.95).toFixed(3)}s  within 0.5s ${pct(pairing.residuals.filter((value) => value <= 0.5).length, pairing.residuals.length)}`,
);

console.log(
  `\n=== §B.2 a disable was ACTIVE at some point in the window (the upper`,
);
console.log("measure of the same event — it cannot be below the control):");
for (const window of WINDOWS_SECONDS) {
  const active = activeAt.get(window) ?? 0;
  const began = disabledAt.get(window) ?? 0;
  console.log(
    `  within ${window}s   ${active}  ${pct(active, deaths)}   (control ${pct(began, deaths)}, +${(active - began).toString()} deaths)`,
  );
}

console.log(
  `\n=== §B.3 disabled SECONDS in the final ${DISABLED_SECONDS_WINDOW}s — length, not presence`,
);
console.log(
  "union merges overlapping intervals (stun+silence at one moment is one",
);
console.log(
  "second of being unable to act) and cannot exceed the window; sum does not,",
);
console.log("so its >10s row is exactly the double counting union removes.");
console.log(`  bucket        union                sum        (of ${deaths})`);
for (const [index, bucket] of SECOND_BUCKETS.entries()) {
  const union = unionBuckets.get(index) ?? 0;
  const sum = sumBuckets.get(index) ?? 0;
  console.log(
    `  ${bucket.label.padEnd(10)}  ${union.toString().padStart(5)} ${pct(union, deaths).padStart(7)}   ${sum.toString().padStart(5)} ${pct(sum, deaths).padStart(7)}`,
  );
}
console.log(
  `  median        ${seconds(median(unionSecondsPerDeath)).padStart(5)}           ${seconds(median(sumSecondsPerDeath)).padStart(5)}`,
);

console.log(`\ndamage taken in the 5s before death:`);
console.log(
  `  deaths with any incoming damage logged  ${deathsWithVictimDamage}  ${pct(deathsWithVictimDamage, deaths)}`,
);
console.log(
  `  median damage                           ${median(damageInWindow)}`,
);
console.log(
  `  median distinct attackers               ${median(sourcesInWindow)}`,
);

console.log(`\n=== §B.4 the item half (§C question 7), re-run on the FACT`);
console.log(`  deaths where the victim had bought a BKB   ${bkbOwned}`);
console.log(
  `  …and had not used it in the last 10s       ${bkbOwnedAndUnused}  ${pct(bkbOwnedAndUnused, bkbOwned)}`,
);
if (bkbCooldownSeconds === undefined) {
  console.log(
    `  …of THOSE, on cooldown:  n/a — data/mechanics-snapshot.json (patch ${bkbCooldown.patch}) carries no cooldown for item_black_king_bar. The control did NOT run; nothing here may be read as «not on cooldown».`,
  );
} else {
  const standing = bkbOwnedAndUnused - bkbOnCooldown;
  console.log(
    `  …of THOSE, on cooldown — they had SPENT the item and died anyway,`,
  );
  console.log(
    `    at the real cooldown of ${bkbCooldownSeconds}s (Valve's datafeed, patch ${bkbCooldown.patch}):`,
  );
  console.log(
    `      ${bkbOnCooldown}  ${pct(bkbOnCooldown, bkbOwnedAndUnused)}  →  ${standing} deaths left standing`,
  );
  console.log(
    `  the residue, in the two denominators that matter: ${pct(standing, bkbOwned)} of BKB-owner deaths (§C's ~5% rule) · ${pct(standing, deaths)} of all deaths (the old report's framing)`,
  );
}
process.exit(0);
