import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

import type {
  DerivedDamageEvent,
  DerivedModifierEvent,
  MechanicSnapshot,
} from "@dotacoach/core";
import { and, eq, sql } from "drizzle-orm";

import {
  readDerivedDamage,
  readDerivedModifiers,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:damage-enum` — SPEC-0056. **0 vendor calls.**
 *
 * Every banked damage event carries `damageType` and `damageCategory`: bare
 * `*uint32` in manta's protos, banked since SPEC-0045, read by nobody. A name
 * that FITS is not evidence — this repo has paid for that four times — so the
 * two enums are decoded here against events whose type is known from STRUCTURE,
 * or they stay opaque and this file prints why.
 *
 * The kill-rule is the spec's, pre-committed before these numbers existed: a
 * value earns a name only at ≥{@link NAME_BAR} agreement with a HARD referee
 * (plain attacks, buildings-as-targets) or a VANISH-form BKB referee. Anything
 * below stays opaque, and a recorded failure with its numbers is a result.
 *
 * Nothing consumes either enum today and nothing here changes that: the probe
 * prints, and REPLAY-INVENTORY records. The W2 drill-down UI is a separate
 * document that has to argue from this output.
 */

/**
 * SPEC-0056 §B kill-rule: the share of a referee's population that must carry
 * ONE value before that value may be named.
 *
 * Pre-committed in the approved spec text, not chosen from the output — which
 * is the only reason a bar means anything.
 */
const NAME_BAR = 0.99;

/**
 * How many OUTSIDE events a value needs before its disappearance inside a BKB
 * window may be read as a vanish at all.
 *
 * Without it the report hands out «100.00% suppression» to values with one
 * event in the whole corpus, which is arithmetic, not evidence. Set to the
 * order of a single fight's worth of entries; every value the two enums
 * actually use clears it by three orders of magnitude, so it excludes only the
 * junk tail.
 */
const VANISH_MIN_OUTSIDE = 500;

/**
 * Rows printed before a per-value table is cut off.
 *
 * `damageCategory` turns out to carry hundreds of distinct values, nearly all
 * of them a few hundred events of junk. The cut is never silent: every table
 * that uses it prints how many values it dropped and what they add up to.
 */
const TABLE_ROWS = 12;

/** Match ids print with separators; every count in the report goes through this. */
const num = (value: number): string => value.toLocaleString("en-US");

const pct = (part: number, whole: number): string =>
  whole === 0 ? "n/a" : `${((100 * part) / whole).toFixed(2)}%`;

/**
 * Which of the two opaque integers a section is measuring.
 *
 * The spec requires `damageCategory` to be measured «the same way but
 * SEPARATELY», with the phys/magic/pure ↔ attack/spell hypothesis coming OUT of
 * the data rather than going in. One reader function keyed by field is how the
 * two runs stay identical in method and independent in conclusion.
 */
type EnumField = "damageType" | "damageCategory";

const valueOf = (event: DerivedDamageEvent, field: EnumField): number =>
  field === "damageType" ? event.damageType : event.damageCategory;

/**
 * value → the events carrying it, in descending count order.
 *
 * ONE pass, and every per-value table below reads it instead of re-filtering.
 * That is not tidiness: the population is 6.2 M entries and `damageCategory`
 * turns out to carry hundreds of distinct values, so a filter per value is
 * ~2·10⁹ comparisons and the first version of this file ran past ten minutes
 * before printing §5.
 */
function group(
  events: readonly DerivedDamageEvent[],
  field: EnumField,
): Map<number, DerivedDamageEvent[]> {
  const buckets = new Map<number, DerivedDamageEvent[]>();
  for (const event of events) {
    const key = valueOf(event, field);
    const bucket = buckets.get(key);
    if (bucket === undefined) buckets.set(key, [event]);
    else bucket.push(event);
  }
  return new Map([...buckets].sort((a, b) => b[1].length - a[1].length));
}

/** value → events, in descending count order. */
function tally(
  events: readonly DerivedDamageEvent[],
  field: EnumField,
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const event of events) {
    const key = valueOf(event, field);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return new Map([...counts].sort((a, b) => b[1] - a[1]));
}

/**
 * The residue of a referee's population — every value the dominant one did not
 * take, with the units carrying it.
 *
 * A referee that misses the bar by two points is stating something about the
 * 2%, and «the bar was missed» is not that statement. Printing who those
 * entries belong to is what turns a failed referee into a result instead of a
 * shrug.
 */
function residue(
  events: readonly DerivedDamageEvent[],
  field: EnumField,
  dominant: number,
): string[] {
  const lines: string[] = [];
  for (const [value, rows] of group(events, field)) {
    if (value === dominant) continue;
    const count = rows.length;
    const byAttacker = new Map<string, number>();
    for (const event of rows) {
      byAttacker.set(
        event.attackerUnit,
        (byAttacker.get(event.attackerUnit) ?? 0) + 1,
      );
    }
    const top = [...byAttacker]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([unit, hits]) => `\`${unit}\` ${num(hits)}`)
      .join(", ");
    const toBuildings = rows.filter(
      (event) => event.targetIsBuilding === true,
    ).length;
    // Illusions get their own column because the biggest residue cluster is one
    // hero's unit name repeated — and «a hero attacked» and «a copy of that hero
    // attacked» are different events wearing the same string.
    const illusions = rows.filter(
      (event) => event.attackerIsIllusion === true,
    ).length;
    lines.push(
      `| ${value} | ${num(count)} | ${pct(count, events.length)} | ` +
        `${pct(toBuildings, count)} | ${pct(illusions, count)} | ${top || "—"} |`,
    );
  }
  return lines;
}

