import {
  defaultMatchWindow,
  heroName,
  summariseHealMatrix,
  summariseMatchHealing,
  timeInWindow,
  type HealMatrix,
  type HeroHealingSummary,
  type UnattributedHealing,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";
import type { DerivedReplayReader } from "../corpus/derivedReplayReader";
import { readParsedReplay } from "../corpus/readDerivedPlayback";

/**
 * The match healing view (Phase 7, 07-06) — on `damageService.ts`'s exact
 * template, same hard contract: **ZERO vendor calls**. The match comes from
 * the Postgres cache, the healing from `match_replay_derived`'s `heal`
 * column, and the absence of either is a `coverage` answer rather than a
 * fetch.
 *
 * `no-healing-stream` is this view's own member — never `damage`'s
 * `no-damage-stream`, which would silently let one stream's absence answer
 * for another's. It means the row was banked before the heal stream was
 * read at all; that is deliberately not the same answer as a match where
 * nobody healed, which cannot happen.
 */

export type HealingCoverage =
  "ok" | "no-match" | "no-parse" | "no-healing-stream";

/** A hero's row with the display name attached, so the web stays thin. */
export interface HealingResponseHero extends HeroHealingSummary {
  heroName: string;
  /** The side, off the same cached match this service already maps. */
  isRadiant?: boolean;
  /** The row's owner, so a signed-in viewer can be shown their own row. */
  steamAccountId?: number;
}

export interface MatchHealingResult {
  coverage: HealingCoverage;
  heroes: HealingResponseHero[];
  /** Healing whose target names no hero — a summon, a building. */
  unattributed: UnattributedHealing[];
  events: number;
  /**
   * «Хто кого і чим лікував» (07.1-08) — BESIDE `heroes`, never instead of
   * it. The per-hero rows are the shipped columns; the matrix adds the two
   * facts a column structurally cannot carry, which is WHICH ability did it
   * and whose hand it was. That is the direct answer to the founder reading
   * «Дано хілу» as «дровка не хілить».
   */
  matrix: HealMatrix;
}

/**
 * @param window optional (07.1-08). Absent is the whole match and is
 * byte-identical to this service before the window existed, plus the new
 * `matrix` field. A HALF-given window fills its missing side from the heal
 * stream's own `defaultMatchWindow`, exactly as `effectsService` and
 * `damageService` do.
 */
export async function buildMatchHealing(
  deps: { cache: VendorCache; replays?: DerivedReplayReader },
  matchId: number,
  window?: { fromSeconds?: number; toSeconds?: number },
): Promise<MatchHealingResult> {
  const none = (coverage: HealingCoverage): MatchHealingResult => ({
    coverage,
    heroes: [],
    unattributed: [],
    events: 0,
    // The finder's own empty answer, never a hand-built literal: the three
    // hole pairs carry `stream` names this file would otherwise restate.
    matrix: summariseHealMatrix([], []),
  });

  const rawMatch = await deps.cache.getMatch(matchId);
  if (rawMatch === undefined || rawMatch === null) return none("no-match");
  const match = mapStratzMatch(rawMatch);

  if (deps.replays === undefined) return none("no-parse");
  // `getStreams` — a narrow SELECT of the one column this service reads,
  // never the composed payload that OOM-killed Postgres on a fully-banked
  // row (STATE.md, 2026-08-29).
  const raw = await deps.replays.getStreams(matchId, ["heals"]);
  if (raw === undefined) return none("no-parse");

  // One shared door into a stored row, so this service and the report path
  // cannot disagree about what a row carries.
  const parsed = readParsedReplay(raw, match);
  if (parsed?.heals === undefined) return none("no-healing-stream");

  const heroIds = match.players.map((player) => player.heroId);
  // The window is applied ONCE and both finders read the result —
  // `damageService.ts`'s own arrangement. Two places deciding which entries
  // exist is how a matrix comes to disagree with the totals printed above it.
  const bounds = defaultMatchWindow(parsed.heals);
  const resolvedWindow =
    window === undefined
      ? undefined
      : {
          fromSeconds: window.fromSeconds ?? bounds.fromSeconds,
          toSeconds: window.toSeconds ?? bounds.toSeconds,
        };
  const inWindow =
    resolvedWindow === undefined
      ? parsed.heals
      : parsed.heals.filter((heal) =>
          timeInWindow(heal.timeSeconds, resolvedWindow),
        );

  const summary = summariseMatchHealing(inWindow, heroIds);
  const matrix = summariseHealMatrix(inWindow, heroIds);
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
