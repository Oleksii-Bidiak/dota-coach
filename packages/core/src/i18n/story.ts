import type { Locale } from "./locale";

/**
 * Story-engagement copy (SPEC-0032). One rule governs every string here and
 * it is machine-checked: **no verdict vocabulary**. The block never says
 * підтверджується / спростовується / насправді / помиляєшся or any synonym —
 * it puts the player's own words next to numbers the report already computed
 * and stops. The numbers ARE the verdict; prose verdicts are the measured V1
 * failure this spec exists to prevent (a narrator handed the story delivered
 * one in 6 of 12 narratives).
 *
 * The three "no number" sentences are deliberately different, because the
 * facts behind them are: nothing measures this class at all, nothing measured
 * it in THIS match, or it was measured and the answer is none.
 *
 * **There is no per-claim quote here, and that is a gap rather than a
 * decision.** The spec asks the block to quote the claim verbatim; SPEC-0018's
 * acknowledgment already quotes the WHOLE story directly above it, so nothing
 * is lost while a story carries ONE claim. With two, a reader cannot tell
 * which sentence each line answers — and splitting a free-text story into
 * per-claim sentences is work E1 did not do. A `claimQuote` template was
 * written and never called; it is deleted rather than left as dead code that
 * looks like the gap is covered.
 */
export interface StoryMessages {
  /** Heading above the block, under the acknowledgment SPEC-0018 renders. */
  engagementHeading: () => string;
  /** A class no mechanism exists for (C2/C5 by design; C1/C4/C6 until their waves). */
  notMeasured: () => string;
  /** A mechanism exists; this match lacks the data it needs. */
  notCovered: () => string;
  /** The measured count, zero included — the founder call closing AC4. */
  rotationDeathCount: (count: number) => string;
}

const en: StoryMessages = {
  engagementHeading: () => "What the numbers say about that",
  notMeasured: () =>
    "This match report does not measure that — no source in it speaks to the claim.",
  notCovered: () =>
    "This match has no captured playback, so nothing was judged here.",
  rotationDeathCount: (count) => `Rotation deaths in this match: ${count}.`,
};

const uk: StoryMessages = {
  engagementHeading: () => "Що про це кажуть числа",
  notMeasured: () =>
    "Цей звіт такого не міряє — жодне його джерело не говорить про це твердження.",
  notCovered: () =>
    "Для цього матчу немає захопленого playback, тож тут нічого не судили.",
  rotationDeathCount: (count) => `Ротаційних смертей у цій грі: ${count}.`,
};

export const storyMessages: Record<Locale, StoryMessages> = { en, uk };
