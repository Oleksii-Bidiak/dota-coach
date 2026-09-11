import {
  heroName,
  defaultMatchWindow,
  summariseDamageMatrix,
  summariseMatchDamage,
  timeInWindow,
  type DamageMatrix,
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
  /**
   * «Хто кому і чим» (07.1-07 Task 4) — BESIDE `heroes`, never instead of
   * it. The per-hero rows are what a reader checks the page against their
   * own client with, and `unattributed` is the line that says what Valve
   * credits to nobody; the matrix adds the third fact neither of them
   * carries, which is WHICH ability did it and whose it was.
   */
  matrix: DamageMatrix;
}

/**
 * @param window optional (07.1-07 Task 4). Absent is the whole match and is
 * byte-identical to this service before the window existed, plus the new
 * `matrix` field. A HALF-given window fills its missing side from
 * `defaultMatchWindow` — the damage stream's own observed bounds — rather
 * than an unbounded infinity, exactly as `effectsService` does, so a caller
 * that narrows one handle still gets a real bound on the other.
 */
export async function buildMatchDamage(
  deps: { cache: VendorCache; replays?: DerivedReplayReader },
  matchId: number,
  window?: { fromSeconds?: number; toSeconds?: number },
): Promise<MatchDamageResult> {
  const none = (coverage: DamageCoverage): MatchDamageResult => ({
    coverage,
    heroes: [],
    unattributed: [],
    events: 0,
    // The finder's own empty answer, never a hand-built literal: the three
    // hole pairs carry `stream` names this file would otherwise restate, and
    // a restated name is a name that can drift from the one the screen reads.
    matrix: summariseDamageMatrix([], []),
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

  const heroIds = match.players.map((player) => player.heroId);
  // The window is applied ONCE, here, and both finders read the result.
  // `summariseDamageMatrix` takes a window of its own and `summariseMatchDamage`
  // does not, so a service that passed the window to one and filtered for the
  // other would have two places deciding which entries exist — and the two
  // numbers on the screen must describe the same set of events or the reader
  // is being shown a matrix that does not add up to the totals above it.
  const bounds = defaultMatchWindow(parsed.damage);
  const resolvedWindow =
    window === undefined
      ? undefined
      : {
          fromSeconds: window.fromSeconds ?? bounds.fromSeconds,
          toSeconds: window.toSeconds ?? bounds.toSeconds,
        };
  const inWindow =
    resolvedWindow === undefined
      ? parsed.damage
      : parsed.damage.filter((event) =>
          timeInWindow(event.timeSeconds, resolvedWindow),
        );

  // One stream in, one summary out: since SPEC-0058 the attribution rides on
  // the damage entries themselves (`damageSource`), so there is no second
  // stream to read and no ownership table for two callers to disagree about.
  const summary = summariseMatchDamage(inWindow, heroIds);
  const matrix = summariseDamageMatrix(inWindow, heroIds);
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
    matrix,
  };
}
