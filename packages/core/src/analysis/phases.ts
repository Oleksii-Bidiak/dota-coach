import type { Phase } from "../domain/report";

/** Laning ends ~10:00, mid game ends ~25:00 (skill dota-domain). */
export const LANING_END_SECONDS = 600;
export const MID_END_SECONDS = 1500;

/** Maps a match-clock time to the phase it falls in. */
export function phaseOf(
  timeSeconds: number,
): Extract<Phase, "laning" | "mid" | "late"> {
  if (timeSeconds < LANING_END_SECONDS) return "laning";
  if (timeSeconds < MID_END_SECONDS) return "mid";
  return "late";
}

/**
 * Formats match-clock seconds as M:SS / MM:SS for evidence strings.
 * Negative values are the pre-horn phase (Dota's clock counts down before
 * 0:00) and print as "-0:23" — clamping them to 0:00 would misreport when a
 * pre-game death actually happened.
 */
export function formatMatchClock(timeSeconds: number): string {
  const total = Math.floor(Math.abs(timeSeconds));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const sign = timeSeconds < 0 ? "-" : "";
  return `${sign}${minutes}:${seconds.toString().padStart(2, "0")}`;
}
