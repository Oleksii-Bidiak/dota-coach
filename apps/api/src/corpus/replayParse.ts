import { spawn, spawnSync, type ChildProcessByStdio } from "node:child_process";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Readable } from "node:stream";

import type {
  DerivedCreepDeath,
  DerivedDamageEvent,
  DerivedGoldLostStep,
  DerivedItemPurchase,
  DerivedItemUse,
  DerivedModifierEvent,
  DerivedHeroDeath,
  DerivedOwnedUnit,
  DerivedPlayerRank,
  DerivedPositionSample,
  DerivedItemStateSample,
  DerivedResourceSample,
} from "@dotacoach/core";

/**
 * Running the Go/manta parser over one `.dem` (SPEC-0037 §C, ADR-0016).
 *
 * A port rather than a direct spawn so the acquisition loop is testable
 * without a 56 MB replay and a compiled binary — the branch that matters most
 * there (a parse that throws must still delete the file) is precisely the one
 * that is impossible to exercise with a real parser that works.
 *
 * **Built binary first, `go run` as the fallback — and the choice is MEASURED,
 * not assumed** (2026-08-22, superseding the 2026-08-05 note below).
 *
 * The 2026-08-05 reading was: Smart App Control refuses every freshly built
 * executable of this repo (13 CodeIntegrity 3077 blocks in one afternoon, both
 * drives, unaffected by renaming or waiting), while `go run` is not blocked —
 * so the parser was spawned through `go run`.
 *
 * **That inverted.** Measured 2026-08-22 on the same machine: `go run` is now
 * refused 16/16, at `fork/exec`, and moving the link target off `%TEMP%` does
 * not help — for `go run` the block is not path-dependent. A `go build`
 * binary, meanwhile, runs fine, from `D:\tmp` and from inside the module. So
 * SAC's verdict on this repo's executables is not stable across time, and any
 * code that hardcodes ONE launch mode is one policy refresh from a parser that
 * cannot start.
 *
 * Hence: build once, **smoke-test the result**, and fall back to `go run` when
 * the built binary will not exec. The smoke test is what makes this a
 * measurement — a clean link proves nothing, because the failure happens after
 * it. Neither mode is trusted on reputation; the one that runs is the one used.
 *
 * `go test` is a THIRD case with its own answer: its binaries are refused from
 * `%TEMP%` and allowed from a `D:` path, so `GOTMPDIR` fixes those where it
 * does nothing for `go run` (see `docs/RUNBOOK.md`).
 */

export interface ReplayParser {
  /** Derived output for one replay. Throws when the parse fails. */
  parse(demPath: string): Promise<unknown>;
}

