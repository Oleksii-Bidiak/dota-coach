import type { Match } from "../domain/match";

/**
 * The shape of a game's net worth, from the viewer's side (SPEC-0032 wave E3).
 *
 * This is the evidence for claim class C6 — «була близька гра, не змогли
 * дотиснути» — and it is the ONLY class in the taxonomy whose number no
 * detector computes, which is why it lives in its own pure module rather than
 * inside a detector that happens to need it.
 *
 * It answers the claim with two facts and no verdict: how far ahead the
 * player's team ever got, and how the game ended. Either one alone fails to
 * engage — «you led by 11 241» does not say whether the game was close, and
 * «you finished 14 521 behind» does not say whether it ever was.
 *
 * The peak's MINUTE is included because it localises the turn, which is what a
 * per-minute series is allowed to do (insight ladder tier 2: «may localize
 * WHEN something went wrong, with timestamps»). It stops there: naming the
 * minute is not the same as naming a cause, and nothing here prescribes.
 */
export interface NetworthSwing {
  /**
   * The largest lead the viewer's team held, in gold, and the minute it
   * peaked at. **Negative when the team never led** — that is a real answer to
   * «близька гра», not a missing one, so it is not clamped to zero.
   */
  peakLead: number;
  peakLeadMinute: number;
  /** The lead at the last measured minute, signed the same way. */
  finalLead: number;
}

export interface FindNetworthSwingInput {
  match: Match;
  viewer: { steamAccountId: number };
}

/**
 * Pure and deterministic. Returns `undefined` when the swing cannot be known —
 * the match carries no lead series (STRATZ fills it only for matches it parsed
 * itself: 60.6% of our cache, measured 2026-08-11), or the viewer is not one of
 * the players. Absence is «not measured», never «level».
 *
 * The vendor's series is radiant-minus-dire and indexed by minute; a dire
 * viewer reads the same numbers with the sign flipped, which is a change of
 * perspective and not a different measurement.
 */
export function findNetworthSwing(
  input: FindNetworthSwingInput,
): NetworthSwing | undefined {
  const leads = input.match.radiantNetworthLeads;
  if (leads === undefined || leads.length === 0) return undefined;

  const viewer = input.match.players.find(
    (player) => player.steamAccountId === input.viewer.steamAccountId,
  );
  if (viewer === undefined) return undefined;

  const sign = viewer.isRadiant ? 1 : -1;
  let peakLead = -Infinity;
  let peakLeadMinute = 0;
  leads.forEach((lead, minute) => {
    const ours = lead * sign;
    // Strict `>`: the FIRST minute a peak is reached is the informative one —
    // a plateau that lasts ten minutes turned at its start, not at its end.
    if (ours > peakLead) {
      peakLead = ours;
      peakLeadMinute = minute;
    }
  });

  return {
    peakLead,
    peakLeadMinute,
    finalLead: leads[leads.length - 1]! * sign,
  };
}