/**
 * The «and here is what I am not printing» line every truncated table owes.
 *
 * A table that stops at the twelfth row without saying so reads as complete,
 * which is how a tail of 300 junk values becomes «the enum has 12 values».
 */
function tailNote(
  dropped: readonly (readonly [number, number])[],
  population: number,
): string {
  if (dropped.length === 0) return "";
  const total = dropped.reduce((sum, [, count]) => sum + count, 0);
  const largest = Math.max(...dropped.map(([, count]) => count));
  return (
    `\n_${num(dropped.length)} further values are not printed: ` +
    `${num(total)} events together (${pct(total, population)}), largest ` +
    `${num(largest)}._\n`
  );
}

/**
 * The verdict of one referee over one population: which value dominates it, and
 * by how much.
 *
 * `share` is the agreement rate the spec's bar is applied to. An EMPTY
 * population returns `undefined` rather than a 0% verdict — «the referee had
 * nothing to judge» and «the referee disagreed» are different answers, and
 * collapsing them is how a failed measurement reads as a finding.
 */
interface Agreement {
  value: number;
  events: number;
  population: number;
  share: number;
}

function agree(
  events: readonly DerivedDamageEvent[],
  field: EnumField,
): Agreement | undefined {
  const counts = tally(events, field);
  const [top] = counts;
  if (top === undefined) return undefined;
  const [value, hits] = top;
  return {
    value,
    events: hits,
    population: events.length,
    share: hits / events.length,
  };
}

const describeAgreement = (agreement: Agreement | undefined): string =>
  agreement === undefined
    ? "**empty population** — nothing to judge"
    : `value **${agreement.value}** on ${num(agreement.events)} of ` +
      `${num(agreement.population)} (${pct(agreement.events, agreement.population)})` +
      `${agreement.share >= NAME_BAR ? " — **clears the bar**" : " — below the bar"}`;

// --------------------------------------------------------------- referee 1–2

/**
 * §B.1 — a plain attack carries no inflictor and is not spell-generated.
 *
 * **Two readings, because the wire has two.** `spellGeneratedAttack` is a
 * POINTER in the parser (`damage.go`): absent means «the wire said nothing»,
 * not false. So the spec's «`spellGeneratedAttack = false`» is measured both
 * strictly (an explicit false) and loosely (anything that is not true), and the
 * report prints both populations before either is used.
 *
 * Which one the bar is applied to is decided BY THE DATA, in
 * {@link refereeOne}: the wire turns out never to spell this flag false, so the
 * strict population is empty on every banked row. Demanding both would make
 * referee 1 structurally unable to fire — a verdict about a reading artifact
 * rather than about the enum, which is not what the spec pre-committed a bar
 * for.
 */
const isPlainAttack = (
  event: DerivedDamageEvent,
  reading: "strict" | "loose",
): boolean =>
  event.inflictor === undefined &&
  (reading === "strict"
    ? event.spellGeneratedAttack === false
    : event.spellGeneratedAttack !== true);

/**
 * Referee 1's verdict, and which reading produced it.
 *
 * The rule is written down before the run and holds either way the wire turns
 * out to behave: with BOTH populations non-empty the two must clear the bar on
 * the SAME value — stricter than either alone — and with the strict one empty
 * the loose reading stands alone, because absence is then the only false the
 * wire has. The `reading` field is reported so nobody has to infer which
 * happened.
 */
function refereeOne(
  strict: readonly DerivedDamageEvent[],
  loose: readonly DerivedDamageEvent[],
  field: EnumField,
): { verdict?: Agreement; reading: "both" | "loose-only" | "none" } {
  const strictAgreement = agree(strict, field);
  const looseAgreement = agree(loose, field);
  if (looseAgreement === undefined) return { reading: "none" };
  if (strictAgreement === undefined) {
    return {
      verdict: looseAgreement.share >= NAME_BAR ? looseAgreement : undefined,
      reading: "loose-only",
    };
  }
  const together =
    strictAgreement.value === looseAgreement.value &&
    strictAgreement.share >= NAME_BAR &&
    looseAgreement.share >= NAME_BAR;
  return { verdict: together ? looseAgreement : undefined, reading: "both" };
}

