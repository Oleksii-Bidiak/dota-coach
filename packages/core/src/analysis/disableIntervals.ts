import type { DerivedModifierEvent } from "../domain/replayDerived";

/**
 * Disables as INTERVALS on the match clock (SPEC-0049 §A), and the union of
 * them across a hero's final seconds (§B.3).
 *
 * Extracted from `scripts/deathStateProbe.ts` by SPEC-0057, which has to
 * reproduce SPEC-0049's published numbers before it may quote a new one. A
 * second implementation of this builder would make that gate meaningless: two
 * copies can drift, and the drift would look exactly like the corpus having
 * changed. One home, two probes.
 *
 * Pure — no I/O, no database. Moved into `packages/core` by Phase 7 Task 1
 * (`1.5 D-19`): `controlDurations.ts` reads the same `modifiers` stream and
 * needs `disableKind`/`buildDisableIntervals` as its own building blocks, so
 * the shared vocabulary of things that reach a report now includes this file.
 */

/** The wire's own typed flags — no name matching, no invented list. */
export function disableKind(event: DerivedModifierEvent): string | undefined {
  if (event.stunDuration !== undefined && event.stunDuration > 0) return "stun";
  if (event.rootModifier === true) return "root";
  if (event.silenceModifier === true) return "silence";
  if (event.motionControllerModifier === true) return "motion";
  return undefined;
}

/** SPEC-0049 §A: one disable of one bearer, as an interval on the match clock. */
export interface DisableInterval {
  kind: string;
  start: number;
  /**
   * Absent ⇒ **open-ended**: no `remove` for this `add` anywhere in the stream.
   * §A counts such a disable as running until the death, and the report states
   * how many there were rather than folding them in silently.
   */
  end?: number;
}

/**
 * Whether the add→remove join is trustworthy, in numbers.
 *
 * This exists because «we measured durations» and «we measured a join bug» print
 * identically. Every field here is reported; none of them is allowed to be
 * quietly zero.
 */
export interface PairingAudit {
  matched: number;
  openEnded: number;
  /** Removes carrying a disable flag with no `add` queued — see the builder. */
  orphanRemoves: number;
  missingElapsed: number;
  stackEntries: number;
  /** `|start + elapsed − removeTime|`: the two readings of one interval's end. */
  residuals: number[];
}

export const emptyPairingAudit = (): PairingAudit => ({
  matched: 0,
  openEnded: 0,
  orphanRemoves: 0,
  missingElapsed: 0,
  stackEntries: 0,
  residuals: [],
});

/** `add` before `remove` at an equal timestamp, so an instant expiry pairs with
 * its own `add` rather than with the next one. */
const eventRank = (event: DerivedModifierEvent["event"]): number =>
  event === "add" ? 0 : event === "stack" ? 1 : 2;

/**
 * SPEC-0049 §A — pair each disabling `add` with its `remove` and take the length
 * from `modifierElapsedDuration`, which the wire sets on every remove entry.
 *
 * The instance key is `(bearerHeroId, modifier)` with a FIFO queue: the stream
 * carries no instance id, so two sources applying the same modifier to the same
 * hero are told apart by order alone. That choice is not asserted to be right —
 * `residuals` measures it, since a mis-paired remove puts `start + elapsed`
 * somewhere other than the remove's own timestamp.
 *
 * `audit` is accumulated across matches by the caller.
 */
export function buildDisableIntervals(
  events: readonly DerivedModifierEvent[],
  audit: PairingAudit,
): Map<number, DisableInterval[]> {
  const byBearer = new Map<number, DisableInterval[]>();
  const pending = new Map<string, DisableInterval[]>();
  const ordered = [...events].sort(
    (a, b) =>
      a.timeSeconds - b.timeSeconds || eventRank(a.event) - eventRank(b.event),
  );

  for (const event of ordered) {
    // A `stack` entry re-ups a modifier without an add/remove pair; nothing here
    // consumes it, and the count says so out loud.
    if (event.event === "stack") {
      audit.stackEntries += 1;
      continue;
    }
    if (event.bearerHeroId === undefined) continue;
    const key = `${event.bearerHeroId}|${event.modifier}`;

    if (event.event === "add") {
      // The kind comes off the ADD entry: that is the one the existing filter
      // reads, which is what lets the control reproduce from this same index.
      const kind = disableKind(event);
      if (kind === undefined) continue;
      const interval: DisableInterval = { kind, start: event.timeSeconds };
      const bearerList = byBearer.get(event.bearerHeroId) ?? [];
      bearerList.push(interval);
      byBearer.set(event.bearerHeroId, bearerList);
      const queue = pending.get(key) ?? [];
      queue.push(interval);
      pending.set(key, queue);
      continue;
    }

    const interval = pending.get(key)?.shift();
    if (interval === undefined) {
      // **Most removes land here and it means nothing.** The overwhelming
      // majority of the stream is modifiers that are not disables at all — buffs,
      // auras, slows — whose `add` was never queued, so an unmatched remove is
      // usually a different modifier rather than a disable we lost. Only a remove
      // that itself carries a disable flag is evidence of one we failed to open,
      // and only that is counted. (Measured before this filter existed: 82,306
      // unmatched removes against 11 carrying a flag — a diagnostic that would
      // have read as a catastrophic join failure and was noise.)
      if (disableKind(event) !== undefined) audit.orphanRemoves += 1;
      continue;
    }
    const elapsed = event.modifierElapsedDuration;
    if (elapsed === undefined) {
      audit.missingElapsed += 1;
      interval.end = event.timeSeconds;
    } else {
      interval.end = interval.start + elapsed;
      audit.residuals.push(Math.abs(interval.end - event.timeSeconds));
    }
    audit.matched += 1;
  }

  for (const queue of pending.values()) audit.openEnded += queue.length;
  return byBearer;
}

