import { readFile, rm } from "node:fs/promises";

import type {
  DerivedCreepDeath,
  DerivedDamageEvent,
  DerivedGoldLostStep,
  DerivedItemPurchase,
  DerivedItemUse,
  DerivedModifierEvent,
  DerivedHeroDeath,
  DerivedOwnedUnit,
  DerivedOwnedUnitSample,
  DerivedPlayerRank,
  DerivedPositionSample,
  DerivedResourceSample,
  DerivedHealEvent,
  DerivedAbilityCast,
  DerivedAbilityTrigger,
  DerivedCriticalDamage,
  DerivedPlayerStatsEvent,
  DerivedTeamBuildingKill,
  DerivedKillStreak,
  DerivedMultiKill,
  DerivedBuyback,
  DerivedFirstBlood,
  DerivedGameStateEvent,
  DerivedMatchMetadataPlayer,
  DerivedGameEvent,
} from "@dotacoach/core";

import { spawnGoParser, type SpawnParser } from "./goParserLauncher";

/**
 * Running the Go/manta parser over one `.dem` (SPEC-0037 §C, ADR-0016).
 *
 * A port rather than a direct spawn so the acquisition loop is testable
 * without a 56 MB replay and a compiled binary — the branch that matters most
 * there (a parse that throws must still delete the file) is precisely the one
 * that is impossible to exercise with a real parser that works.
 *
 * Which binary actually runs, and how that choice is measured rather than
 * assumed, lives in `./goParserLauncher` — shared by this file and by
 * `apps/api/src/scripts/replaySchemaDump.ts`, the other caller that needs the
 * same answer.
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
 * - `2026-09-01.message-layer` — Phase 1.5, 01.5-04 (D-02). Reads the
 *   GAME-EVENTS layer, `CMsgSource1LegacyGameEvent` resolved through the
 *   replay's own `CMsgSource1LegacyGameEventList` descriptor table — 364
 *   event names declared per replay, none known to a compiled proto, so the
 *   key SET this stream carries is dynamic per event (01.5-04 decoded it;
 *   this bump is the first parse run that banks it). Nothing else moves:
 *   every prior stream's output is byte-for-byte unchanged. This is the
 *   SECOND `PARSER_VERSION` bump this phase, named in advance immediately
 *   below — together the two entries name BOTH message-layer streams this
 *   phase added (`matchMetadataPlayers`, `gameEvents`); nothing re-parses
 *   between them, so the cost of having two is zero.
 *
 *   Measured on match 8887112482 (01.5-04): the game-events JSONL is
 *   159,556 bytes / 787 events against that same replay's existing derived
 *   payload of 80,017,246 bytes — 0.20% against the 20% bound frozen in
 *   `docs/REPLAY-FIELD-BARS.md` § "The game-events payload budget
 *   (01.5-04)" before this measurement ran. No lever was needed; the full
 *   364-name stream is banked, unbounded.
 * - `2026-09-01.match-metadata` — Phase 1.5, 01.5-03 (D-01/D-04). Reads the
 *   post-match SCOREBOARD, `OnCDOTAMatchMetadataFile` — ten rows per replay,
 *   keyed by match and player. This is the FIRST stream this parser reads off
 *   the message layer rather than the combat log or entity state (01.5-02
 *   decoded it; this bump is the first parse run that banks it). Nothing else
 *   moves: every prior stream's output is byte-for-byte unchanged.
 *
 *   Two `PARSER_VERSION` bumps in this phase are correct, not a mistake —
 *   01.5-04 bumps again for the game-events layer, named immediately ABOVE
 *   this entry (the current value, `2026-09-01.message-layer`, sits ahead
 *   of this changelog list in reading order once it landed). Nothing
 *   re-parses between them, so the cost of having two is zero and each
 *   bump names exactly what changed.
 *
 *   STATE.md already records the 2026-08-29 bump immediately below as having
 *   inflated staleness counts (every row banked before it now reads stale
 *   against `staleDerived`, whether or not it actually lost data). This bump
 *   compounds that same known bias rather than creating a new one — a row
 *   banked before `2026-09-01.match-metadata` was never wrong, it simply
 *   predates a stream nobody asked it to carry.
 * - `2026-08-29.stream-column-mapping` — 01.4-07 Task 2. Not a parser change
 *   at all: the Go binary's JSONL output is byte-for-byte unchanged. What
 *   changed is `postgresReplayStore.ts`'s `streamColumnValues()`, which built
 *   its `.values()`/`.set()` object keyed by the PAYLOAD key (`heals`)
 *   instead of the `matchReplayDerived` PROPERTY name (`heal`) — the two
 *   diverge on nine of the eleven SPEC-0086 streams. Drizzle silently drops a
 *   property it does not recognise rather than rejecting it, so every write
 *   since those streams shipped (01.3-08/09) banked `NULL` into `heal`,
 *   `ability_cast`, `ability_trigger`, `team_building_kill`, `kill_streak`,
 *   `multi_kill`, `buyback`, `first_blood` and `game_state` regardless of
 *   what the parser actually produced — with `stream_manifest` still
 *   (correctly) naming all nine as attempted, since the manifest is built
 *   from the version alone and never consulted the broken write. Bumped per
 *   this constant's own third case above ("a different value for the same
 *   input") — the input is identical, the STORED value is not. `hasDerived`
 *   stays unextended; `staleDerived`/`--refresh-stale` is the door back in
 *   for every row banked at `2026-08-24.combatlog-floor-eleven` or later.
 * - `2026-08-24.death-fields-and-owned-units` — SPEC-0086 Tasks 1–3 (01.3-09),
 *   parts 2 and 3 of the read floor. Two changes:
 *
 *   `heroDeath` widens from 7 to 38 json tags — every one of the 35 fields
 *   `DOTA_COMBATLOG_DEATH` carries is now read (34 mapped, `type` excluded
 *   as the discriminator). `classify()` is provably unchanged: same four
 *   parameters, same six cases in the same order.
 *
 *   `ownedUnitSample` is a NEW per-second stream — which specific unit, by
 *   identity, a hero owned at a given second, beside the aggregate
 *   `ownedUnits` census this does not replace. Measured on the probe replay
 *   (8916184747): 43,336 rows, 4.36 MB — under the 10 MB sanity bound, and
 *   small against the 2.01 MB `positions` stream it rides the same flush
 *   loop as.
 *
 *   `hasDerived` stays UNEXTENDED for both, on this list's own convention —
 *   the `stream_manifest` column (Plan 07, 01.3-07) is what answers "did
 *   this parser version attempt this stream" now, not a key-existence test
 *   here. `pnpm replay:reparse-local` reaches the sixteen `.dem` still on
 *   disk and nothing else. No consumer reads `ownedUnitSample`:
 *   `ownedUnitSampleHasNoConsumer.test.ts` pins that.
 * - `2026-08-24.combatlog-floor-eleven` — SPEC-0086, D-13 part 1 (01.3-08).
 *   (The plan drafted this bullet under `2026-08-25`; execution landed on
 *   2026-08-24, so the string takes the real date rather than the drafted
 *   one — the convention is date-prefixed, never a sequence number, so
 *   there is nothing to keep synchronised between plan and code here.)
 *   Eleven new streams and nothing else moves: `heals`, `abilityCasts`,
 *   `abilityTriggers`, `criticalDamage`, `playerStats`, `teamBuildingKills`,
 *   `killStreaks`, `multiKills`, `buybacks`, `firstBloods`, `gameStates` —
 *   the eleven combat-log types this parser had been observing and never
 *   reading. Measured on the probe replay (8916184747): 9,755 + 1,459 +
 *   315 + 179 (the remaining eight combined) = 11,708 entries, **+16.0% of
 *   this replay's combat-log entries, with `HEAL` alone 83% of that share**
 *   — the D-13 prediction this bump makes falsifiable, per-type, in
 *   `docs/specs/0086-the-read-floor.md` § Results.
 *
 *   `hasDerived` stays unextended, so no banked row is re-queued for a
 *   download it does not need; `pnpm replay:reparse-local` is the door to
 *   the sixteen `.dem` still on disk. No consumer reads any of the eleven —
 *   `resourceSampleHasNoConsumer.test.ts` pins that.
 * - `2026-08-24.item-state-descriptors` — SPEC-0085 (01.3-06). `itemStates`
 *   re-encoded: the possession stream splits into a per-match DESCRIPTOR
 *   table and a per-tick DELTA, with `kind`, `slot`, `className`,
 *   `playerOwnerId`, `manaCost`, `cooldownLength` and `level` written once
 *   per distinct tuple per hero instead of on every tick. **This is the
 *   FIRST bump in this list where a row banked at the PREVIOUS version can
 *   no longer be read at all** — the read edge (`readDerivedPlayback.ts`)
 *   refuses the pre-SPEC-0085 shape with a `DerivedReplayShapeError` naming
 *   `pnpm replay:reparse-local` by name, rather than silently accepting
 *   both shapes.
 *
 *   Measured on the probe replay 8916184747, through the built parser
 *   directly (both sinks, before any database row was touched): 537,028
 *   slot entries (zero data loss against the previous version's own count),
 *   zero dangling refs, 1,035 descriptors (one per ~519 slot entries, far
 *   under the SPEC-0085 kill-rule budget), and **39.9 MB of combined
 *   `itemStates` + `itemStateDescriptors` JSONL against the 105.7 MB the
 *   entry below this one records for the old single-file shape — a 62.3%
 *   reduction, measured before any row of the 2 GB table was touched.**
 *
 *   `hasDerived` stays unextended, so the population is unchanged from every
 *   entry above it. `pnpm replay:reparse-local` reaches all sixteen rows
 *   still carrying `itemStates` — the same sixteen every prior bump in this
 *   list has reached, since the stream is still 16-of-1,178.
 * - `2026-08-24.hero-armour-and-resistance` — the mitigation view's two
 *   missing inputs (Plan 04, 01.3-04, SPEC-0086 §4), and the SECOND bump in
 *   this list that adds NO stream: `m_flPhysicalArmorValue` and
 *   `m_flMagicalResistanceValue` ride the `resourceSample` rows that already
 *   existed, two more columns on the same 25,778 rows rather than a sixth
 *   stream duplicating their `heroId`/`timeSeconds` keys.
 *
 *   Neither field carries a verdict — `docs/DATA-VERDICTS.md` gains no row
 *   for either name, no unit, no percentage-versus-fraction reading, nothing
 *   about what a sampled `-1` armour is. Both were grepped present on all TEN
 *   `CDOTA_Unit_Hero_*` classes of `docs/generated/replay-schema.json` before
 *   the read was written; none was recalled.
 *
 *   **Size note, arithmetic rather than measurement**: two `float64` columns
 *   on ~25,800 rows a match is on the order of 50 bytes a row — roughly
 *   1.3 MB a match and ~21 MB across the sixteen `.dem` on disk.
 *
 *   Measured at the bump, `pnpm replay:reparse-local` over the sixteen
 *   `.dem` on disk: 16 of 16 matches re-parsed successfully, 16 of 16 banked
 *   rows stamped with this version carry both `physicalArmor` and
 *   `magicalResistance`; over match 8916184747's 25,778 `resourceSamples`
 *   rows, `physicalArmor` ranges −2…2 across 5 distinct values and
 *   `magicalResistance` sits at a single distinct value, 25, across all ten
 *   heroes. Per-hero, EACH of the two properties holds exactly ONE distinct
 *   value for the whole match — `physicalArmor` varies BY HERO (10 heroes,
 *   {−2,−1,0,0,0,0,0,1,1,2}) but never WITHIN one hero's own 25,778-second
 *   span. Stated as the measured fact it is, on this one match, and no
 *   more: not a claim that either property is static by rule, and no
 *   meaning attached to what a static-looking reading is worth.
 *
 *   Reachable only from a `.dem`, so the population is the replays still on
 *   disk plus every future acquisition; `hasDerived` stays unextended and
 *   `pnpm replay:reparse-local` is the door to the rows already held.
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
export const PARSER_VERSION = "2026-09-01.message-layer";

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

/**
 * The raw WIRE shape of `itemStates` since SPEC-0085 (01.3-06) — the VOLATILE
 * half only. Deliberately NOT `DerivedItemStateSample`: that type is the
 * RE-JOINED domain view `readDerivedPlayback.ts` produces, and using it here
 * would claim this raw JSONL line already carries `className`/`kind`/etc.,
 * which it no longer does. This type describes what the parser actually
 * writes to disk and what gets stored, verbatim, into the `raw` jsonb.
 */