// ----------------------------------------------------------------- referee 3

/** One BKB uptime of one bearer, as an interval on the match clock. */
interface Window {
  bearerHeroId: number;
  start: number;
  end: number;
}

/**
 * Audit of the add→remove join, so «we measured BKB windows» and «we measured a
 * join bug» cannot print identically.
 */
interface WindowAudit {
  adds: number;
  matched: number;
  /** No `remove` anywhere in the stream — DROPPED, never closed at an assumed length. */
  openEnded: number;
  /** A `remove` whose `add` was never queued. */
  orphanRemoves: number;
  missingElapsed: number;
  /** `|start + elapsed − removeTime|` — a mis-paired remove shows up here. */
  residuals: number[];
  /** Adds with no `bearerHeroId`: a non-hero bearer, which BKB cannot be. */
  withoutBearer: number;
  /**
   * `stack` entries, which re-up a modifier without an add/remove pair and are
   * consumed by nothing here.
   *
   * Counted rather than dropped in silence, on the same rule as every other
   * field in this audit: the sibling `buildDisableIntervals` counts them, and
   * the convention should have travelled with the copied shape even though the
   * code deliberately did not.
   */
  stackEntries: number;
}

/** `add` before `remove` at an equal timestamp, so an instant expiry pairs with its own `add`. */
const eventRank = (event: DerivedModifierEvent["event"]): number =>
  event === "add" ? 0 : event === "stack" ? 1 : 2;

/**
 * SPEC-0056 §B.3 — pair each BKB `add` with its `remove` and take the length off
 * the wire (`modifierElapsedDuration`), falling back to the remove's own
 * timestamp.
 *
 * Deliberately LOCAL and not shared with `deathStateProbe.buildDisableIntervals`,
 * which is the same shape over a different filter: this is the second use, and
 * the rule of three says duplication beats an abstraction nobody has asked for
 * twice. The instance key is `(bearerHeroId, modifier)` with a FIFO queue —
 * the stream carries no instance id — and `residuals` measures whether that
 * choice held.
 *
 * `modifiers` is the discovered set of modifier names, never a hard-coded one:
 * the caller collects whatever the stream itself attaches to
 * `item_black_king_bar`.
 */
function buildBkbWindows(
  events: readonly DerivedModifierEvent[],
  modifiers: ReadonlySet<string>,
  audit: WindowAudit,
): Window[] {
  const windows: Window[] = [];
  const pending = new Map<string, Window[]>();
  const ordered = [...events]
    .filter((event) => modifiers.has(event.modifier))
    .sort(
      (a, b) =>
        a.timeSeconds - b.timeSeconds ||
        eventRank(a.event) - eventRank(b.event),
    );

  for (const event of ordered) {
    if (event.event === "stack") {
      audit.stackEntries += 1;
      continue;
    }
    if (event.bearerHeroId === undefined) {
      if (event.event === "add") audit.withoutBearer += 1;
      continue;
    }
    const key = `${event.bearerHeroId}|${event.modifier}`;

    if (event.event === "add") {
      audit.adds += 1;
      // `end` is a placeholder until the `remove` arrives; an interval still
      // holding it at the end of the stream is open-ended and is dropped below.
      const window: Window = {
        bearerHeroId: event.bearerHeroId,
        start: event.timeSeconds,
        end: Number.NaN,
      };
      const queue = pending.get(key) ?? [];
      queue.push(window);
      pending.set(key, queue);
      continue;
    }

    const window = pending.get(key)?.shift();
    if (window === undefined) {
      audit.orphanRemoves += 1;
      continue;
    }
    const elapsed = event.modifierElapsedDuration;
    if (elapsed === undefined) {
      audit.missingElapsed += 1;
      window.end = event.timeSeconds;
    } else {
      window.end = window.start + elapsed;
      audit.residuals.push(Math.abs(window.end - event.timeSeconds));
    }
    audit.matched += 1;
    windows.push(window);
  }

  for (const queue of pending.values()) audit.openEnded += queue.length;
  return windows;
}

/**
 * What Valve's own datafeed says BKB does on the patch we hold.
 *
 * Read rather than recalled: the spec forbids assuming the pre-7.3x «magic
 * immunity» from memory, because WHICH form the desc describes decides whether
 * referee 3 can name anything at all — full immunity gives a vanish test, a
 * resistance percentage gives supporting evidence at best.
 */
function loadBkbFacts(): {
  patch: string;
  takenAt: string;
  desc?: string;
  spellReduce?: number;
  duration?: readonly number[];
  cooldown?: number;
} {
  const snapshot = JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json"),
      "utf8",
    ),
  ) as MechanicSnapshot;
  const bkb = Object.values(snapshot.items).find(
    (item) => item.name === "item_black_king_bar",
  );
  return {
    patch: snapshot.patch,
    takenAt: snapshot.takenAt,
    desc: bkb?.desc,
    spellReduce: bkb?.specialValues["spell_reduce"]?.[0],
    duration: bkb?.specialValues["duration"],
    cooldown: bkb?.cooldowns?.[0],
  };
}

