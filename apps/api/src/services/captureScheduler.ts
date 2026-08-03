import { RunInProgressError } from "../corpus/ingestRunStore";
import {
  startCaptureDrain,
  type CaptureDrainDeps,
} from "./captureDrainService";

/**
 * The daily trigger for the capture drain (SPEC-0036 §c.1) — deploy-coupled,
 * and OFF by default: with `CAPTURE_SCHEDULER` unset no timer is registered at
 * all, so a parked deploy has no background vendor activity to reason about.
 *
 * A once-a-day cron would be a dependency; this is a coarse tick plus a
 * pure "is it time?" predicate, which is the part worth testing.
 */

/** How often the tick asks the question. Coarse on purpose — it fires once. */
export const SCHEDULER_TICK_MS = 15 * 60 * 1000;

/**
 * True when `nowMs` is inside the configured UTC hour and no drain has fired
 * in this UTC day yet. Keyed on the UTC DAY rather than on elapsed time: a
 * process restarted at 04:30 must not fire a second drain the same morning.
 */
export function shouldFire(
  nowMs: number,
  utcHour: number,
  lastFiredDay: string | undefined,
): boolean {
  const now = new Date(nowMs);
  if (now.getUTCHours() !== utcHour) return false;
  return now.toISOString().slice(0, 10) !== lastFiredDay;
}

export interface CaptureSchedulerOptions {
  utcHour: number;
  now?: () => number;
  /** Injected so a test drives the clock instead of waiting fifteen minutes. */
  setIntervalImpl?: typeof setInterval;
}

/**
 * Registers the timer. Returns the stop function; call it in tests, and never
 * in production — the process ending is what stops it there.
 */
export function startCaptureScheduler(
  deps: CaptureDrainDeps,
  options: CaptureSchedulerOptions,
): () => void {
  const now = options.now ?? (() => Date.now());
  const every = options.setIntervalImpl ?? setInterval;
  let lastFiredDay: string | undefined;

  const timer = every(() => {
    const at = now();
    if (!shouldFire(at, options.utcHour, lastFiredDay)) return;
    // Stamped BEFORE the await: a drain that takes two hours must not let the
    // next tick, still inside the same UTC hour, start a second one.
    lastFiredDay = new Date(at).toISOString().slice(0, 10);
    void startCaptureDrain(deps, { all: true }).catch((error: unknown) => {
      if (error instanceof RunInProgressError) {
        // An operator's run holds the lock. Skipping today's tick is the right
        // answer — they contend for the same quota, and tomorrow's tick will
        // find the same accounts still needing capture.
        deps.log(`capture scheduler: ${error.message} — skipping this tick`);
        return;
      }
      deps.log(
        `capture scheduler failed to start a drain: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  }, SCHEDULER_TICK_MS);

  // A timer that keeps the process alive would turn a stopped server into a
  // hung one.
  timer.unref?.();
  return () => {
    clearInterval(timer);
  };
}