/**
 * Which build of the parser produced a row, stamped onto
 * `match_replay_derived.parser_version`.
 *
 * **Bump this whenever the parser's OUTPUT changes** — a new stream, a renamed
 * field, or a different value for the same input. A refactor that cannot change
 * a byte does not need one.
 *
 * Nothing enforces the bump, and saying so is better than implying a control
 * that does not exist: the contract test catches renamed FIELDS, not changed
 * VALUES. The clock fix below is exactly the second kind — no field moved, and
 * every sample's phase did.
 *
 * **The warning above is not hypothetical — it was missed once, and the corpus
 * shows it.** The fountain fix changed `dota_fountain` from `other` to `tower`
 * without touching this constant, so the corpus now holds that name under BOTH
 * classifications (83 `tower`, 28 `other`) with one version string over them,
 * and nothing in a row says which parser wrote it. `killerKindRepair` cleans
 * that up on read; this bump is what stops the next one happening silently.
 *
 * - `2026-08-21.hero-level-investment` — the hero's LEVEL INVESTMENT, and it is
 *   the first bump in this list that adds NO stream: `m_iCurrentLevel`,
 *   `m_iCurrentXP`, `m_iAbilityPoints` and `m_iHeroFacetKey` ride the
 *   `resourceSample` rows that already existed, four more columns on 25,778
 *   rows rather than a fifth stream duplicating their keys. Phase 1.1 swing
 *   two.
 *
 *   **Its date reads EARLIER than the entry below it, and that is not a typo.**
 *   The string was pinned in `01.1-07-PLAN.md` on 2026-08-21 and the plan ran
 *   on 2026-08-22, by which time `2026-08-22.item-possession` had taken the
 *   later date. The string is kept as pinned rather than silently re-dated,
 *   because the version is stamped onto banked rows and matched by EQUALITY
 *   only — nothing in this repo orders it — so re-dating it would buy tidiness
 *   in a comment at the price of a plan's frozen identifier no longer matching
 *   the code it names. Read this list top-down as newest-first regardless; the
 *   dates in the strings are authoring dates, not a sort key, and this entry is
 *   the one place that has ever mattered.
 *
 *   **The size note that matters is the one that is NOT alarming.** The entry
 *   below this one records 105.7 MB of banked payload for one match; these four
 *   columns add roughly 55 bytes to each of ~25,800 resource rows — on the
 *   order of 1.4 MB a match, about 1.3% on top. Stated because the previous
 *   bump's cost was discovered rather than decided, and the same question
 *   deserved an answer here even when the answer is «small».
 *
 *   **`facetKey` is a decimal STRING.** `m_iHeroFacetKey` is a `uint64`; the
 *   ten values the probe replay carries run 60,129,542,144 to 528,280,977,408,
 *   all safe as JavaScript numbers today and none guaranteed to stay so.
 *   SPEC-0066 §A paid for this lesson once with the `behavior` bitmask.
 *
 *   Measured on 8916184747 at the bump: 25,778 resource rows, level 1…30,
 *   xp 0…64,400, ability points up to 8, ten distinct facet keys, and **0 rows
 *   carrying `level: 0` or an empty `facetKey`** — the entity baseline supplies
 *   all four before the first emit.
 *
 *   Reachable only from a `.dem`, so the population is the replays still on
 *   disk plus every future acquisition; `hasDerived` stays unextended and
 *   `pnpm replay:reparse-local` is the door to the ones we already hold. All
 *   16 rows that carry a resource stream sit at the version below and every one
 *   of their `.dem` is on disk (queried 2026-08-22), so the re-bank leaves no
 *   row behind in the older six-key shape.
 * - `2026-08-22.item-possession` — the per-second POSSESSION stream (Phase 1.1
 *   Tier B). One new stream and nothing else moves: every occupied slot of a
 *   hero's `m_hItems` (25) and `m_vecAbilities` (26) handle arrays, resolved to
 *   the entity the handle points at and carrying that entity's own cooldown
 *   state, off the SAME flush loop the positions ride. It is the FOURTH stream
 *   read off entity state.
 *
 *   **Two things about this bump have no precedent among the entries below and
 *   must be read before re-parsing a corpus.**
 *
 *   First, the SIZE. A row carries every occupied slot of both arrays, so it
 *   tracks match length AND inventory depth: 8916184747 produced 25,778 rows
 *   holding 537,028 slot entries — **105.7 MB of JSONL for one match**, roughly
 *   two orders of magnitude past the stream above it. Measured 2026-08-22 on
 *   the probe replay, not estimated. A full `pnpm replay:reparse-local` over
 *   the 16 `.dem` on disk therefore adds on the order of a gigabyte of banked
 *   jsonb, and that is a decision to take deliberately rather than discover.
 *
 *   Second, the ASYMMETRY of what it proves. The item leg carries two
 *   independent owner derivations and measured 99.8% agreement; the ability leg
 *   carries one, and the 100.0% handle-serial check beside it falsifies the
 *   RESOLUTION, not the OWNERSHIP. `docs/DATA-VERDICTS.md` holds both rows.
 *
 *   Reachable only from a `.dem`, so the population is the replays still on
 *   disk plus every future acquisition; `hasDerived` stays unextended and
 *   `pnpm replay:reparse-local` is the door to the ones we already hold.
 * - `2026-08-21.hero-resources` — the per-second hero-resource stream (Phase 1.1
 *   Tier A). One new stream and nothing else moves: `m_iHealth`, `m_iMaxHealth`,
 *   `m_flMana` and `m_flMaxMana`, one row per ALIVE hero per second, off the
 *   SAME flush loop the positions ride. It is the THIRD stream read off entity
 *   state and the first of those three whose size tracks match LENGTH rather
 *   than events or slots — measured on 8916184747 at 25,778 rows, exactly the
 *   position count, so a banked row grows by roughly the position stream again.
 *   Reachable only from a `.dem`, so the population is the replays still on
 *   disk plus every future acquisition; `hasDerived` stays unextended and
 *   `pnpm replay:reparse-local` is the door to the ones we already hold.
 *   (It passed through `2026-08-21.hero-health` mid-flight — health alone, as
 *   the tracer that walked the nine files before mana widened the struct. No
 *   row was ever banked under that string: the single re-bank happens here.)
 * - `2026-08-15.gold-lost-to-death` — the gold-lost step stream (SPEC-0067 §A).
 *   One new stream and nothing else moves. It is the SECOND read off entity
 *   state and the first that is a time series rather than a final total, so it
 *   is also the first stream whose size scales with deaths rather than with
 *   slots — ~80 rows on the match it was measured on. Reachable only from a
 *   `.dem`, so the population is the replays still on disk plus every future
 *   acquisition; `hasDerived` stays unextended and `pnpm replay:reparse-local`
 *   is the door to the ones we already hold.
 * - `2026-08-12.player-rank` — the per-slot rank stream (SPEC-0050 §A). One new
 *   stream and nothing else moves; it is the first one read off ENTITY state
 *   rather than the combat log, and the smallest the parser writes — at most
 *   eleven rows a match. Rows below this version are not re-queued
 *   (`hasDerived` stays deliberately unextended), so the `.dem` files still on
 *   disk get it through `pnpm replay:reparse-local` and everything else grows
 *   forward from the next acquisition.
 * - `2026-08-11.damage-modifiers` — the damage and modifier streams
 *   (SPEC-0045 §A). Two new streams and nothing else moves. They are by far the
 *   largest the parser writes — ~28,000 and ~15,900 entries a match against the
 *   item streams' hundreds — so this version also marks where a banked row
 *   changes size by an order of magnitude, which matters to anyone reading the
 *   data-budget numbers.
 * - `2026-08-11.item-uses` — the item-USE stream (SPEC-0044 §A). A new stream
 *   and nothing else moves; every other field of every other stream is
 *   byte-identical. Rows below this version are not re-queued (`hasDerived` is
 *   deliberately unextended), so the corpus will hold both states for a long
 *   time and this line is what says which is which.
 * - `2026-08-09.item-purchases` — the item-purchase stream (SPEC-0042 §A), and
 *   with it a clock fix that touches nothing else: `matchClock()` subtracts
 *   `m_flGameStartTime`, which is not published until the horn, so times read
 *   during the strategy window were short by the whole pre-horn offset. Only
 *   this stream is affected — nothing else is logged before the horn — but the
 *   bump is what says so.
 * - `2026-08-08.lane-siege` — the siege catapult classifies as `lane-creep`
 *   (Valve spells it outside the `creep_` infix, so 25 hero deaths sat in
 *   `other`), and the fountain classifies as `tower` — the change that shipped
 *   without this bump.
 * - `2026-08-08.hero-deaths` — the hero-death stream (SPEC-0041): who killed
 *   each hero, including when the killer is not one.
 * - `2026-08-08.clock-ticks` — match clock computed in whole ticks. The float
 *   form lost a second at exact boundaries, which the position stream absorbed
 *   and the creep stream did not.
 * - (rows with NULL) — everything banked before this column existed, i.e. the
 *   149-match §F corpus and the SPEC-0040 public-cohort wave.
 */
