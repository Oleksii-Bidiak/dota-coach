import type { DerivedCreepDeath } from "./replayDerived";

/**
 * How complete our creep-death stream is for one hero, per Valve's own count.
 *
 * The stream could be silently short and nothing said so. A hero's summons
 * last-hit on their behalf — Shadow Shaman's Serpent Wards, Wraith King's
 * skeletons, a creep somebody dominated — and the combat log does NOT mark
 * those entries `is_attacker_hero`, so the collector dropped them while Valve
 * still credited the player. The result was a hero whose event sequence was
 * missing a third of itself, which is exactly what SPEC-0037 §F's order-based
 * alignment cannot see: a missing event and a shifted one look the same to it.
 *
 * **The parser attributes owned units since 2026-08-05**, which is why this
 * still matters rather than becoming obsolete: rows banked before that carry
 * the short stream, so this is how one tells the two vintages apart, and it
 * stays the guard for the next source of last hits nobody has thought of.
 */
export interface CreepStreamCoverage {
  heroId: number;
  /**
   * Valve's own running last-hit counter at this hero's last recorded kill —
   * their true total, stated by the wire rather than derived by us.
   *
   * MEASURED against an independent source (match 8849297323, 2026-08-05):
   * this equals STRATZ's `csEvents` count for the same player to within the
   * same 0–8 the other heroes show. So it is the vendor's number without
   * spending a vendor call.
   */
  reported: number;
  /** Non-deny events the parser actually attributed to them. Denies excluded because they do not advance the counter. */
  observed: number;
  /** `reported - observed`, never negative. Zero means nothing is missing. */
  missing: number;
}

/**
 * Measures every hero's creep-stream completeness from the stored stream alone.
 *
 * **Pure and retroactive on purpose.** Every input is already inside
 * `match_replay_derived`, so this answers the question for banked matches
 * without re-downloading a single `.dem` — which matters because a replay is
 * gone inside 57 days and re-acquiring the corpus to ask one question is hours
 * of transfer.
 *
 * A residue of 0–8 is NORMAL and not a defect to chase: kills the collector
 * filters out (buildings, targets the log types differently) still advance
 * Valve's counter. It is the large deficits — 109 on the Shadow Shaman of the
 * match this was measured on — that mean a whole source of last hits is
 * missing.
 *
 * **Known blind spot, with its size measured.** A hero with NO event in the
 * stream is absent from the output rather than reported as complete: the
 * counter travels on events, so a hero who never appears leaves no reading
 * behind, and this cannot tell "landed none" from "every one was delegated to
 * a unit we dropped". Taking the roster as a second input would fix it, and is
 * deliberately not done, because the gap is one hero-match in the whole
 * corpus: 126 banked matches hold 1,260 hero-matches and 1,259 are measured
 * (2026-08-05). Revisit if a source ever appears that can take ALL of a hero's
 * last hits, since that is the case this would go quiet on.
 */
export function measureCreepStreamCoverage(
  deaths: readonly DerivedCreepDeath[],
): CreepStreamCoverage[] {
  const reported = new Map<number, number>();
  const observed = new Map<number, number>();

  for (const death of deaths) {
    // heroId 0 is an unattributed event. A stored stream never carries one —
    // the parser withholds the whole stream instead — so this is a guard, not
    // a case: counting it would invent an eleventh player.
    if (death.attackerHeroId <= 0) continue;
    reported.set(
      death.attackerHeroId,
      Math.max(reported.get(death.attackerHeroId) ?? 0, death.lastHits),
    );
    if (!death.isDeny) {
      observed.set(
        death.attackerHeroId,
        (observed.get(death.attackerHeroId) ?? 0) + 1,
      );
    }
  }

  return [...reported.entries()]
    .map(([heroId, heroReported]): CreepStreamCoverage => {
      const heroObserved = observed.get(heroId) ?? 0;
      return {
        heroId,
        reported: heroReported,
        observed: heroObserved,
        // Clamped because the counter can legitimately lag by one at the very
        // first event, and a negative "missing" would read as a surplus we
        // cannot have.
        missing: Math.max(0, heroReported - heroObserved),
      };
    })
    .sort((a, b) => b.missing - a.missing || a.heroId - b.heroId);
}
