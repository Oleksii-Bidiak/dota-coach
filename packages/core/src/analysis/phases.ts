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

/** Formats match-clock seconds as M:SS / MM:SS for evidence strings. */
export function formatMatchClock(timeSeconds: number): string {
  const total = Math.max(0, Math.floor(timeSeconds));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
