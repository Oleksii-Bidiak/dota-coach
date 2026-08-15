import type { DerivedGoldLostStep, DerivedHeroDeath } from "./replayDerived";

/**
 * Pairing a gold-lost step to the death that caused it (SPEC-0067 §A.1).
 *
 * **The rule is pre-registered, fixed before any data existed**, and it is
 * quoted here rather than paraphrased:
 *
 * > A positive step at time _t_ for slot _p_ **pairs** with the banked hero
 * > death (SPEC-0041 stream) of the hero seated at _p_ whose `timeSeconds` is
 * > nearest to _t_ and lies within **±5 s**. Each death takes at most one step
 * > and each step at most one death; ties resolve to the earlier death.
 *
 * It lives in `packages/core` because SPEC-0067 §A put it here, so the probe
 * and any future consumer read ONE implementation of a rule that has a
 * tolerance in it. (The two most recent probe helpers, `disableIntervals` and
 * `saveItemWindow`, sit in `apps/api` on the opposite convention — «core is the
 * vocabulary of things that DO reach a report». The spec is the approved
 * document and wins; the divergence is named so it reads as a decision.)
 *
 * **The window is a parameter, and that is deliberate.** §A.1 requires the
 * pairing rate printed at ±1 / ±2 / ±5 / ±10 s, so the sweep and the voting
 * value must be the same code path — a sweep that ran through a second
 * implementation would measure the second implementation.
 */

/** The window that votes. Every other value in the sweep is a diagnostic. */
export const GOLD_LOST_WINDOW_SECONDS = 5;

/** The four windows §A.1 pre-registers, voting value included. */
export const GOLD_LOST_WINDOW_SWEEP = [1, 2, 5, 10] as const;

export interface GoldLostPair {
  step: DerivedGoldLostStep;
  death: DerivedHeroDeath;
  /** `|step.timeSeconds − death.timeSeconds|` — the residual §A.1 prints. */
  residualSeconds: number;
}

export interface GoldLostAlignment {
  pairs: GoldLostPair[];
  /**
   * Positive steps inside the population that found no death. Counted over the
   * SAME filtered population the pairing runs on — never over the whole
   * stream, which is the SPEC-0049 trap: its first run reported **82,306
   * orphans against a real 11**, because it counted unmatched entries across
   * the entire stream when only a subset was ever paired.
   */
  unpairedSteps: DerivedGoldLostStep[];
  /**
   * Deaths that no step reached. **Not a failure and never counted as one** —
   * a death with an empty pocket produces no step at all, so «every death
   * carries a step» is false by construction. This is the other tail of the
   * quantity being measured, and treating it as a join failure would delete
   * the population §B needs most.
   */
  deathsWithoutStep: DerivedHeroDeath[];
  /**
   * Steps excluded before pairing, with the reason. These are **outside** the
   * population rather than unpaired within it, which is the distinction the
   * orphan trap turns on.
   */
  excluded: { step: DerivedGoldLostStep; reason: GoldLostExclusion }[];
}

/**
 * Why a step never entered the pairing.
 *
 * - `hero-unresolved` — the step's slot never resolved to a hero (`heroId: 0`),
 *   so there is no death list it could ever be compared against.
 * - `no-deaths-for-hero` — the hero resolved, but the banked death stream holds
 *   no death for them at all. A step for a hero who never died is a statement
 *   about the counter, not about the join, and §A.1 wants it visible.
 */
export type GoldLostExclusion = "hero-unresolved" | "no-deaths-for-hero";

/**
 * Runs the §A.1 rule over one match.
 *
 * Pure and total: it never throws, never mutates its inputs, and the three
 * output lists plus `excluded` account for every input row exactly once, which
 * is what lets a probe print counts that add up instead of counts that
 * overlap.
 *
 * Deaths are matched by `victimHeroId`, never by slot — the SPEC-0041 stream
 * carries no slot, and the step carries the hero the extractor resolved for its
 * seat. That is precisely why a wrong seating cannot hide: it would put a
 * player's steps on somebody else's deaths.
 */
export function pairGoldLostSteps(
  steps: readonly DerivedGoldLostStep[],
  deaths: readonly DerivedHeroDeath[],
  options: { windowSeconds?: number } = {},
): GoldLostAlignment {
  const windowSeconds = options.windowSeconds ?? GOLD_LOST_WINDOW_SECONDS;

  // One index per match, not per step: a per-step scan over a match's deaths is
  // cheap, but a probe runs this over a whole corpus and the same lesson is
  // already written on `deathStateProbe.ts:180`.
  const byVictim = new Map<
    number,
    { death: DerivedHeroDeath; used: boolean }[]
  >();
  for (const death of deaths) {
    const list = byVictim.get(death.victimHeroId) ?? [];
    list.push({ death, used: false });
    byVictim.set(death.victimHeroId, list);
  }
  // Earlier death first, so «ties resolve to the earlier death» falls out of
  // the scan order rather than needing a second comparison.
  for (const list of byVictim.values()) {
    list.sort((a, b) => a.death.timeSeconds - b.death.timeSeconds);
  }

  const pairs: GoldLostPair[] = [];
  const unpairedSteps: DerivedGoldLostStep[] = [];
  const excluded: { step: DerivedGoldLostStep; reason: GoldLostExclusion }[] =
    [];

  // Steps in time order, so two steps competing for one death resolve the same
  // way on every run. Copied rather than sorted in place — the caller's array
  // is not ours to reorder.
  const ordered = [...steps].sort((a, b) => a.timeSeconds - b.timeSeconds);

  for (const step of ordered) {
    if (step.heroId === 0) {
      excluded.push({ step, reason: "hero-unresolved" });
      continue;
    }
    const candidates = byVictim.get(step.heroId);
    if (candidates === undefined) {
      excluded.push({ step, reason: "no-deaths-for-hero" });
      continue;
    }

    let best:
      { entry: (typeof candidates)[number]; residual: number } | undefined;
    for (const entry of candidates) {
      if (entry.used) continue;
      const residual = Math.abs(entry.death.timeSeconds - step.timeSeconds);
      if (residual > windowSeconds) continue;
      // Strictly less than, so an exact tie keeps the FIRST candidate — and the
      // list is in ascending time, so the first candidate is the earlier death.
      if (best === undefined || residual < best.residual) {
        best = { entry, residual };
      }
    }

    if (best === undefined) {
      unpairedSteps.push(step);
      continue;
    }
    best.entry.used = true;
    pairs.push({
      step,
      death: best.entry.death,
      residualSeconds: best.residual,
    });
  }

  const deathsWithoutStep = [...byVictim.values()]
    .flat()
    .filter((entry) => !entry.used)
    .map((entry) => entry.death);

  return { pairs, unpairedSteps, deathsWithoutStep, excluded };
}

/**
 * The gold a paired death cost. Split out because `to - from` appears in every
 * table §B prints and a second spelling of it is a second thing to get wrong.
 */
export function goldLostBy(pair: GoldLostPair): number {
  return pair.step.to - pair.step.from;
}
