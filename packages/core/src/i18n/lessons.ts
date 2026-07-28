import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * User-facing text of the teaching sources (SPEC-0005 §1/§3, SPEC-0007).
 * Hero names and bracket-pair labels arrive as params and stay English in
 * both locales. Numbers keep their exact printed forms (n=1234, one-decimal
 * averages) — the groundedness gate traces them token-by-token.
 */
export interface LessonMessages {
  /** The canonical vision-vs-roamer prescription (founder example, §1). */
  visionVsRoamerAction: string;
  deathAttributionWhy: (
    count: number,
    total: number,
    killerHero: string,
    clocks: string,
  ) => string;
  /**
   * Same facts as `deathAttributionWhy` minus the rotation claim (§2): the
   * hero killed the player repeatedly in lane, how it got there is unknown.
   */
  repeatedKillerWhy: (
    count: number,
    total: number,
    killerHero: string,
    clocks: string,
  ) => string;
  /** "Killed by Ember Spirit ×2, Juggernaut." — parts pre-joined by caller. */
  killedBy: (parts: string) => string;
  /** Every number is read at `clock` — the window must be visible (SPEC-0009). */
  bracketComparisonWhy: (
    higherLabel: string,
    higherAvg: string,
    higherSample: number,
    ownLabel: string,
    ownAvg: string,
    ownSample: number,
    playerDeaths: number,
    clock: string,
  ) => string;
  bracketComparisonAction: (
    target: number,
    higherLabel: string,
    clock: string,
  ) => string;
}

const en: LessonMessages = {
  visionVsRoamerAction:
    "Place the first observer on the river flank before 2:00 against a rotating enemy — or play under your tower while they are missing from the minimap.",
  deathAttributionWhy: (count, total, killerHero, clocks) =>
    `${count} of ${total} deaths before 10:00 came from ${killerHero} rotating out of another lane (at ${clocks}).`,
  repeatedKillerWhy: (count, total, killerHero, clocks) =>
    `${count} of ${total} deaths before 10:00 came from the same hero, ${killerHero} (at ${clocks}).`,
  killedBy: (parts) => `Killed by ${parts}.`,
  bracketComparisonWhy: (
    higherLabel,
    higherAvg,
    higherSample,
    ownLabel,
    ownAvg,
    ownSample,
    playerDeaths,
    clock,
  ) =>
    `By ${clock}, ${higherLabel} players average ${higherAvg} deaths on this hero ` +
    `(n=${higherSample}) vs ${ownAvg} in your ${ownLabel} pair ` +
    `(n=${ownSample}) — you had ${playerDeaths}.`,
  bracketComparisonAction: (target, higherLabel, clock) =>
    `Keep it to at most ${target} deaths by ${clock} next game — the ${higherLabel} average on this hero.`,
};

const uk: LessonMessages = {
  visionVsRoamerAction:
    "Перший обсервер — на річковому фланзі до 2:00 проти ротуючого ворога; поки його нема на мінікарті, безпечна зона — під власною вежею.",
  deathAttributionWhy: (count, total, killerHero, clocks) =>
    `${count} з ${total} смертей до 10:00 — від ${killerHero}, що ротувався з іншої лінії (о ${clocks}).`,
  repeatedKillerWhy: (count, total, killerHero, clocks) =>
    `${count} з ${total} смертей до 10:00 — від одного героя, ${killerHero} (о ${clocks}).`,
  killedBy: (parts) => `Вбивали: ${parts}.`,
  bracketComparisonWhy: (
    higherLabel,
    higherAvg,
    higherSample,
    ownLabel,
    ownAvg,
    ownSample,
    playerDeaths,
    clock,
  ) =>
    `До ${clock} гравці ${higherLabel} у середньому мають ${higherAvg} смертей на цьому герої ` +
    `(n=${higherSample}) проти ${ownAvg} у твоїй парі ${ownLabel} ` +
    `(n=${ownSample}) — у тебе ${playerDeaths}.`,
  bracketComparisonAction: (target, higherLabel, clock) =>
    `Щонайбільше ${target} ${ukPlural(target, "смерть", "смерті", "смертей")} до ${clock} наступної гри — середнє ${higherLabel} на цьому герої.`,
};

export const lessonMessages: Record<Locale, LessonMessages> = { en, uk };
