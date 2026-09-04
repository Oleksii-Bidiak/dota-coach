import type { DerivedModifierEvent } from "../domain/replayDerived";

/**
 * A page-wide time window on the match clock (Phase 7.1, `07.1-CONTEXT.md`
 * D-07, ROADMAP criterion 8) — «pick a window once and every number below it
 * answers for that window». Beside `disableIntervals.ts`'s
 * `clipDisablesToWindow`, not a replacement for it: that function clips a
 * window BEFORE a fixed point (a death, `at − windowSeconds` .. `at`), which
 * is a different shape from an explicit `[from, to]` pair a reader drags a
 * two-handle slider over. The clamping idiom — `Math.max`/`Math.min`, a flag
 * instead of an invented value — is copied; the signature is not.
 *
 * Pure per `.claude/rules/core-portability.md` — plain data in, plain data
 * out, no `node:*`, no DOM, no network.
 */

/**
 * An explicit pair of bounds on the match clock, in seconds. Both ends are
 * inclusive. `fromSeconds` can be negative — the pre-horn draft/strategy
 * period the replay's own clock already carries negative timestamps for.
 */
export interface MatchWindow {
  fromSeconds: number;
  toSeconds: number;
}

/**
 * One continuous span on the match clock. `end` absent means OPEN-ENDED — no
 * `remove` anywhere in the stream ever closed it, so its true end is
 * unknown, not merely unclipped.
 */
export interface MatchSpan {
  start: number;
  end?: number;
}

/**
 * What clipping one span to a window found.
 *
 * `openEnded` is a FLAG, not a guess folded into `overlapSeconds`: this
 * function still answers `overlapSeconds` for an open-ended span (clipped to
 * the window's OWN end, since a span nothing ever closed was active AT LEAST
 * that long), but the flag survives so a caller that wants to treat "still
 * running past the window" differently from "closed inside it" can — this
 * function does the clamping; the caller decides what the flag means.
 */
export interface ClippedSpan {
  /** Seconds of overlap between the span and the window — never negative, zero when there is none. */
  overlapSeconds: number;
  /** The span had no `end` (still active at the end of the recorded stream, or past the window). */
  openEnded: boolean;
}

/**
 * Clip one span to a window, on `clipDisablesToWindow`'s exact clamping
 * idiom: `Math.max` the start up, `Math.min` the stop down, then floor the
 * difference at zero. That single floor is what makes THREE of the eight
 * documented behaviours true at once, with no extra branch for any of them:
 *
 * - A span entirely inside the window: `start`/`stop` are untouched by the
 *   clamps, `overlapSeconds` is the span's own length.
 * - A span entirely outside: the clamps push `start` past `stop`, and the
 *   floor turns the resulting negative difference into `0` — never counted,
 *   never a negative length.
 * - A span touching the boundary at a single instant (`span.start ===
 *   window.toSeconds`, or a closed span's own zero-length case): `start ===
 *   stop` exactly, `overlapSeconds` is `0` — the SAME floor, not a special
 *   case. **This is the boundary convention this module fixes once**: a
 *   shared instant contributes zero seconds, never a negative one.
 *
 * A window whose own `fromSeconds` is after its `toSeconds` needs no extra
 * guard either: `stop` (clamped to `window.toSeconds`) then sits before
 * `start` (clamped to `window.fromSeconds`) for every span, so the same
 * floor yields `0` for all of them — «a window whose start is after its end
 * yields no overlap for any span» falls out of the clamps, not a branch on
 * `window.fromSeconds > window.toSeconds`.
 *
 * An open-ended span (`span.end === undefined`) is clipped as though it ran
 * to the window's own `toSeconds` — a safe LOWER BOUND (it was active at
 * least that long, since nothing ever closed it), never a guess at its true
 * end. `openEnded` reports the fact so the caller can tell "ran past the
 * window" apart from "closed inside it".
 */
export function clipSpanToWindow(
  span: MatchSpan,
  window: MatchWindow,
): ClippedSpan {
  const openEnded = span.end === undefined;
  const start = Math.max(span.start, window.fromSeconds);
  const stop = Math.min(span.end ?? window.toSeconds, window.toSeconds);
  const overlapSeconds = Math.max(0, stop - start);
  return { overlapSeconds, openEnded };
}

/**
 * The match's own bounds — the earliest and latest event time seen — so the
 * default window («the whole match») is DERIVED from the events themselves,
 * never a typed-in constant (`.claude/rules/analysis-quality.md`, «relative
 * beats absolute»: a hardcoded match length rots on the next patch that
 * changes the pre-horn period).
 *
 * An empty stream has no bounds to read: both ends come back `0`, the same
 * «nothing happened» reading an unwindowed caller already gets from an empty
 * `modifiers` array.
 */
export function defaultMatchWindow(
  events: readonly Pick<DerivedModifierEvent, "timeSeconds">[],
): MatchWindow {
  if (events.length === 0) return { fromSeconds: 0, toSeconds: 0 };
  let fromSeconds = Infinity;
  let toSeconds = -Infinity;
  for (const event of events) {
    if (event.timeSeconds < fromSeconds) fromSeconds = event.timeSeconds;
    if (event.timeSeconds > toSeconds) toSeconds = event.timeSeconds;
  }
  return { fromSeconds, toSeconds };
}

/** A single point on the match clock falls inside a window, both ends inclusive. */
export function timeInWindow(
  timeSeconds: number,
  window: MatchWindow,
): boolean {
  return timeSeconds >= window.fromSeconds && timeSeconds <= window.toSeconds;
}
