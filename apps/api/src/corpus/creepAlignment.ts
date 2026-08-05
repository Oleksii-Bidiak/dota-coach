/**
 * Aligning one hero's two creep-kill streams (SPEC-0037 §F).
 *
 * §F prescribes joining by (time, position, owner). Position does not exist —
 * `location_x`/`location_y` are 0.0 on every combat log entry of current builds
 * — and (time, owner, gold) is dead too, since the log's `value` equals the
 * vendor's gold on 1.1% of aligned events.
 *
 * What both sources DO share is the server's event ORDER per hero, and that is
 * exactly what a time window throws away: when two creeps die to one hero
 * inside the same second, a ±1 s window sees two indistinguishable candidates
 * and gives up, while an alignment sees a first and a second on both sides.
 * Measured on match 8926607048: the window leaves a third of events ambiguous
 * at any tolerance and makes §F's unanimity rule reject its own best evidence
 * (npcId 10 arrives 184/186 `badguys_melee` and is thrown out); the alignment
 * gives 98.6% aligned and 62 unanimous / 0 contradicted ids.
 *
 * Shared by the pre-flight probe and the decode-table builder deliberately,
 * ahead of the rule of three: the two must agree, because the probe is the
 * evidence that the builder's method is sound, and a silent divergence between
 * them would produce a decode table nothing in the report describes.
 */

/** Anything with a time, from either source. `T` keeps the caller's own row. */
export interface TimedEvent {
  timeSeconds: number;
}

export interface AlignedPair<A, B> {
  ours: A;
  theirs: B;
}

/** Beyond this the two events are different events, whatever the alignment. */
export const MAX_SHIFT_SECONDS = 5;
/**
 * Cost of leaving an event unmatched, on the same scale as |Δt| in seconds.
 *
 * The invariant that matters is `2 × GAP_COST < MAX_SHIFT_SECONDS`: pairing two
 * events costs their time gap, dropping both costs `2 × GAP_COST`, so a pair
 * further apart than 4 s is worse than admitting neither. Anything the ceiling
 * still allows above that is refused by the ceiling itself.
 */
export const GAP_COST = 2;

/**
 * Needleman-Wunsch over |Δt|: matching costs the time gap, skipping either side
 * costs {@link GAP_COST}, and pairs further apart than {@link MAX_SHIFT_SECONDS}
 * are refused outright so a missing event cannot drag an unrelated one into its
 * place.
 *
 * Both inputs must already be sorted ascending by time, and both must be ONE
 * hero's events — mixing heroes would align across players, which is a
 * different (and wrong) question.
 */
export interface AlignOptions<A, B> {
  /**
   * Overrides {@link MAX_SHIFT_SECONDS} for this call. Swept rather than
   * picked — see the decode table's report.
   */
  maxShiftSeconds?: number;
  /**
   * Refuses a pair outright, whatever the times say. Used to feed the
   * alignment a signal it cannot get from the clock: two events that disagree
   * about something already trusted are not the same event, and refusing them
   * keeps a slip from inventing a pairing rather than merely mistiming one.
   */
  compatible?: (ours: A, theirs: B) => boolean;
}

export function alignByOrder<A extends TimedEvent, B extends TimedEvent>(
  ours: readonly A[],
  theirs: readonly B[],
  options: AlignOptions<A, B> = {},
): AlignedPair<A, B>[] {
  const maxShift = options.maxShiftSeconds ?? MAX_SHIFT_SECONDS;
  const compatible = options.compatible ?? (() => true);
  const n = ours.length;
  const m = theirs.length;
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  // 0 = matched, 1 = skipped ours, 2 = skipped theirs.
  const from = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));

  for (let i = 1; i <= n; i++) {
    cost[i]![0] = i * GAP_COST;
    from[i]![0] = 1;
  }
  for (let j = 1; j <= m; j++) {
    cost[0]![j] = j * GAP_COST;
    from[0]![j] = 2;
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const gap = Math.abs(
        ours[i - 1]!.timeSeconds - theirs[j - 1]!.timeSeconds,
      );
      const matched =
        gap > maxShift || !compatible(ours[i - 1]!, theirs[j - 1]!)
          ? Number.POSITIVE_INFINITY
          : cost[i - 1]![j - 1]! + gap;
      const skipOurs = cost[i - 1]![j]! + GAP_COST;
      const skipTheirs = cost[i]![j - 1]! + GAP_COST;
      const best = Math.min(matched, skipOurs, skipTheirs);
      cost[i]![j] = best;
      from[i]![j] = best === matched ? 0 : best === skipOurs ? 1 : 2;
    }
  }

  const pairs: AlignedPair<A, B>[] = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const step = from[i]![j]!;
    if (step === 0) {
      pairs.push({ ours: ours[i - 1]!, theirs: theirs[j - 1]! });
      i -= 1;
      j -= 1;
    } else if (step === 1) i -= 1;
    else j -= 1;
  }
  return pairs.reverse();
}
