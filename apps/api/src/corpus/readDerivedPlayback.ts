import {
  mapReplayDerived,
  repairKillerKind,
  type DerivedCreepDeath,
  type DerivedHeroDeath,
  type DerivedItemPurchase,
  type DerivedItemUse,
  type DerivedOwnedUnit,
  type Match,
  type MatchPlayback,
  type ParsedReplay,
} from "@dotacoach/core";
import { z } from "zod";

/**
 * The edge for our own parser's output (SPEC-0037 ⚠ Q2).
 *
 * `packages/core` carries no runtime dependencies, so the mapper there takes a
 * typed input and this module is where an untyped jsonb row becomes that type.
 * The stored payload is ours rather than a vendor's, but it still crossed a
 * database and a schema migration to get here, and "we wrote it" is not the
 * same as "it is the shape we think".
 *
 * The roster comes from the cached match, not from the replay: a `.dem`
 * identifies heroes, and only the match payload knows the people behind them.
 */

const derivedSchema = z.object({
  positions: z.array(
    z.object({
      timeSeconds: z.number(),
      heroId: z.number(),
      x: z.number(),
      y: z.number(),
    }),
  ),
});

const creepDeathsSchema = z.object({
  creepDeaths: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        target: z.string(),
        attackerHeroId: z.number(),
        attackerIsIllusion: z.boolean(),
        isDeny: z.boolean(),
        value: z.number(),
        lastHits: z.number(),
        eventLocation: z.number(),
        neutralCampType: z.number(),
        // Optional, and listed rather than left out: a zod object STRIPS keys
        // it does not name, so omitting this would silently discard the one
        // field that says a hero's own unit made the kill while the hero was
        // somewhere else.
        attackerUnit: z.string().optional(),
      }),
    )
    .optional(),
});

const heroDeathsSchema = z.object({
  heroDeaths: z
    .array(
      z.object({
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        victimHeroId: z.number(),
        // The closed set, enforced here rather than trusted: an unrecognised
        // kind means the parser learned a class the reader does not know, and
        // banking it silently is how a corpus that cannot be re-acquired ends
        // up holding a value nothing can interpret.
        killerKind: z.enum([
          "hero",
          "dominated-neutral",
          "summon",
          "wild-neutral",
          "lane-creep",
          "tower",
          "other",
        ]),
        killerTeam: z.number(),
        killerUnit: z.string(),
        // Optional, and listed rather than left out — a zod object STRIPS keys
        // it does not name, and this is the field the whole spec is for.
        killerHeroId: z.number().optional(),
      }),
    )
    .optional(),
});

const ownedUnitsSchema = z.object({
  ownedUnits: z
    .array(
      z.object({
        class: z.string(),
        // Optional AND listed, for the reason the two schemas above carry the
        // same note: a zod object strips keys it does not name.
        label: z.string().optional(),
        ownerHeroId: z.number(),
        instances: z.number(),
      }),
    )
    .optional(),
});

const itemPurchasesSchema = z.object({
  itemPurchases: z
    .array(
      z.object({
        timeSeconds: z.number(),
        // Not `.nonnegative()` — a pre-horn buy is NEGATIVE by design and is
        // the starting-item decision (SPEC-0042 §A). A bound here would drop
        // exactly the records the stream exists for.
        clockSeconds: z.number(),
        // Valve's key, never a number: the replay's own id space is not
        // STRATZ's (replay 43 is `item_branches`, STRATZ 43 is the sentry).
        item: z.string(),
        buyerHeroId: z.number(),
      }),
    )
    .optional(),
});

const itemUsesSchema = z.object({
  itemUses: z
    .array(
      z.object({
        timeSeconds: z.number(),
        // Unbounded for the same reason as its sibling above: the two streams
        // share one clock convention, and a bound here would make them
        // disagree about the same match.
        clockSeconds: z.number(),
        // `inflictor_name` — already a Valve key on the wire, unlike a
        // purchase's item, which arrives as a name-table index.
        item: z.string(),
        userHeroId: z.number(),
      }),
    )
    .optional(),
});