interface ItemStateDeltaRaw {
  ref: number;
  cooldown: number | null;
  frozenCooldown: boolean | null;
  indefiniteCooldown: boolean | null;
}

interface ItemStateSampleRaw {
  timeSeconds: number;
  heroId: number;
  slots: ItemStateDeltaRaw[];
}

/**
 * The raw WIRE shape of `itemStateDescriptors` since SPEC-0085 (01.3-06) —
 * the STATIC half, minted once per distinct tuple per hero. Read back and
 * re-joined with `ItemStateDeltaRaw` at the read edge; this file only carries
 * it from the parser's JSONL sink into the stored payload, unread and
 * uninterpreted.
 */
interface ItemStateDescriptorRaw {
  ref: number;
  heroId: number;
  kind: string;
  slot: number;
  className: string;
  level: number | null;
  manaCost: number | null;
  cooldownLength: number | null;
  playerOwnerId: number | null;
}

export function createGoReplayParser(
  moduleDir: string,
  outPathFor: (demPath: string) => string,
  log: (message: string) => void = () => {},
  spawnParser?: SpawnParser,
  /**
   * Task 1/4 (01.3-10, D-10). Folds the census collector onto this SAME
   * parse instead of a second read of the replay stream. Handed a CALLBACK
   * rather than added to the payload `parse()` returns, deliberately:
   * `putDerived` (postgresReplayStore.ts) throws only on an ARRAY under a
   * key it does not register in `DERIVED_STREAMS` and sweeps everything
   * else into `raw` residue with nothing failing — a census on the payload
   * is an OBJECT, so it would be silently banked into
   * `match_replay_derived` on every ordinary parse. When undefined,
   * `--census-out` is not passed and behaviour is byte-for-byte what it was
   * before this parameter existed — no flag, no file, no callback — which
   * is the property that keeps this change reviewable.
   *
   * A throwing observer is logged and ignored (01.4-07): the inventory it
   * feeds is regenerable at 0 vendor calls (`pnpm replay:inventory`) while
   * the replay it observed is not (ADR-0013), so a census failure must never
   * be able to discard a fully-downloaded, fully-parsed payload — the exact
   * loss 01.4-03 measured on two irreplaceable ids.
   */
  observeCensus?: (census: unknown, demPath: string) => Promise<void> | void,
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
      // SPEC-0085 (01.3-06). The descriptor sink is REQUIRED whenever the
      // sample sink is asked for — the Go binary itself refuses to run
      // without it (main.go) — so the two paths are always passed together.
      const itemStateDescriptorsPath = `${positionsPath}.item-state-descriptors`;
      // SPEC-0086 Task 2 (01.3-09). The time-aware ownership stream, on the
      // resource/item-state sinks' own per-second terms.
      const ownedUnitSamplesPath = `${positionsPath}.owned-unit-samples`;
      // Task 1/4 (01.3-10, D-10). The folded census sink. Always computed
      // (a bare path string costs nothing) but only PASSED to the parser
      // when observeCensus is supplied — see the flag construction below.
      const censusPath = `${positionsPath}.census`;
      // SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor sinks.
      const healPath = `${positionsPath}.heal`;
      const abilityPath = `${positionsPath}.ability`;
      const abilityTriggerPath = `${positionsPath}.ability-trigger`;
      const criticalDamagePath = `${positionsPath}.critical-damage`;
      const playerStatsPath = `${positionsPath}.player-stats`;
      const teamBuildingKillPath = `${positionsPath}.team-building-kill`;
      const killstreakPath = `${positionsPath}.killstreak`;
      const multikillPath = `${positionsPath}.multikill`;
      const buybackPath = `${positionsPath}.buyback`;
      const firstBloodPath = `${positionsPath}.first-blood`;
      const gameStatePath = `${positionsPath}.game-state`;
      // Phase 1.5, 01.5-03 (D-01/D-04). The message-layer scoreboard sink.
      const matchMetadataPath = `${positionsPath}.match-metadata`;
      // Phase 1.5, 01.5-04 (D-02). The message-layer game-events sink.
      const gameEventsPath = `${positionsPath}.game-events`;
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
                "--item-state-descriptors-out",
                itemStateDescriptorsPath,
                "--owned-unit-samples-out",
                ownedUnitSamplesPath,
                // Task 1/4 (01.3-10, D-10). Only passed when a caller
                // supplied observeCensus — a caller that did not ask pays
                // nothing: no flag, no file written, no callback invoked.
                ...(observeCensus === undefined
                  ? []
                  : ["--census-out", censusPath]),
                "--heal-out",
                healPath,
                "--ability-out",
                abilityPath,
                "--ability-trigger-out",
                abilityTriggerPath,
                "--critical-damage-out",
                criticalDamagePath,
                "--player-stats-out",
                playerStatsPath,
                "--team-building-kill-out",
                teamBuildingKillPath,
                "--killstreak-out",
                killstreakPath,
                "--multikill-out",
                multikillPath,
                "--buyback-out",
                buybackPath,
                "--first-blood-out",
                firstBloodPath,
                "--game-state-out",
                gameStatePath,
                // Phase 1.5, 01.5-03 (D-01/D-04).
                "--match-metadata-out",
                matchMetadataPath,
                // Phase 1.5, 01.5-04 (D-02).
                "--game-events-out",
                gameEventsPath,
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
        // same terms. SPEC-0085 (01.3-06) split this stream in two: the
        // VOLATILE per-tick delta here, and the STATIC per-hero descriptor
        // table beside it — the pair together replaced 105.7 MB of JSONL for
        // one match (8916184747) with 39.9 MB, measured through the built
        // parser before any row of the 2 GB table was touched (see the
        // PARSER_VERSION changelog entry above). Read whole rather than
        // streamed, like every stream above it, so the memory cost of a parse
        // still tracks inventory depth as well as match length.
        const itemStates = await readJsonl<ItemStateSampleRaw>(itemStatePath);
        // The static half. Small by construction — a match holds at most a
        // few hundred distinct (hero, slot, class, level, manaCost,
        // cooldownLength, owner) tuples across its whole span — and it is
        // stored VERBATIM, unread and uninterpreted, the way every stream
        // above it is: this file only carries bytes from the parser's JSONL
        // sink into the payload the database stores.
        const itemStateDescriptors = await readJsonl<ItemStateDescriptorRaw>(
          itemStateDescriptorsPath,
        );
        // SPEC-0086 Task 2 (01.3-09). Emitted from the SAME position flush
        // loop as the resource/item-state streams above, so it is complete
        // on exactly the matches whose positions are — withheld creep
        // stream or not.
        const ownedUnitSamples =
          await readJsonl<DerivedOwnedUnitSample>(ownedUnitSamplesPath);
        // SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor streams,
        // on the same terms as damage/modifiers above: whether a creep
        // KILLER could be attributed says nothing about who healed, cast,
        // bought back or when the game changed state, so none of these
        // eleven is tied to the withheld-creep-stream branch below.
        const heals = await readJsonl<DerivedHealEvent>(healPath);
        const abilityCasts = await readJsonl<DerivedAbilityCast>(abilityPath);
        const abilityTriggers =
          await readJsonl<DerivedAbilityTrigger>(abilityTriggerPath);
        const criticalDamage =
          await readJsonl<DerivedCriticalDamage>(criticalDamagePath);
        const playerStats =
          await readJsonl<DerivedPlayerStatsEvent>(playerStatsPath);
        const teamBuildingKills =
          await readJsonl<DerivedTeamBuildingKill>(teamBuildingKillPath);
        const killStreaks = await readJsonl<DerivedKillStreak>(killstreakPath);
        const multiKills = await readJsonl<DerivedMultiKill>(multikillPath);
        const buybacks = await readJsonl<DerivedBuyback>(buybackPath);
        const firstBloods = await readJsonl<DerivedFirstBlood>(firstBloodPath);
        const gameStates =
          await readJsonl<DerivedGameStateEvent>(gameStatePath);
        // Phase 1.5, 01.5-03 (D-01/D-04). Emitted from the message layer, a
        // one-shot per-replay callback, not the flush loop above — but on
        // the same "whether a creep KILLER could be attributed says
        // nothing about this stream" terms as the eleven read-floor
        // streams beside it.
        const matchMetadataPlayers =
          await readJsonl<DerivedMatchMetadataPlayer>(matchMetadataPath);
        // Phase 1.5, 01.5-04 (D-02). Emitted off the SAME message-layer
        // callback family as matchMetadataPlayers above, on the identical
        // "whether a creep KILLER could be attributed says nothing about
        // this stream" terms.
        const gameEvents = await readJsonl<DerivedGameEvent>(gameEventsPath);
        // Task 1/4 (01.3-10, D-10). Read and handed to the CALLBACK, AFTER
        // every other stream and BEFORE the payload is returned — and
        // deliberately NEVER added as a key on the object this function
        // returns; see the observeCensus parameter's own comment for why.
        //
        // Task 1 (01.4-07). Guarded end to end — the read, the parse, and
        // the callback itself all sit inside the same try, because every
        // one of them is still "the census going wrong", never "the replay
        // going wrong". 01.4-03 measured this exact throw (the entity
        // inventory's 6 MB byte bound) discarding two fully-parsed,
        // fully-downloaded replays before `putDerived` was ever reached.
        // The census is a side effect; the payload below is the product,
        // and a side effect must never be able to destroy the thing it
        // rides along with. Deliberately NOT widened to cover any stream
        // read above this line — a failure reading positions/deaths/damage
        // is a real parse defect and must still fail loud.
        if (observeCensus !== undefined) {
          try {
            const censusRaw = await readFile(censusPath, "utf8");
            await observeCensus(JSON.parse(censusRaw) as unknown, demPath);
          } catch (error) {
            log(
              `${demPath}: census observer failed, derived row banked ` +
                `anyway — ${error instanceof Error ? error.message : String(error)}`,
            );
          }
        }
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
              itemStateDescriptors,
              ownedUnitSamples,
              heals,
              abilityCasts,
              abilityTriggers,
              criticalDamage,
              playerStats,
              teamBuildingKills,
              killStreaks,
              multiKills,
              buybacks,
              firstBloods,
              gameStates,
              matchMetadataPlayers,
              gameEvents,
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
              itemStateDescriptors,
              ownedUnitSamples,
              heals,
              abilityCasts,
              abilityTriggers,
              criticalDamage,
              playerStats,
              teamBuildingKills,
              killStreaks,
              multiKills,
              buybacks,
              firstBloods,
              gameStates,
              matchMetadataPlayers,
              gameEvents,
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
        await rm(itemStateDescriptorsPath, { force: true });
        await rm(ownedUnitSamplesPath, { force: true });
        await rm(censusPath, { force: true });
        await rm(healPath, { force: true });
        await rm(abilityPath, { force: true });
        await rm(abilityTriggerPath, { force: true });
        await rm(criticalDamagePath, { force: true });
        await rm(playerStatsPath, { force: true });
        await rm(teamBuildingKillPath, { force: true });
        await rm(killstreakPath, { force: true });
        await rm(multikillPath, { force: true });
        await rm(buybackPath, { force: true });
        await rm(firstBloodPath, { force: true });
        await rm(gameStatePath, { force: true });
        await rm(matchMetadataPath, { force: true });
        await rm(gameEventsPath, { force: true });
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