/**
 * Union length of possibly-overlapping intervals.
 *
 * Stun and silence at the same moment are ONE second of being unable to act,
 * not two — and a sum of overlapping intervals can exceed the very window it
 * was clipped to, which is why §B.3 prints both columns and this is the bounded
 * one (founder decision, 2026-08-11).
 */
export function unionLength(intervals: readonly [number, number][]): number {
  let total = 0;
  let cursor = -Infinity;
  for (const [start, stop] of [...intervals].sort((a, b) => a[0] - b[0])) {
    const from = Math.max(start, cursor);
    if (stop > from) total += stop - from;
    cursor = Math.max(cursor, stop);
  }
  return total;
}

/**
 * Did a disable BEGIN in the `windowSeconds` before `at` — SPEC-0045 §C's
 * original measure, and the control SPEC-0049 §B.1 reproduces.
 *
 * Shared rather than restated in each probe for the reason the builder above is
 * shared: this predicate lives inside the CONTROL, whose whole job is to prove
 * that nothing drifted. Two copies of a drift detector is the one duplication
 * that cannot be allowed to drift.
 */
export const disableBeganWithin = (
  intervals: readonly DisableInterval[],
  at: number,
  windowSeconds: number,
): boolean =>
  intervals.some(
    (interval) => interval.start <= at && interval.start >= at - windowSeconds,
  );

/**
 * Was a disable ACTIVE at any point in the window — the upper measure of the
 * same event (SPEC-0049 §B.2), which is why it can never read below
 * `disableBeganWithin` on the same rows.
 *
 * An open-ended interval runs to the death, per §A.
 */
export const disableActiveWithin = (
  intervals: readonly DisableInterval[],
  at: number,
  windowSeconds: number,
): boolean =>
  intervals.some(
    (interval) =>
      interval.start <= at && (interval.end ?? Infinity) >= at - windowSeconds,
  );

/** What clipping a bearer's disables to their final window found. */
export interface ClippedDisables {
  /** `[start, stop]` pairs inside the window, in interval order. */
  clipped: [number, number][];
  /** At least one interval had no `remove` anywhere and was run to the death. */
  openEnded: boolean;
  /** At least one interval was paired but ended AFTER the death. */
  outlived: boolean;
}

/**
 * SPEC-0049 §B.3 — every interval of one bearer clipped to the `windowSeconds`
 * before `at`.
 *
 * The two booleans are §A's two readings of «no remove before death» and they
 * are different facts: never seen at all (open-ended), versus paired with its
 * length known and simply outliving the victim. The clipping makes them
 * identical downstream, which is exactly why they are counted here.
 */
export function clipDisablesToWindow(
  intervals: readonly DisableInterval[],
  at: number,
  windowSeconds: number,
): ClippedDisables {
  const clipped: [number, number][] = [];
  let openEnded = false;
  let outlived = false;
  for (const interval of intervals) {
    if (interval.start > at) continue;
    const start = Math.max(interval.start, at - windowSeconds);
    const stop = Math.min(interval.end ?? at, at);
    if (stop <= start) continue;
    clipped.push([start, stop]);
    if (interval.end === undefined) openEnded = true;
    else if (interval.end > at) outlived = true;
  }
  return { clipped, openEnded, outlived };
}

/**
 * How many seconds of the `windowSeconds` before `at` the bearer was unable to
 * act — overlapping disables counted once.
 *
 * **This is the quantity SPEC-0049 §B.3's union column is made of, and the one
 * SPEC-0057's tail is defined on.** Both probes call it, so «the tail» cannot
 * mean two things in two files.
 */
export function unionDisabledSecondsBefore(
  intervals: readonly DisableInterval[],
  at: number,
  windowSeconds: number,
): number {
  return unionLength(
    clipDisablesToWindow(intervals, at, windowSeconds).clipped,
  );
}