/** Events on a bearer, split by whether they landed inside one of that bearer's windows. */
interface Exposure {
  inside: DerivedDamageEvent[];
  outside: DerivedDamageEvent[];
}

function splitByWindows(
  damage: readonly DerivedDamageEvent[],
  windows: readonly Window[],
): Exposure {
  const byBearer = new Map<number, Window[]>();
  for (const window of windows) {
    const list = byBearer.get(window.bearerHeroId) ?? [];
    list.push(window);
    byBearer.set(window.bearerHeroId, list);
  }
  const exposure: Exposure = { inside: [], outside: [] };
  for (const event of damage) {
    const hero = event.targetHeroId;
    if (hero === undefined) continue;
    const mine = byBearer.get(hero);
    // Only bearers contribute an OUTSIDE population: a hero who never held a
    // BKB has no window to be outside of, and folding them in would compare two
    // different sets of heroes rather than one set in two states.
    if (mine === undefined) continue;
    const within = mine.some(
      (window) =>
        event.timeSeconds >= window.start && event.timeSeconds <= window.end,
    );
    (within ? exposure.inside : exposure.outside).push(event);
  }
  return exposure;
}

const mean = (events: readonly DerivedDamageEvent[]): number =>
  events.length === 0
    ? 0
    : events.reduce((total, event) => total + event.value, 0) / events.length;

// ---------------------------------------------------------------------- run

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { match: { type: "string" } },
});
const onlyMatch = values.match === undefined ? undefined : Number(values.match);

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);