export class DerivedReplayShapeError extends Error {
  constructor(matchId: number, detail: string) {
    super(
      `derived replay for match ${matchId} has an unexpected shape: ${detail}`,
    );
    this.name = "DerivedReplayShapeError";
  }
}

function describe(issues: { path: PropertyKey[]; message: string }[]): string {
  return issues
    .slice(0, 3)
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
}

/**
 * The same shape check, run BEFORE the row is stored (added 2026-08-08).
 *
 * Validation used to happen only on read, which put the failure in the wrong
 * place: `ReplayParser.parse` returns `unknown` and `putDerived` took
 * `unknown`, so a parser regression banked silently across the corpus and
 * surfaced one report at a time, months later, on rows whose replays had
 * expired and could not be re-acquired.
 *
 * Throwing here costs nothing that matters: `parseAndStore` records a failed
 * attempt and KEEPS the `.dem`, so the next run retries the same replay while
 * it still exists. A refused write is a visible gap; a banked bad row is not.
 */
export function assertDerivedShape(raw: unknown, matchId: number): void {
  const positions = derivedSchema.safeParse(raw);
  if (!positions.success) {
    throw new DerivedReplayShapeError(
      matchId,
      describe(positions.error.issues),
    );
  }
  // Only the creep stream is optional, and only its ABSENCE — a present stream
  // of the wrong shape is the regression this exists to catch.
  const creepDeaths = creepDeathsSchema.safeParse(raw);
  if (!creepDeaths.success) {
    throw new DerivedReplayShapeError(
      matchId,
      describe(creepDeaths.error.issues),
    );
  }
  const heroDeaths = heroDeathsSchema.safeParse(raw);
  if (!heroDeaths.success) {
    throw new DerivedReplayShapeError(
      matchId,
      describe(heroDeaths.error.issues),
    );
  }
  const itemPurchases = itemPurchasesSchema.safeParse(raw);
  if (!itemPurchases.success) {
    throw new DerivedReplayShapeError(
      matchId,
      describe(itemPurchases.error.issues),
    );
  }
  const itemUses = itemUsesSchema.safeParse(raw);
  if (!itemUses.success) {
    throw new DerivedReplayShapeError(matchId, describe(itemUses.error.issues));
  }
}

/**
 * The hero-death stream of a stored row (SPEC-0041).
 *
 * `undefined` for a row written before the parser read hero targets — data,
 * not error, exactly as an absent creep stream is. 90.7% of the corpus has no
 * parse at all, so every consumer handles absence anyway.
 */
export function readDerivedHeroDeaths(
  raw: unknown,
  matchId: number,
): DerivedHeroDeath[] | undefined {
  const parsed = heroDeathsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  // Rows banked by an older parser get their `other` killers re-read against
  // names it has since learned — the corpus holds `dota_fountain` as BOTH
  // `tower` (83 deaths) and `other` (28) under one `parser_version` string,
  // which is the state this repairs. Strictly narrowing, and silent either way:
  // see `repairKillerKind` for why a re-parse is the wrong price to pay here.
  return parsed.data.heroDeaths?.map(repairKillerKind);
}

/**
 * The hero-owned unit census of a stored row (SPEC-0037).
 *
 * Written on every parse since that spec and, until now, never read back — the
 * census was banked for the questions a 57-day-old replay can no longer answer.
 * The first of those questions is here: which hero owned the thing that killed
 * you, when Valve's last-hit counter cannot say because the thing never
 * last-hit anything.
 *
 * `undefined` = a row parsed before the census existed. An EMPTY array is a
 * real answer — no hero controlled a non-hero unit — and the two must not
 * collapse into one.
 */
export function readDerivedOwnedUnits(
  raw: unknown,
  matchId: number,
): DerivedOwnedUnit[] | undefined {
  const parsed = ownedUnitsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.ownedUnits;
}

/**
 * Maps a stored `match_replay_derived` row into the same `MatchPlayback` the
 * playback mapper produces, so a detector cannot tell the sources apart.
 */
