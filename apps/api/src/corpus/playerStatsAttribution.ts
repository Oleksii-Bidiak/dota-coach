import type { DerivedPlayerStatsEvent } from "@dotacoach/core";

/**
 * The `playerStats` attribution fallback (founder ruling, 2026-09-04,
 * carried forward from 07-01's measurement — `.planning/WINDOWS.md` #21).
 *
 * **The measurement.** `playerStats` looked like a 64.5%-fill field. It is
 * not. `AttackerHeroID` is resolved by pure string equality between the
 * wire's `attacker_name` and the ten rostered heroes' own class names
 * (`heroIDOrNil`, `services/replay-parser/internal/parse/damage.go`, called
 * from `resolveEvents` in `combatlogfloor.go:642`). On real matches
 * `attacker_name` routinely holds an ability, item or modifier name instead
 * (`lina_dragon_slave`, `modifier_eul_cyclone`, `dota_fountain`), so nothing
 * matches. Cross-checked against `match_metadata_players` (Dota's own
 * post-match scoreboard, independent of this resolver): of 30 fully-silent
 * players, 18 were checkable and 17 had real stun and/or ward activity — the
 * game was not silent, the resolver was. **1,719 of 3,110 unattributed rows
 * (55.3%, range 45.0–67.9% per match) carry an `npc_dota_hero_*` string on
 * `damageSource` or `targetSource`** — fields the resolver never reads. Both
 * are already banked, so recovering them needs no re-parse and no vendor
 * call.
 *
 * **Why this lives here, not in `packages/core/src/analysis/`.**
 * `playerStats` is one of five streams pinned by
 * `resourceSampleHasNoConsumer.test.ts`, which asserts nothing under
 * `packages/core/src/analysis` mentions the payload key `playerStats` and
 * nothing under `apps/api/src/routes`/`apps/api/src/services` mentions
 * `readDerivedPlayerStats`. The pin's own doc comment names the boundary:
 * "it does NOT forbid the episode-fact extraction in `apps/api/src/corpus/`
 * reading it — that is inside the measurement boundary, not past it." This
 * module stays inside that boundary. The pin itself is untouched — retiring
 * or editing it is a separate, later decision the founder has deferred.
 *
 * Pure — no I/O, no database, no vendor call. A hero name vocabulary
 * (`heroNamesFromStream(damage)` from `@dotacoach/core` is the intended
 * source, since the `damage` stream resolves far more often than
 * `playerStats` does on its own) is the caller's to build; this module only
 * reads it.
 */

/** Which field this entry's hero attribution came from — or that it stayed absent. */
export type PlayerStatsAttributionSource =
  "wire" | "damageSource" | "targetSource";

/** One `playerStats` entry, with its hero attribution resolved as far as the wire and this fallback together allow. */
export interface AttributedPlayerStats {
  entry: DerivedPlayerStatsEvent;
  /** Absent only when neither the wire nor this fallback could name a hero — never guessed. */
  attackerHeroId?: number;
  /** Absent exactly when `attackerHeroId` is. */
  attributedVia?: PlayerStatsAttributionSource;
}

/**
 * @param entries the match's `playerStats` rows, unfiltered.
 * @param heroNames a hero-class-name → heroId vocabulary for THIS match.
 */
export function attributePlayerStats(
  entries: readonly DerivedPlayerStatsEvent[],
  heroNames: ReadonlyMap<string, number>,
): readonly AttributedPlayerStats[] {
  return entries.map((entry) => {
    // Already resolved by the parser — the fallback adds nothing here, and
    // never overrides a wire-resolved id with a guess of its own.
    if (entry.attackerHeroId !== undefined) {
      return {
        entry,
        attackerHeroId: entry.attackerHeroId,
        attributedVia: "wire",
      };
    }

    const fromDamageSource = heroNames.get(entry.damageSource);
    if (fromDamageSource !== undefined) {
      return {
        entry,
        attackerHeroId: fromDamageSource,
        attributedVia: "damageSource",
      };
    }

    const fromTargetSource = heroNames.get(entry.targetSource);
    if (fromTargetSource !== undefined) {
      return {
        entry,
        attackerHeroId: fromTargetSource,
        attributedVia: "targetSource",
      };
    }

    // Neither field names a rostered hero — stays unattributed, never
    // guessed onto the nearest one.
    return { entry };
  });
}