try {
  // Filtered in SQL: reading every raw payload to discover which carry a damage
  // stream is what exhausted the heap on SPEC-0055's first run. Since SPEC-0085
  // (01.3-07) a decomposed row's damage may live in its own column rather than
  // in `raw`, so the predicate checks both — either shape counts as present.
  const damagePresent = sql`(jsonb_exists(raw, 'damage') OR damage IS NOT NULL)`;
  const ids = await db
    .select({ matchId: matchReplayDerived.matchId })
    .from(matchReplayDerived)
    .where(
      onlyMatch === undefined
        ? damagePresent
        : and(damagePresent, eq(matchReplayDerived.matchId, onlyMatch)),
    );

  const damage: DerivedDamageEvent[] = [];
  const bkbWindows: Window[] = [];
  const bkbExposure: Exposure = { inside: [], outside: [] };
  const bkbModifierNames = new Map<string, number>();
  const audit: WindowAudit = {
    adds: 0,
    matched: 0,
    openEnded: 0,
    orphanRemoves: 0,
    missingElapsed: 0,
    residuals: [],
    withoutBearer: 0,
    stackEntries: 0,
  };
  let matchesWithModifiers = 0;
  let matchesWithBkb = 0;

  // ONE raw row in memory at a time — a stored damage row is ~28,000 entries
  // beside its modifier and position streams, and sixteen at once exhausts a
  // 4 GB heap (measured twice, SPEC-0055).
  for (const { matchId: storedId } of ids) {
    const matchId = Number(storedId);
    const [record] = await db
      .select({ derived: derivedPayload() })
      .from(matchReplayDerived)
      .where(eq(matchReplayDerived.matchId, storedId))
      .limit(1);
    if (record === undefined) continue;

    const events = readDerivedDamage(record.derived, matchId);
    if (events === undefined) continue;
    damage.push(...events);

    const modifiers = readDerivedModifiers(record.derived, matchId);
    if (modifiers === undefined) continue;
    matchesWithModifiers += 1;

    // The modifier NAME is discovered, never written down here: the wire's
    // `modifierAbility` is the item key, and whatever modifier it attaches is
    // what a window is made of. Hard-coding `modifier_black_king_bar_immune`
    // would be the name-that-fits mistake this spec exists to avoid.
    const names = new Set<string>();
    for (const event of modifiers) {
      if (event.modifierAbility !== "item_black_king_bar") continue;
      names.add(event.modifier);
      bkbModifierNames.set(
        event.modifier,
        (bkbModifierNames.get(event.modifier) ?? 0) + 1,
      );
    }
    if (names.size === 0) continue;
    matchesWithBkb += 1;

    const windows = buildBkbWindows(modifiers, names, audit);
    bkbWindows.push(...windows);
    const exposure = splitByWindows(events, windows);
    bkbExposure.inside.push(...exposure.inside);
    bkbExposure.outside.push(...exposure.outside);
  }

  // ------------------------------------------------------------ §0 population
  console.log("# The damage-type enums, put to referees — SPEC-0056\n");
  console.log(
    `\`pnpm probe:damage-enum${onlyMatch === undefined ? "" : ` -- --match ${onlyMatch}`}\`, ` +
      "**0 vendor calls**. Every number below is read off banked rows.\n",
  );
  console.log("## §0 Population\n");
  console.log(`| what | count |`);
  console.log(`| --- | ---: |`);
  console.log(`| banked rows carrying a damage stream | ${num(ids.length)} |`);
  console.log(
    `| …of those, carrying a modifier stream | ${num(matchesWithModifiers)} |`,
  );
  console.log(
    `| …of those, carrying a BKB modifier | ${num(matchesWithBkb)} |`,
  );
  console.log(`| damage entries | ${num(damage.length)} |`);
  const withInflictor = damage.filter(
    (event) => event.inflictor !== undefined,
  ).length;
  console.log(
    `| …carrying an \`inflictor\` | ${num(withInflictor)} (${pct(withInflictor, damage.length)}) |`,
  );
  const flagPresent = damage.filter(
    (event) => event.spellGeneratedAttack !== undefined,
  ).length;
  const flagFalse = damage.filter(
    (event) => event.spellGeneratedAttack === false,
  ).length;
  console.log(
    `| …carrying \`spellGeneratedAttack\` at all | ${num(flagPresent)} (${pct(flagPresent, damage.length)}) |`,
  );
  console.log(
    `| …carrying it as an explicit \`false\` | ${num(flagFalse)} (${pct(flagFalse, damage.length)}) |`,
  );
  console.log(
    "\nThe last two rows are why referee 1 is measured twice below: the flag is " +
      "a POINTER on the wire, so an absent one says «nothing was sent», not «false».\n",
  );

  if (damage.length === 0) {
    console.log("No damage entries in the population — nothing to measure.\n");
    // Closed HERE rather than left to the `finally` below: `process.exit`
    // inside a `try` skips it, so this path would leak the connection the rest
    // of the file is careful to close.
    await db.$client.end();
    process.exit(0);
  }

  // -------------------------------------------------------------- §1 census
  console.log("## §1 What values exist at all\n");
  for (const field of ["damageType", "damageCategory"] as const) {
    console.log(`### \`${field}\`\n`);
    const byValue = [...group(damage, field)];
    console.log(
      `${num(byValue.length)} distinct values across ${num(damage.length)} entries.\n`,
    );
    console.log("| value | events | share | with `inflictor` | to heroes |");
    console.log("| ---: | ---: | ---: | ---: | ---: |");
    for (const [value, rows] of byValue.slice(0, TABLE_ROWS)) {
      const count = rows.length;
      const inflicted = rows.filter(
        (event) => event.inflictor !== undefined,
      ).length;
      const toHeroes = rows.filter(
        (event) => event.targetHeroId !== undefined,
      ).length;
      console.log(
        `| ${value} | ${num(count)} | ${pct(count, damage.length)} | ` +
          `${pct(inflicted, count)} | ${pct(toHeroes, count)} |`,
      );
    }
    console.log(
      tailNote(
        byValue.slice(TABLE_ROWS).map(([value, rows]) => [value, rows.length]),
        damage.length,
      ),
    );
  }

  // ---------------------------------------------------- §2–§3 hard referees
  const strict = damage.filter((event) => isPlainAttack(event, "strict"));
  const loose = damage.filter((event) => isPlainAttack(event, "loose"));
  const strictBuildings = strict.filter(
    (event) => event.targetIsBuilding === true,
  );
  const looseBuildings = loose.filter(
    (event) => event.targetIsBuilding === true,
  );

  const referees = new Map<
    EnumField,
    {
      one?: Agreement;
      two?: Agreement;
      /**
       * Referee 2's reading REGARDLESS of the bar, so §7 can tell «had no
       * population» apart from «had one and missed» — two answers a single
       * `undefined` would merge.
       */
      twoObserved?: Agreement;
    }
  >();

  /**
   * Values referee 3 bound in the VANISH form, per enum.
   *
   * It exists because §7 used to assert «no vanish form bound it» without the
   * code ever having checked: the vanish test lived inside the §4 loop and was
   * discarded there. It happened to be true — nothing vanished — but a future
   * run against a true-immunity item would have printed `YES` in §4 and the
   * denial in §7, and §7 is the section that gets pasted into a doc alone.
   * Found by `code-reviewer`, 2026-08-13.
   */
  const boundByVanish = new Map<EnumField, Set<number>>();

  for (const field of ["damageType", "damageCategory"] as const) {
    console.log(`## §2 Referee 1 — plain attacks (\`${field}\`)\n`);
    console.log(
      "No `inflictor`, not spell-generated. The value these carry is the " +
        "PHYSICAL candidate for `damageType`; for `damageCategory` the spec " +
        "requires the same run with no hypothesis carried over.\n",
    );
    const strictOne = agree(strict, field);
    const looseOne = agree(loose, field);
    console.log("| reading | population | verdict |");
    console.log("| --- | ---: | --- |");
    console.log(
      `| strict (\`=== false\`) | ${num(strict.length)} | ${describeAgreement(strictOne)} |`,
    );
    console.log(
      `| loose (\`!== true\`) | ${num(loose.length)} | ${describeAgreement(looseOne)} |`,
    );
    const one = refereeOne(strict, loose, field);
    if (looseOne !== undefined) {
      const rows = residue(loose, field, looseOne.value);
      console.log(
        `\n_What the other ${pct(loose.length - looseOne.events, loose.length)} ` +
          "of referee 1's population carry, and who dealt it:_\n",
      );
      console.log(
        "| value | events | share of referee 1 | to buildings | by illusions | top attackers |",
      );
      console.log("| ---: | ---: | ---: | ---: | ---: | --- |");
      for (const row of rows.slice(0, TABLE_ROWS)) console.log(row);
      if (rows.length > TABLE_ROWS) {
        console.log(
          `\n_and ${num(rows.length - TABLE_ROWS)} further values, each smaller than the last printed._\n`,
        );
      }
    }
    console.log(
      `\nReading applied: **${one.reading}**` +
        (one.reading === "loose-only"
          ? " — the wire never spells this flag `false`, so absence is its only " +
            "false and the strict population is empty by construction, not by " +
            "accident"
          : "") +
        `. Referee 1 names a value: **${
          one.verdict === undefined
            ? "NO"
            : `${one.verdict.value} at ${pct(one.verdict.events, one.verdict.population)}`
        }**.\n`,
    );

    console.log(`## §3 Referee 2 — buildings as targets (\`${field}\`)\n`);
    const strictTwo = agree(strictBuildings, field);
    const looseTwo = agree(looseBuildings, field);
    console.log(
      "**This population is a SUBSET of referee 1's**, so it is a stability " +
        "check inside the same family — «does the value change when the target " +
        "is a building?» — not an independent source. Saying so is the point; " +
        "a referee that quietly re-judges its own population proves nothing.\n",
    );
    console.log("| reading | population | verdict |");
    console.log("| --- | ---: | --- |");
    console.log(
      `| strict | ${num(strictBuildings.length)} | ${describeAgreement(strictTwo)} |`,
    );
    console.log(
      `| loose | ${num(looseBuildings.length)} | ${describeAgreement(looseTwo)} |`,
    );
    // The same reading rule, for the same reason: this population inherits the
    // empty strict half from referee 1's predicate.
    const two = refereeOne(strictBuildings, looseBuildings, field);
    console.log(
      `\nAgrees with referee 1's value: **${
        looseTwo === undefined
          ? "no population"
          : one.verdict === undefined
            ? "referee 1 named nothing to agree with"
            : looseTwo.value !== one.verdict.value
              ? `NO — ${looseTwo.value} against ${one.verdict.value}. This is a finding, not a footnote`
              : "yes"
      }**.\n`,
    );

    // Context, labelled as context: every entry landing on a building, whatever
    // inflicted it. Referee 2 is attacks only, per the spec.
    const allBuildings = damage.filter(
      (event) => event.targetIsBuilding === true,
    );
    console.log(
      `_Context (not a referee) — all ${num(allBuildings.length)} entries ` +
        "targeting a building, any inflictor:_\n",
    );
    console.log("| value | events | share |");
    console.log("| ---: | ---: | ---: |");
    for (const [value, count] of tally(allBuildings, field)) {
      console.log(
        `| ${value} | ${num(count)} | ${pct(count, allBuildings.length)} |`,
      );
    }
    console.log("");

    referees.set(field, {
      one: one.verdict,
      two: two.verdict,
      twoObserved: looseTwo,
    });
  }

  // ----------------------------------------------------------- §4 referee 3
  const bkb = loadBkbFacts();
  console.log("## §4 Referee 3 — BKB windows\n");
  console.log(
    `Read from \`data/mechanics-snapshot.json\`, patch **${bkb.patch}**, taken ` +
      `${bkb.takenAt}. The expectation is DERIVED from this text, not recalled:\n`,
  );
  console.log(
    bkb.desc === undefined
      ? "> _(the snapshot carries no desc for `item_black_king_bar` — referee 3 " +
          "cannot be constructed and names nothing)_\n"
      : `> ${bkb.desc}\n`,
  );
  console.log(
    `\`spell_reduce\` = ${bkb.spellReduce ?? "n/a"}, \`duration\` = ` +
      `${bkb.duration?.join("/") ?? "n/a"} s, \`cooldown\` = ${bkb.cooldown ?? "n/a"} s.\n`,
  );
  if (bkb.spellReduce !== undefined) {
    console.log(
      `**The two forms the spec distinguishes, as this desc yields them.** A ` +
        `resistance of ${bkb.spellReduce}% is NOT immunity: the magical value's ` +
        `events should PERSIST inside a window at about ` +
        `${((100 - bkb.spellReduce) / 100).toFixed(2)}× their outside mean. ` +
        "Per §B.3 that is the reduction form and it is supporting evidence at " +
        "best — it may not name a value. The desc's separate immunity clause is " +
        "the only VANISH prediction available, and it points at pure damage, " +
        "not at magic.\n",
    );
  }
  console.log(
    "**The confound, stated rather than hidden:** enemies stop casting into a " +
      "BKB, so a value whose share drops inside windows may be measuring " +
      "behaviour rather than mechanics. That is precisely why the spec lets " +
      "only a vanish form name anything.\n",
  );

  console.log("### The windows\n");
  if (bkbModifierNames.size === 0) {
    console.log(
      "No modifier in the banked streams carries `modifierAbility = " +
        "`item_black_king_bar`` — referee 3 has no population and names " +
        "nothing.\n",
    );
  } else {
    console.log("| modifier discovered via `modifierAbility` | entries |");
    console.log("| --- | ---: |");
    for (const [name, count] of [...bkbModifierNames].sort(
      (a, b) => b[1] - a[1],
    )) {
      console.log(`| \`${name}\` | ${num(count)} |`);
    }
    const residualMax =
      audit.residuals.length === 0 ? 0 : Math.max(...audit.residuals);
    const seconds = bkbWindows.reduce(
      (total, window) => total + (window.end - window.start),
      0,
    );
    console.log("");
    console.log("| join audit | count |");
    console.log("| --- | ---: |");
    console.log(`| \`add\` entries | ${num(audit.adds)} |`);
    console.log(`| paired into windows | ${num(audit.matched)} |`);
    console.log(
      `| open-ended — **dropped**, never assumed | ${num(audit.openEnded)} |`,
    );
    console.log(`| orphan removes | ${num(audit.orphanRemoves)} |`);
    console.log(
      `| missing \`modifierElapsedDuration\` | ${num(audit.missingElapsed)} |`,
    );
    console.log(
      `| adds with no \`bearerHeroId\` | ${num(audit.withoutBearer)} |`,
    );
    console.log(
      `| \`stack\` entries, consumed by nothing | ${num(audit.stackEntries)} |`,
    );
    console.log(`| worst pairing residual (s) | ${residualMax.toFixed(3)} |`);
    console.log(
      `\n${num(bkbWindows.length)} windows, ${seconds.toFixed(1)} s of BKB uptime ` +
        `across ${new Set(bkbWindows.map((w) => w.bearerHeroId)).size} bearers. ` +
        `Incoming entries on those bearers: **${num(bkbExposure.inside.length)} ` +
        `inside**, ${num(bkbExposure.outside.length)} outside.\n`,
    );
  }

  for (const field of ["damageType", "damageCategory"] as const) {
    console.log(`### \`${field}\` inside vs outside a BKB\n`);
    if (field === "damageCategory") {
      console.log(
        "_Context only, and here is why: the desc speaks of magic resistance " +
          "and pure damage — damage TYPES. It yields no prediction for a " +
          "category enum, and a number with no prediction behind it cannot " +
          "name anything._\n",
      );
    }
    const insideTotal = bkbExposure.inside.length;
    const outsideTotal = bkbExposure.outside.length;
    console.log(
      "| value | inside | share in | outside | share out | suppression | vanish? | mean in | mean out | ratio |",
    );
    console.log(
      "| ---: | ---: | ---: | ---: | ---: | ---: | :-- | ---: | ---: | ---: |",
    );
    const insideByValue = group(bkbExposure.inside, field);
    const outsideByValue = group(bkbExposure.outside, field);
    const seen = [
      ...new Set<number>([...insideByValue.keys(), ...outsideByValue.keys()]),
    ].filter(
      (value) => (outsideByValue.get(value)?.length ?? 0) >= VANISH_MIN_OUTSIDE,
    );
    for (const value of [...seen].sort((a, b) => a - b)) {
      const inside = insideByValue.get(value) ?? [];
      const outside = outsideByValue.get(value) ?? [];
      const shareIn = insideTotal === 0 ? 0 : inside.length / insideTotal;
      const shareOut = outsideTotal === 0 ? 0 : outside.length / outsideTotal;
      const suppression = shareOut === 0 ? undefined : 1 - shareIn / shareOut;
      const meanIn = mean(inside);
      const meanOut = mean(outside);
      const vanishes = suppression !== undefined && suppression >= NAME_BAR;
      // Recorded, not just rendered — §7 has to be able to check this rather
      // than assert it. `damageCategory` is excluded on purpose: referee 3 is
      // printed as CONTEXT for it, since the BKB desc yields no prediction for
      // a category enum, so a suppression there may not bind anything.
      if (vanishes && field === "damageType") {
        const bound = boundByVanish.get(field) ?? new Set<number>();
        bound.add(value);
        boundByVanish.set(field, bound);
      }
      console.log(
        `| ${value} | ${num(inside.length)} | ${pct(inside.length, insideTotal)} | ` +
          `${num(outside.length)} | ${pct(outside.length, outsideTotal)} | ` +
          `${suppression === undefined ? "n/a" : `${(100 * suppression).toFixed(2)}%`} | ` +
          `${vanishes ? "**YES**" : "no"} | ` +
          `${meanIn.toFixed(1)} | ${meanOut.toFixed(1)} | ` +
          `${meanOut === 0 ? "n/a" : (meanIn / meanOut).toFixed(2)} |`,
      );
    }
    console.log(
      `\nOnly values with ≥ ${num(VANISH_MIN_OUTSIDE)} outside events are ` +
        "listed: below that a value that simply never occurred prints as " +
        "«100% suppression», which is arithmetic, not evidence. A value is " +
        `bound by referee 3 only in the VANISH form — suppression ≥ ` +
        `${(100 * NAME_BAR).toFixed(0)}%. The \`ratio\` column is the reduction ` +
        "form and names nothing by itself.\n",
    );
  }

  // ------------------------------------------------------------ §5 remainder
  console.log("## §5 The remainder — candidates, never promotions\n");
  console.log(
    "§B.4: a value carried predominantly by ability-inflicted, non-physical " +
      "events that referee 3 could not bind is a PURE **candidate**. It is " +
      "recorded as a candidate and is never promoted by elimination alone.\n",
  );
  for (const field of ["damageType", "damageCategory"] as const) {
    const named = referees.get(field)?.one?.value;
    const bound = boundByVanish.get(field) ?? new Set<number>();
    console.log(`### \`${field}\`\n`);
    console.log(
      "| value | events | with `inflictor` | top inflictors | to heroes |",
    );
    console.log("| ---: | ---: | ---: | --- | ---: |");
    // «The remainder» is what NO referee reached — so a value referee 3 bound
    // leaves this table too, not only the one referee 1 named.
    const remainder = [...group(damage, field)].filter(
      ([value]) => value !== named && !bound.has(value),
    );
    for (const [value, rows] of remainder.slice(0, TABLE_ROWS)) {
      const count = rows.length;
      const inflicted = rows.filter((event) => event.inflictor !== undefined);
      const byInflictor = new Map<string, number>();
      for (const event of inflicted) {
        const key = event.inflictor ?? "";
        byInflictor.set(key, (byInflictor.get(key) ?? 0) + 1);
      }
      const top = [...byInflictor]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name, hits]) => `\`${name}\` ${num(hits)}`)
        .join(", ");
      console.log(
        `| ${value} | ${num(count)} | ${pct(inflicted.length, count)} | ${top || "—"} | ` +
          `${pct(rows.filter((event) => event.targetHeroId !== undefined).length, count)} |`,
      );
    }
    console.log(
      tailNote(
        remainder
          .slice(TABLE_ROWS)
          .map(([value, rows]) => [value, rows.length]),
        damage.length,
      ),
    );
  }

  // -------------------------------------------------------------- §7 verdict
  console.log("## §7 Verdict — one row per value\n");
  console.log("| enum | value | events | verdict |");
  console.log("| --- | ---: | ---: | --- |");
  for (const field of ["damageType", "damageCategory"] as const) {
    const named = referees.get(field);
    const bound = boundByVanish.get(field) ?? new Set<number>();
    const values = [...tally(damage, field)];
    for (const [value, count] of values.slice(0, TABLE_ROWS)) {
      // Referee 2's clause distinguishes «had no population» from «had one and
      // missed the bar» — one `undefined` used to say both.
      const secondOpinion =
        named?.twoObserved === undefined
          ? " (referee 2 had no population)"
          : named.two === undefined
            ? `, referee 2 saw ${named.twoObserved.value} at ` +
              `${pct(named.twoObserved.events, named.twoObserved.population)} — below the bar`
            : named.two.value === value
              ? `, referee 2 agrees at ${pct(named.two.events, named.two.population)}`
              : `, **referee 2 DISAGREES** (value ${named.two.value})`;
      const verdict =
        named?.one?.value === value
          ? `**named by referee 1** at ${pct(named.one.events, named.one.population)}${secondOpinion}`
          : bound.has(value)
            ? "**named by referee 3** — its events vanish inside a BKB window"
            : "**opaque** — no hard referee reached it and no vanish form bound it";
      console.log(`| \`${field}\` | ${value} | ${num(count)} | ${verdict} |`);
    }
    const tail = values.slice(TABLE_ROWS);
    if (tail.length > 0) {
      console.log(
        `| \`${field}\` | ${num(tail.length)} further values | ` +
          `${num(tail.reduce((sum, [, count]) => sum + count, 0))} | ` +
          `**opaque** — not individually inspected below the top ${TABLE_ROWS} |`,
      );
    }
  }
  console.log(
    "\nAn opaque value keeps its number everywhere — in code, in prose and on " +
      "any future screen. That is the spec's kill-rule doing its job, not a " +
      "gap to be filled by a table that looks right.\n",
  );
} finally {
  await db.$client.end();
}