export function readDerivedPlayback(
  raw: unknown,
  match: Pick<Match, "matchId" | "durationSeconds" | "players">,
): MatchPlayback {
  const parsed = derivedSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(
      match.matchId,
      describe(parsed.error.issues),
    );
  }
  return mapReplayDerived({
    matchId: match.matchId,
    durationSeconds: match.durationSeconds,
    derived: parsed.data,
    roster: match.players.map((player) => ({
      steamAccountId: player.steamAccountId,
      heroId: player.heroId,
      isRadiant: player.isRadiant,
    })),
  });
}

/**
 * The creep-death stream of a stored row (SPEC-0037 §F).
 *
 * Returns `undefined` for a row written before the parser read the combat log —
 * data, not error, the way an absent playback stream is. The re-acquisition
 * replaces those rows, and until it has, "this source does not carry it" is the
 * true thing to say.
 *
 * Separate from `readDerivedPlayback` because the two answer different
 * questions: that one produces the vendor-shaped `MatchPlayback` a detector
 * reads, while these events are raw parser output that no detector consumes yet
 * — the decode table is built from them, not a finding.
 */
export function readDerivedCreepDeaths(
  raw: unknown,
  matchId: number,
): DerivedCreepDeath[] | undefined {
  const parsed = creepDeathsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.creepDeaths;
}

/**
 * Item purchases as the parser banked them (SPEC-0042 §A).
 *
 * `undefined` on every row parsed before that spec, and it stays that way:
 * `hasDerived` was deliberately NOT extended to require this key, so no banked
 * row is re-queued for a re-download it does not need. "This row predates the
 * stream" is the true thing to say, and an empty array would instead claim the
 * parser looked and found nobody bought anything.
 */
export function readDerivedItemPurchases(
  raw: unknown,
  matchId: number,
): DerivedItemPurchase[] | undefined {
  const parsed = itemPurchasesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.itemPurchases;
}

/**
 * Item uses as the parser banked them (SPEC-0044 §A).
 *
 * Same absence contract as its sibling, and it matters more here: this is the
 * stream that separates «bought none» from «had none», and a `[]` standing in
 * for a row that predates it would answer the second question with a
 * fabricated no. That is precisely the mistake SPEC-0043 shipped once.
 */
export function readDerivedItemUses(
  raw: unknown,
  matchId: number,
): DerivedItemUse[] | undefined {
  const parsed = itemUsesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.itemUses;
}

/**
 * The ONE absence rule for turning a stored row into the analyzer's
 * `ParsedReplay` — shared by the live path (`reportService.loadParsedReplay`)
 * and the measurement harness (`reportCandidates`), because the two diverged
 * once: the harness dropped every stream whenever `creepDeaths` was absent,
 * so a finding could ship, work on the route, and still read as "no change"
 * in the tool that measures the floor — the SPEC-0039 defect wearing a
 * different hat, caught by SPEC-0043 §D.
 *
 * The rule: any one stream present ⇒ a `ParsedReplay`. `creepDeaths` degrades
 * to `[]` (the duel needs 12 contested creeps, so an empty stream is as
 * silent as none), while `heroDeaths`, `itemPurchases` and `itemUses` stay
 * ABSENT when never written — "this parse never looked" must not read as
 * "nothing happened". All four absent ⇒ `undefined`. Throws
 * `DerivedReplayShapeError` on a malformed row: the degradation policy belongs
 * to the caller.
 */
export function readParsedReplay(
  raw: unknown,
  match: Pick<Match, "matchId" | "durationSeconds" | "players">,
): ParsedReplay | undefined {
  const creepDeaths = readDerivedCreepDeaths(raw, match.matchId);
  const heroDeaths = readDerivedHeroDeaths(raw, match.matchId);
  const itemPurchases = readDerivedItemPurchases(raw, match.matchId);
  const itemUses = readDerivedItemUses(raw, match.matchId);
  if (
    creepDeaths === undefined &&
    heroDeaths === undefined &&
    itemPurchases === undefined &&
    itemUses === undefined
  ) {
    return undefined;
  }
  return {
    creepDeaths: creepDeaths ?? [],
    playback: readDerivedPlayback(raw, match),
    ...(heroDeaths === undefined ? {} : { heroDeaths }),
    ...(itemPurchases === undefined ? {} : { itemPurchases }),
    ...(itemUses === undefined ? {} : { itemUses }),
  };
}
