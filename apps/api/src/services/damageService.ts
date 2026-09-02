import {
  heroName,
  summariseMatchDamage,
  type HeroDamageSummary,
  type UnattributedDamage,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";
import type { DerivedReplayReader } from "../corpus/derivedReplayReader";
import { readParsedReplay } from "../corpus/readDerivedPlayback";

/**
 * The match damage view (SPEC-0046 §D) — a report companion with the same hard
 * contract as the episode reconstruction (SPEC-0072): **ZERO vendor calls**. The match comes from the
 * Postgres cache, the damage from `match_replay_derived`, and the absence of
 * either is a `coverage` answer rather than a fetch.
 *
 * `no-damage-stream` is the one worth reading twice. It means the row was
 * banked before SPEC-0045 — «nobody looked» — and it is deliberately NOT the
 * same answer as a match where nobody dealt damage, which cannot happen. The
 * read edge keeps the two apart all the way from the parser; this is where a
 * careless service would flatten them into an empty table.
 */

export type DamageCoverage =
  "ok" | "no-match" | "no-parse" | "no-damage-stream";

/** A hero's row with the display name attached, so the web stays thin. */
export interface DamageResponseHero extends HeroDamageSummary {
  heroName: string;
  /**
   * SPEC-0075 Phase 2: the side, off the same cached match this service
   * already maps — team GROUPING is presentation the web could not do
   * without it. Absent only for a hero id the cached roster does not carry
   * (a malformed row, not a normal state).
   */
  isRadiant?: boolean;
  /** The row's owner, so a signed-in viewer can be shown their own row. */
  steamAccountId?: number;
}

export interface MatchDamageResult {
  coverage: DamageCoverage;
  heroes: DamageResponseHero[];
  /** Damage Valve itself credits to no hero — creeps, towers, neutrals. */
  unattributed: UnattributedDamage[];
  events: number;
}

export async function buildMatchDamage(
  deps: { cache: VendorCache; replays?: DerivedReplayReader },
  matchId: number,
): Promise<MatchDamageResult> {
  const none = (coverage: DamageCoverage): MatchDamageResult => ({
    coverage,
    heroes: [],
    unattributed: [],
    events: 0,
  });

  const rawMatch = await deps.cache.getMatch(matchId);
  if (rawMatch === undefined || rawMatch === null) return none("no-match");
  const match = mapStratzMatch(rawMatch);

  if (deps.replays === undefined) return none("no-parse");
  // `getStreams` (01.5-06) — a narrow SELECT of the one column this service
  // reads, never the composed payload that OOM-killed Postgres on a
  // fully-banked row (STATE.md, 2026-08-29). See its own doc comment for
  // why `positions` still shows up on the returned object without being
  // asked for.
  const raw = await deps.replays.getStreams(matchId, ["damage"]);
  if (raw === undefined) return none("no-parse");

  // One shared door into a stored row (SPEC-0043 §D), so this service and the
  // report path cannot disagree about what a row carries.
  const parsed = readParsedReplay(raw, match);
  if (parsed?.damage === undefined) return none("no-damage-stream");

  // One stream in, one summary out: since SPEC-0058 the attribution rides on
  // the damage entries themselves (`damageSource`), so there is no second
  // stream to read and no ownership table for two callers to disagree about.
  const summary = summariseMatchDamage(
    parsed.damage,
    match.players.map((player) => player.heroId),
  );
  const byHeroId = new Map(
    match.players.map((player) => [player.heroId, player]),
  );
  return {
    coverage: "ok",
    heroes: summary.heroes.map((hero) => {
      const player = byHeroId.get(hero.heroId);
      return {
        ...hero,
        heroName: heroName(hero.heroId),
        ...(player === undefined
          ? {}
          : {
              isRadiant: player.isRadiant,
              steamAccountId: player.steamAccountId,
            }),
      };
    }),
    unattributed: [...summary.unattributed],
    events: summary.events,
  };
}