export const PARSER_VERSION = "2026-08-21.hero-level-investment";

/**
 * @param moduleDir the `services/replay-parser` directory — `go run` resolves
 *   its package path against the working directory.
 */
/**
 * How many times to launch the parser before giving up on a `.dem`.
 *
 * Not tuning: Windows Application Control refuses a freshly linked binary
 * NON-DETERMINISTICALLY, and on 2026-08-06 it did so six times in a row
 * mid-run — exit `0xC0000142`, "the process could not start". Each refusal
 * threw away a fully downloaded replay, which on the operator's link is ten
 * minutes of transfer, while a second launch of the same command succeeds in
 * seconds.
 *
 * Retrying every failure rather than matching that exit code is deliberate:
 * the parse is deterministic, so a genuinely broken replay fails again the same
 * way and costs one extra spawn, whereas a table of Windows status codes is
 * knowledge this repo has no way to verify.
 */
const PARSER_ATTEMPTS = 3;

/**
 * Runs `attempt` up to `attempts` times, returning the first success and
 * rethrowing the last failure. Exported for its test: the branch that matters
 * cannot be reached with a real parser, because it only exists for a failure
 * the machine produces at random.
 */
export async function runWithRetries<T>(
  attempts: number,
  attempt: (index: number) => Promise<T>,
  log: (message: string) => void = () => {},
): Promise<T> {
  let last: unknown;
  for (let index = 1; index <= attempts; index += 1) {
    try {
      return await attempt(index);
    } catch (error) {
      last = error;
      if (index < attempts) {
        log(
          `parser attempt ${index}/${attempts} failed, retrying: ` +
            `${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }
  throw last;
}

export function createGoReplayParser(
  moduleDir: string,
  outPathFor: (demPath: string) => string,
  log: (message: string) => void = () => {},
  spawnParser?: SpawnParser,
): ReplayParser {
  return {
    async parse(demPath) {
      const positionsPath = outPathFor(demPath);
      const creepsPath = `${positionsPath}.creeps`;
      const deathsPath = `${positionsPath}.deaths`;
      const itemsPath = `${positionsPath}.items`;
      const itemUsesPath = `${positionsPath}.item-uses`;
      const damagePath = `${positionsPath}.damage`;
      const modifiersPath = `${positionsPath}.modifiers`;
      const ranksPath = `${positionsPath}.ranks`;
      const goldLostPath = `${positionsPath}.gold-lost`;
      const resourcesPath = `${positionsPath}.resources`;
      const itemStatePath = `${positionsPath}.item-state`;
      try {
        const markers = await runWithRetries(
          PARSER_ATTEMPTS,
          () =>
            runParser(
              moduleDir,
              [
                demPath,
                "--out",
                positionsPath,
                "--creeps-out",
                creepsPath,
                "--deaths-out",
                deathsPath,
                "--items-out",
                itemsPath,
                "--item-uses-out",
                itemUsesPath,
                "--damage-out",
                damagePath,
                "--modifiers-out",
                modifiersPath,
                "--ranks-out",
                ranksPath,
                "--gold-lost-out",
                goldLostPath,
                "--resources-out",
                resourcesPath,
                "--item-state-out",
                itemStatePath,
              ],
              spawnParser,
            ),
          log,
        );
        // Named rather than a bare array so the row can grow the 🔴 streams
        // (creep waves, camps, fog) without a migration reshaping what is
        // already stored.
        const positions = await readJsonl<DerivedPositionSample>(positionsPath);
        // Spread rather than assigned so a parser that predates the census
        // stores no key at all, which is the difference between "nobody
        // looked" and "nobody owned anything".
        const owned =
          markers.ownedUnits === undefined
            ? {}
            : { ownedUnits: markers.ownedUnits };
        // A withheld creep stream is a PARTIAL parse, not a failed one: the
        // positions are complete and are the reason the acquisition loop
        // exists, while the reason is stored so nobody has to re-derive it
        // from a replay that will not be there.
        // Read unconditionally: a WITHHELD creep stream says nothing about who
        // killed a hero, and the parser emits this one before it reaches that
        // verdict (SPEC-0041). Tying the two together would lose the deaths on
        // exactly the matches whose ownership was ambiguous.
        const heroDeaths = await readJsonl<DerivedHeroDeath>(deathsPath);
        // Read on the same terms as the hero deaths, and for the same reason:
        // a WITHHELD creep stream is a statement about creep ATTACKERS and says
        // nothing about who bought what. Tying purchases to that verdict would
        // lose them on exactly the matches whose ownership was ambiguous
        // (SPEC-0042 §A).
        const itemPurchases = await readJsonl<DerivedItemPurchase>(itemsPath);
        // Read on the same terms as the purchases beside it (SPEC-0044 §A): a
        // withheld creep stream is a statement about creep attackers and says
        // nothing about who used a consumable.
        const itemUses = await readJsonl<DerivedItemUse>(itemUsesPath);
        // And the same again for the two largest (SPEC-0045 §A): whether a
        // creep KILLER could be attributed says nothing about who dealt damage
        // or who carried a modifier, and these two streams drop nothing in the
        // first place.
        const damage = await readJsonl<DerivedDamageEvent>(damagePath);
        const modifiers = await readJsonl<DerivedModifierEvent>(modifiersPath);
        // And once more for the smallest (SPEC-0050 §A) — at most eleven rows,
        // read off entity state, so a withheld creep stream has even less to
        // say about it than about the two above.
        const playerRanks = await readJsonl<DerivedPlayerRank>(ranksPath);
        // And once more for SPEC-0067 §A: entity state again, so the creep
        // verdict has nothing to say about it either. Unlike the ranks this one
        // is a time series, so its size tracks deaths rather than slots.
        const goldLostSteps =
          await readJsonl<DerivedGoldLostStep>(goldLostPath);
        // And once more for Phase 1.1 Tier A: entity state again, and this one
        // is emitted from the POSITION flush loop, so it is complete on exactly
        // the matches whose positions are — which is every match that reaches
        // this line, withheld creep stream or not.
        const resourceSamples =
          await readJsonl<DerivedResourceSample>(resourcesPath);
        // And once more for Phase 1.1 Tier B, on the same emit loop and the
        // same terms — with one fact that has no precedent among its siblings:
        // it is by far the WIDEST stream this parser writes. Match 8916184747
        // banks 25,778 rows holding 537,028 slot entries, 105.7 MB of JSONL,
        // because a row carries every occupied slot of BOTH handle arrays.
        // Read whole rather than streamed, like every stream above it, so the
        // memory cost of a parse now tracks inventory depth as well as match
        // length. Measured 2026-08-22 and stated here rather than discovered
        // later on a disk alert.
        const itemStates =
          await readJsonl<DerivedItemStateSample>(itemStatePath);
        return markers.creepDeathsUnavailable === undefined
          ? {
              positions,
              ...owned,
              heroDeaths,
              itemPurchases,
              itemUses,
              damage,
              modifiers,
              playerRanks,
              goldLostSteps,
              resourceSamples,
              itemStates,
              creepDeaths: await readJsonl<DerivedCreepDeath>(creepsPath),
            }
          : {
              positions,
              ...owned,
              heroDeaths,
              itemPurchases,
              itemUses,
              damage,
              modifiers,
              playerRanks,
              goldLostSteps,
              resourceSamples,
              itemStates,
              creepDeathsUnavailable: markers.creepDeathsUnavailable,
            };
      } finally {
        // The intermediate JSONL is as transient as the `.dem` — nothing reads
        // either file after this line.
        await rm(positionsPath, { force: true });
        await rm(creepsPath, { force: true });
        await rm(deathsPath, { force: true });
        await rm(itemsPath, { force: true });
        await rm(itemUsesPath, { force: true });
        await rm(damagePath, { force: true });
        await rm(modifiersPath, { force: true });
        await rm(ranksPath, { force: true });
        await rm(goldLostPath, { force: true });
        await rm(resourcesPath, { force: true });
        await rm(itemStatePath, { force: true });
      }
    },
  };
}

/**
 * Reads the parser's stdout markers.
 *
 * A malformed census THROWS rather than being dropped: the acquisition loop
 * records a failed parse and keeps the `.dem` for the next run, which is the
 * honest outcome — silently storing a match without a census would be
 * indistinguishable from a match parsed before the census existed.
 */
function readMarkers(stdout: string): ParserMarkers {
  const markers: ParserMarkers = {};
  for (const line of stdout.split("\n")) {
    if (line.startsWith(CREEP_DEATHS_UNAVAILABLE_PREFIX)) {
      markers.creepDeathsUnavailable = line
        .slice(CREEP_DEATHS_UNAVAILABLE_PREFIX.length)
        .trim();
    } else if (line.startsWith(OWNED_UNITS_PREFIX)) {
      markers.ownedUnits = JSON.parse(
        line.slice(OWNED_UNITS_PREFIX.length),
      ) as DerivedOwnedUnit[];
    }
  }
  return markers;
}

async function readJsonl<T>(path: string): Promise<T[]> {
  const text = await readFile(path, "utf8");
  return text
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T);
}

/**
 * The parser's marker for "positions are sound, creep deaths could not be
 * attributed", on stdout with exit code 0.
 *
 * An exit code would be the obvious protocol and it does not survive: `go run`
 * does not propagate the child's code, exiting 1 for any non-zero child and
 * printing "exit status N" to its own stderr (measured 2026-08-05, after
 * shipping exactly that and watching it read as a plain failure). Stdout passes
 * through untouched, so the marker lives there.
 *
 * Exported for `parserContract.test.ts`, which checks it against
 * `services/replay-parser/contract.json` — the same file the Go side reads.
 * The literal used to exist twice in two languages with nothing holding the
 * copies together.
 */
export const CREEP_DEATHS_UNAVAILABLE_PREFIX = "creep-deaths-unavailable: ";

/**
 * The ownership census, on the same channel and for the same reason — one JSON
 * array on one line. It is emitted even when the creep stream is withheld,
 * because that is the case where it explains the most.
 *
 * Exported for the same contract test as the prefix above.
 */
export const OWNED_UNITS_PREFIX = "owned-units: ";

interface ParserMarkers {
  /** Present only when the parser withheld the creep stream, and says why. */
  creepDeathsUnavailable?: string;
  /** Absent when the parser predates the census; `[]` when nobody owned one. */
  ownedUnits?: DerivedOwnedUnit[];
}

/**
 * How long one replay may take before the parse is treated as wedged.
 *
 * Not a calibrated threshold and it owes no fire rate: it is an upper bound on
 * a measured quantity rather than a judgement about when to speak. SPEC-0037's
 * first bulk run measured ~33 s/match cold and ~13 s/match warm over 149
 * replays, so five minutes is roughly ten times the worst observed. A parse
 * that reaches it is not slow, it is stuck.
 */
export const PARSE_TIMEOUT_MS = 5 * 60_000;

/** How long the `go run` wrapper gets to exit on SIGTERM before SIGKILL. */
const KILL_GRACE_MS = 5_000;

/**
 * How the parser process is started. Injected so the timeout and the marker
 * protocol can be tested at all: the real one needs the Go toolchain, a 56 MB
 * replay, and — for the branch that matters most — a parse that never ends.
 */
export type SpawnParser = (
  moduleDir: string,
  parserArgs: string[],
  // stdin is `ignore`d — the parser takes a path and reads a file, and giving
  // it a pipe nobody writes to is a handle waiting to be forgotten.
) => ChildProcessByStdio<null, Readable, Readable>;

/**
 * Where the built parser lands. Inside the module, on the same drive as the
 * repo, and gitignored — NOT `os.tmpdir()`, which is the one location the
 * blocking policy is known to treat differently (`go test` binaries are
 * refused from `%TEMP%` and allowed from a `D:` path, measured 2026-08-22).
 */
const BUILT_PARSER_RELATIVE = join(".bin", "replay-parser.exe");

/**
 * Which launch mode works on THIS machine, decided once per process by
 * measurement rather than by assumption, then reused.
 *
 * `null` means "not yet decided". Deliberately process-scoped: the answer is a
 * property of the machine's current policy, and re-deciding it per replay
 * would pay a build per match on a loop whose whole point is bulk.
 */
let launchMode: "built" | "go-run" | null = null;

/**
 * The string the parser prints when asked how to be used. Proof that OUR
 * binary answered — the only thing a smoke test can honestly check.
 */
const PARSER_USAGE_MARKER = "usage: replay-parser";

/**
 * Did the smoke run prove the built binary is allowed to execute?
 *
 * Pure, and split out from the spawning for one reason: this predicate is
 * where the mistake lives. The first version demanded `status === 0` — but
 * `--help` prints usage and exits **2**, so the check failed on a working
 * binary, every run silently fell back to `go run`, and the output was
 * indistinguishable from the policy still blocking. An exit code cannot
 * answer «were you allowed to run»; only output that could not exist unless
 * our code ran can.
 */
export function smokeRunProvesBinaryRuns(smoke: {
  error?: unknown;
  stdout?: string | null;
  stderr?: string | null;
}): boolean {
  if (smoke.error !== undefined) return false;
  return `${smoke.stdout ?? ""}${smoke.stderr ?? ""}`.includes(
    PARSER_USAGE_MARKER,
  );
}

/**
 * Build the parser and prove the result actually runs.
 *
 * The smoke test is the point: the failure mode is at `fork/exec`, AFTER a
 * clean link, so a successful build says nothing. Without running it, a
 * blocked binary would be discovered once per replay, mid-bulk-run.
 */
function builtParserWorks(moduleDir: string): boolean {
  const built = spawnSync(
    "go",
    ["build", "-o", BUILT_PARSER_RELATIVE, "./cmd/replay-parser"],
    {
      cwd: moduleDir,
      stdio: "ignore",
    },
  );
  if (built.status !== 0) return false;
  return smokeRunProvesBinaryRuns(
    spawnSync(join(moduleDir, BUILT_PARSER_RELATIVE), ["--help"], {
      cwd: moduleDir,
      encoding: "utf8",
    }),
  );
}

const spawnGoParser: SpawnParser = (moduleDir, parserArgs) => {
  launchMode ??= builtParserWorks(moduleDir) ? "built" : "go-run";
  return launchMode === "built"
    ? spawn(join(moduleDir, BUILT_PARSER_RELATIVE), parserArgs, {
        cwd: moduleDir,
        stdio: ["ignore", "pipe", "pipe"],
      })
    : spawn("go", ["run", "./cmd/replay-parser", ...parserArgs], {
        cwd: moduleDir,
        stdio: ["ignore", "pipe", "pipe"],
      });
};

/** Resolves with whatever the parser said on stdout beyond its two files. */
function runParser(
  moduleDir: string,
  parserArgs: string[],
  spawnParser: SpawnParser = spawnGoParser,
): Promise<ParserMarkers> {
  return new Promise((resolve, reject) => {
    const child = spawnParser(moduleDir, parserArgs);
    let stderr = "";
    let stdout = "";
    let timedOut = false;
    // The one unbounded wait this loop had. Everything else that leaves the
    // process — the LLM call, OpenDota, the CDN download — carries a deadline,
    // and an unattended weekly run is where a wedged child costs the most: it
    // does not fail, it just never returns, so the run stops making progress
    // without ever stopping.
    const deadline = setTimeout(() => {
      timedOut = true;
      // SIGTERM, then SIGKILL, because the child is `go run` and the parser it
      // launches is a GRANDchild. Killing the wrapper is what frees the loop;
      // a grandchild that outlives it is a leak taken over a stall, and it is
      // bounded by the run ending.
      child.kill();
      setTimeout(() => child.kill("SIGKILL"), KILL_GRACE_MS).unref();
    }, PARSE_TIMEOUT_MS);

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => (stderr += chunk));
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => (stdout += chunk));
    child.on("error", (error) => {
      clearTimeout(deadline);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(deadline);
      if (timedOut) {
        // Named as a timeout rather than as "exited null": the operator's next
        // move differs entirely, and a killed parse must not read as a corrupt
        // replay when the `.dem` is still good.
        reject(
          new Error(
            `replay-parser exceeded ${PARSE_TIMEOUT_MS}ms and was killed` +
              `${stderr.trim() === "" ? "" : `: ${stderr.trim()}`}`,
          ),
        );
        return;
      }
      if (code === 0) {
        try {
          resolve(readMarkers(stdout));
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
        return;
      }
      reject(
        new Error(
          `replay-parser exited ${code}${stderr.trim() === "" ? "" : `: ${stderr.trim()}`}`,
        ),
      );
    });
  });
}
