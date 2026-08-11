import type { Locale } from "./locale";
import { ukPlural } from "./plural";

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
  /** A class no mechanism exists for — C2 and C5, by design and not by wave. */
  notMeasured: () => string;
  /**
   * The C3/C4 data gap. One sentence for both, because the missing thing is
   * the same one — and it says «the positional data does not reach that far»
   * rather than «there is no captured playback», because those are not the
   * same claim: on 4 of 160 covered matches the playback exists and the finder
   * still cannot judge it (a nulled player stream). Naming the capture would
   * be false for exactly the readers whose match WAS captured.
   */
  playbackNotCovered: () => string;
  /** C1's data gap: the match carries no lane numbers at all. */
  laneNotCovered: () => string;
  /** C6's data gap: the vendor served no net-worth curve for this match. */
  networthNotCovered: () => string;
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
  /** C4 — runs held alone, and the enemy seconds they drew in. */
  spacePressure: (runCount: number, enemySeconds: number) => string;
  /** C6 — the peak lead with its minute, and the finish. */
  networthSwing: (
    peakLead: number,
    peakLeadMinute: number,
    finalLead: number,
  ) => string;
}

/**
 * Gold to the nearest hundred, because the block is a juxtaposition and not a
 * ledger: nobody reads «11 241» differently from «11 200», and the extra digits
 * suggest a precision the minute-resolution series does not have.
 */
const roundGold = (gold: number): number => Math.round(gold / 100) * 100;

/**
 * A match minute as a clock, «43:00». Not an ordinal: Ukrainian ordinals for
 * «хвилина» decline (1-ша, 2-га, 3-тя …) and a generated «43-й» would be wrong
 * as often as right. The clock form is also what every other evidence string
 * prints, so a reader can find the moment in their own replay.
 */
const clock = (minute: number): string => `${minute}:00`;

const en: StoryMessages = {
  engagementHeading: () => "What the numbers say about that",
  notMeasured: () =>
    "This match report does not measure that — no source in it speaks to the claim.",
  playbackNotCovered: () =>
    "This match's positional data does not reach that far, so nothing was judged here.",
  laneNotCovered: () =>
    "This match carries no lane numbers — neither last hits at 10:00 nor death times.",
  networthNotCovered: () =>
    "This match has no net-worth curve from the vendor, so the shape of the game was not measured.",
  laneNotApplicable: () =>
    "Lane creep score is compared for carry, mid and offlane only — on a support it is not a measure of the lane.",
  rotationDeathCount: (count) => `Rotation deaths in this match: ${count}.`,
  laneCsVsOpponent: (mine, opponent, heroName) =>
    `Last hits at 10:00: ${mine} for you, ${opponent} for ${heroName} in your lane.`,
  laneCsVsBracket: (mine, bracket) =>
    `Last hits at 10:00: ${mine} for you, ${Math.round(bracket)} on average in your bracket.`,
  laningDeathCount: (count) => `Deaths before 10:00: ${count}.`,
  spacePressure: (runCount, enemySeconds) =>
    runCount === 0
      ? "No stretch of this match had you holding a lane alone with enemies in it."
      : `You held a lane alone ${runCount} ${runCount === 1 ? "time" : "times"}; enemies spent ${enemySeconds} seconds there.`,
  networthSwing: (peakLead, peakLeadMinute, finalLead) =>
    (peakLead > 0
      ? `Your team's largest lead was ${roundGold(peakLead)} gold at ${clock(peakLeadMinute)}`
      : `Your team never led — the closest was ${roundGold(-peakLead)} gold behind at ${clock(peakLeadMinute)}`) +
    (finalLead >= 0
      ? `, and the game ended ${roundGold(finalLead)} ahead.`
      : `, and the game ended ${roundGold(-finalLead)} behind.`),
};

const uk: StoryMessages = {
  engagementHeading: () => "Що про це кажуть числа",
  notMeasured: () =>
    "Цей звіт такого не міряє — жодне його джерело не говорить про це твердження.",
  playbackNotCovered: () =>
    "Позиційних даних цього матчу не вистачає, щоб це судити.",
  laneNotCovered: () =>
    "У цьому матчі немає чисел по лінії — ні ластхітів на 10:00, ні часу смертей.",
  networthNotCovered: () =>
    "Для цього матчу вендор не дав кривої нетворту, тож форму гри не виміряно.",
  laneNotApplicable: () =>
    "Ластхіти на лінії ми порівнюємо лише для керрі, міда й офлейнера — на підтримці це не міра лінії.",
  rotationDeathCount: (count) => `Ротаційних смертей у цій грі: ${count}.`,
  laneCsVsOpponent: (mine, opponent, heroName) =>
    `Ластхіти на 10:00: ${mine} у тебе, ${opponent} у ${heroName} на твоїй лінії.`,
  laneCsVsBracket: (mine, bracket) =>
    `Ластхіти на 10:00: ${mine} у тебе, ${Math.round(bracket)} — середнє у твоєму бракеті.`,
  laningDeathCount: (count) => `Смертей до 10:00: ${count}.`,
  spacePressure: (runCount, enemySeconds) =>
    runCount === 0
      ? "У цій грі не було відрізків, де ти сам тримав лінію, а вороги були на ній."
      : `Ти сам тримав лінію ${runCount} ${ukPlural(runCount, "раз", "рази", "разів")}; вороги провели там ${enemySeconds} ${ukPlural(enemySeconds, "секунду", "секунди", "секунд")}.`,
  networthSwing: (peakLead, peakLeadMinute, finalLead) =>
    (peakLead > 0
      ? `Найбільша перевага твоєї команди — ${roundGold(peakLead)} голди на ${clock(peakLeadMinute)}`
      : `Твоя команда не вела жодного разу — найближче було ${roundGold(-peakLead)} голди позаду на ${clock(peakLeadMinute)}`) +
    (finalLead >= 0
      ? `, а гра завершилась із ${roundGold(finalLead)} на вашу користь.`
      : `, а гра завершилась із ${roundGold(-finalLead)} на користь суперника.`),
};

export const storyMessages: Record<Locale, StoryMessages> = { en, uk };
