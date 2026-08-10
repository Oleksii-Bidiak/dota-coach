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
 * The four "no number" sentences are deliberately different, because the facts
 * behind them are: nothing measures this class at all; a mechanism exists and
 * THIS match lacks its data (and which data is missing differs per class, so
 * the sentence does too); or the mechanism and the data both exist and the
 * player's ROLE excludes the comparison.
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
  /** A class no mechanism exists for (C2/C5 by design; C4/C6 until their waves). */
  notMeasured: () => string;
  /** C3's data gap: the match has no captured playback. */
  playbackNotCovered: () => string;
  /** C1's data gap: the match carries no lane numbers at all. */
  laneNotCovered: () => string;
  /** C1 on a support: mechanism and data both exist, the role excludes them. */
  laneNotApplicable: () => string;
  /** The measured count, zero included — the founder call closing AC4. */
  rotationDeathCount: (count: number) => string;
  /** C1 rung 1 — the same game, the same patch, the strongest reference. */
  laneCsVsOpponent: (
    mine: number,
    opponent: number,
    heroName: string,
  ) => string;
  /** C1 rung 2 — the bracket average, rounded here and nowhere else. */
  laneCsVsBracket: (mine: number, bracket: number) => string;
  /** C1 rung 3 — the weakest of the three sources, and still one of them. */
  laningDeathCount: (count: number) => string;
}

const en: StoryMessages = {
  engagementHeading: () => "What the numbers say about that",
  notMeasured: () =>
    "This match report does not measure that — no source in it speaks to the claim.",
  playbackNotCovered: () =>
    "This match has no captured playback, so nothing was judged here.",
  laneNotCovered: () =>
    "This match carries no lane numbers — neither last hits at 10:00 nor death times.",
  laneNotApplicable: () =>
    "Lane creep score is compared for carry, mid and offlane only — on a support it is not a measure of the lane.",
  rotationDeathCount: (count) => `Rotation deaths in this match: ${count}.`,
  laneCsVsOpponent: (mine, opponent, heroName) =>
    `Last hits at 10:00: ${mine} for you, ${opponent} for ${heroName} in your lane.`,
  laneCsVsBracket: (mine, bracket) =>
    `Last hits at 10:00: ${mine} for you, ${Math.round(bracket)} on average in your bracket.`,
  laningDeathCount: (count) => `Deaths before 10:00: ${count}.`,
};

const uk: StoryMessages = {
  engagementHeading: () => "Що про це кажуть числа",
  notMeasured: () =>
    "Цей звіт такого не міряє — жодне його джерело не говорить про це твердження.",
  playbackNotCovered: () =>
    "Для цього матчу немає захопленого playback, тож тут нічого не судили.",
  laneNotCovered: () =>
    "У цьому матчі немає чисел по лінії — ні ластхітів на 10:00, ні часу смертей.",
  laneNotApplicable: () =>
    "Ластхіти на лінії ми порівнюємо лише для керрі, міда й офлейнера — на підтримці це не міра лінії.",
  rotationDeathCount: (count) => `Ротаційних смертей у цій грі: ${count}.`,
  laneCsVsOpponent: (mine, opponent, heroName) =>
    `Ластхіти на 10:00: ${mine} у тебе, ${opponent} у ${heroName} на твоїй лінії.`,
  laneCsVsBracket: (mine, bracket) =>
    `Ластхіти на 10:00: ${mine} у тебе, ${Math.round(bracket)} — середнє у твоєму бракеті.`,
  laningDeathCount: (count) => `Смертей до 10:00: ${count}.`,
};

export const storyMessages: Record<Locale, StoryMessages> = { en, uk };
