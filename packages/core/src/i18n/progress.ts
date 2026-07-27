import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * User-facing text of progress tracking (SPEC-0006, SPEC-0007): metric
 * labels, focus follow-through lines, stat-delta lines and coverage notes.
 * Phrasing rules: sample sizes always, direction never cause — every string
 * here must stay free of CAUSAL_CONNECTIVES (asserted in tests).
 */
export interface ProgressMessages {
  metricLabels: Record<string, string>;
  notDerivable: (metricLabel: string) => string;
  missingGamesCoverage: (
    missing: number,
    total: number,
    metricLabel: string,
  ) => string;
  /** "N more game(s) needed…" line for the insufficient-data verdict. */
  insufficientLine: (
    focusQuote: string,
    needed: number,
    tail: string,
  ) => string;
  /** The optional " So far: …" tail of the insufficient-data line. */
  soFarTail: (hit: number, considered: number, medianText: string) => string;
  medianText: (formattedValue: string, metricLabel: string) => string;
  verdictLine: (
    focusQuote: string,
    holding: boolean,
    hit: number,
    considered: number,
    medianText: string | undefined,
  ) => string;
  deltaLine: (
    metricLabel: string,
    from: string,
    to: string,
    delta: number,
    window: number,
    sampleRecent: number,
    samplePrior: number,
  ) => string;
  /** SPEC-0005 §4 — cross-match patterns. Counts only; nothing here explains. */
  rotationShareLine: (
    rotations: number,
    earlyDeaths: number,
    games: number,
  ) => string;
  modalKillerRoleLine: (
    role: string,
    count: number,
    total: number,
    games: number,
  ) => string;
  firstDeathRotationLine: (rotationFirsts: number, games: number) => string;
}

const en: ProgressMessages = {
  metricLabels: {
    deaths: "deaths",
    laningDeaths: "deaths before 10:00",
    csAtTen: "cs@10",
    killParticipation: "kill participation",
    gpm: "GPM",
  },
  notDerivable: (metricLabel) =>
    `"${metricLabel}" is not derivable from stored match history yet — no verdict on this focus`,
  missingGamesCoverage: (missing, total, metricLabel) =>
    `${missing} of ${total} games since carry no ${metricLabel} data and are left out`,
  insufficientLine: (focusQuote, needed, tail) =>
    `Your last focus was ${focusQuote}. ` +
    `${needed} more game${needed === 1 ? "" : "s"} needed before there is anything honest to say.${tail}`,
  soFarTail: (hit, considered, medianText) =>
    ` So far: ${hit} of ${considered} games met it (${medianText}).`,
  medianText: (formattedValue, metricLabel) =>
    `median ${formattedValue} ${metricLabel}`,
  verdictLine: (focusQuote, holding, hit, considered, medianText) =>
    `Your last focus was ${focusQuote} — ${holding ? "holding it" : "not there yet"}: ` +
    `${hit} of ${considered} games since met it (${medianText}).`,
  deltaLine: (
    metricLabel,
    from,
    to,
    delta,
    window,
    sampleRecent,
    samplePrior,
  ) =>
    `${metricLabel}: median ${from} → ${to} (${delta === 0 ? "unchanged" : delta > 0 ? "up" : "down"}) — ` +
    `last ${window} ranked games vs the ${window} before ` +
    `(${sampleRecent} and ${samplePrior} games carried the data).`,
  rotationShareLine: (rotations, earlyDeaths, games) =>
    `${rotations} of ${earlyDeaths} deaths before 15:00 came from a hero rotating out of another lane (${games} games with killer data).`,
  modalKillerRoleLine: (role, count, total, games) =>
    `Most frequent killer position: ${role} — ${count} of ${total} identified kills on you (${games} games).`,
  firstDeathRotationLine: (rotationFirsts, games) =>
    `Your first death was a rotation in ${rotationFirsts} of ${games} games.`,
};

const gamesUk = (n: number): string => ukPlural(n, "гра", "гри", "ігор");
/** "N games met it" needs the verb form too: 1 виконала / 2–4 виконали / 5+ виконали. */
const metUk = (n: number): string => (n === 1 ? "виконала" : "виконали");

const uk: ProgressMessages = {
  metricLabels: {
    deaths: "смерті",
    laningDeaths: "смерті до 10:00",
    csAtTen: "cs@10",
    killParticipation: "участь у вбивствах",
    gpm: "GPM",
  },
  notDerivable: (metricLabel) =>
    `«${metricLabel}» поки не виводиться зі збереженої історії матчів — вердикту по цьому фокусу нема`,
  missingGamesCoverage: (missing, total, metricLabel) =>
    `${missing} з ${total} ігор після фокуса не мають даних «${metricLabel}» і не рахуються`,
  insufficientLine: (focusQuote, needed, tail) =>
    `Твій минулий фокус: ${focusQuote}. ` +
    `Ще ${needed} ${gamesUk(needed)} — і буде що чесно сказати.${tail}`,
  soFarTail: (hit, considered, medianText) =>
    ` Поки що: ${hit} з ${considered} ігор ${metUk(hit)} його (${medianText}).`,
  medianText: (formattedValue, metricLabel) =>
    `медіана ${formattedValue} — ${metricLabel}`,
  verdictLine: (focusQuote, holding, hit, considered, medianText) =>
    `Твій минулий фокус: ${focusQuote} — ${holding ? "тримаєш" : "поки ні"}: ` +
    `${hit} з ${considered} ігор після нього ${metUk(hit)} його (${medianText}).`,
  deltaLine: (
    metricLabel,
    from,
    to,
    delta,
    window,
    sampleRecent,
    samplePrior,
  ) =>
    `${metricLabel}: медіана ${from} → ${to} (${delta === 0 ? "без змін" : delta > 0 ? "вгору" : "вниз"}) — ` +
    `останні ${window} ранкед-ігор проти ${window} попередніх ` +
    `(дані: ${sampleRecent} і ${samplePrior} ${gamesUk(samplePrior)}).`,
  rotationShareLine: (rotations, earlyDeaths, games) =>
    `${rotations} з ${earlyDeaths} смертей до 15:00 — від героя, що ротувався з іншої лінії (${games} ${gamesUk(games)} з даними про вбивць).`,
  modalKillerRoleLine: (role, count, total, games) =>
    `Найчастіше вбивала позиція ${role} — ${count} з ${total} упізнаних вбивств (${games} ${gamesUk(games)}).`,
  firstDeathRotationLine: (rotationFirsts, games) =>
    `Перша смерть була від ротації у ${rotationFirsts} з ${games} ${gamesUk(games)}.`,
};

export const progressMessages: Record<Locale, ProgressMessages> = { en, uk };
