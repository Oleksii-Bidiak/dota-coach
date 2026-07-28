import type { Role } from "../domain/player";
import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * User-facing text of the match detectors (SPEC-0007). Formatter functions,
 * not templates — params are type-checked and Ukrainian plurals are plain
 * code. Hero names, bracket names and metric shorthands (GPM, XPM, cs@10,
 * IMP) stay English in both locales (domain-standard, founder decision
 * 2026-07-18).
 *
 * Translation guardrail: uk strings use NOUN phrasing («щонайбільше 5
 * смертей»), never imperative stems from OBSERVATION_ADVICE_BLACKLIST /
 * BANNED_GENERIC_PHRASES — detectors.test.ts sweeps every firing detector's
 * output against OBSERVATION_ADVICE_BLACKLIST in both locales.
 */
export interface DetectorMessages {
  deathlessLaningTitle: string;
  deathlessLaningEvidence: string;
  deathlessLaningFocus: string;
  laningDeathsTitleMajor: string;
  laningDeathsTitleMinor: string;
  laningDeathsEvidence: (count: number, clocks: string) => string;
  laningDeathsFocus: string;
  lastHitsTitleMajor: string;
  lastHitsTitleMinor: string;
  lastHitsTitleStrength: string;
  lastHitsEvidence: (cs: number, role: Role) => string;
  /** cs@10 against the bracket's own minute-10 average (SPEC-0009 §D). */
  lastHitsBenchmarkEvidence: (
    cs: number,
    bench: number,
    pairLabel: string,
    role: Role | undefined,
    sample: number,
    deltaPct: number,
  ) => string;
  lastHitsFocus: (target: number) => string;
  farmTitleStrength: string;
  farmTitleDeficit: string;
  /**
   * Names the window and the exact pool the aggregate came from: "for the pool"
   * is load-bearing, because the number describes a population at a timestamp,
   * never a person (SPEC-0009).
   */
  farmEvidence: (
    lastHits: number,
    clock: string,
    bench: number,
    pairLabel: string,
    role: Role | undefined,
    sample: number,
    deltaPct: number,
  ) => string;
  xpTitle: string;
  xpEvidence: (
    xpm: number,
    bench: number,
    bracket: string,
    deltaPct: number,
  ) => string;
  xpFocus: (bench: number) => string;
  deathsTitleStrength: string;
  deathsTitleDeficit: string;
  /** `clock` names the window both numbers were read at (SPEC-0009). */
  deathsEvidence: (
    deaths: number,
    bench: number,
    bracket: string,
    clock: string,
  ) => string;
  deathsFocus: (bench: number, clock: string) => string;
  killParticipationTitleStrength: string;
  killParticipationTitleDeficit: string;
  killParticipationEvidence: (
    involved: number,
    teamKills: number,
    sharePct: number,
  ) => string;
  killParticipationFocus: string;
  impTitlePositive: string;
  impTitleNegative: string;
  impEvidence: (imp: number) => string;
  visionTitleStrength: string;
  visionTitleDeficit: string;
  visionEvidence: (
    wards: number,
    clock: string,
    per10: string,
    role: Role,
  ) => string;
  visionFocus: string;
}

const signed = (deltaPct: number): string =>
  `${deltaPct > 0 ? "+" : ""}${deltaPct}`;

const en: DetectorMessages = {
  deathlessLaningTitle: "Deathless laning phase",
  deathlessLaningEvidence: "No deaths before 10:00.",
  deathlessLaningFocus: "Keep the laning phase deathless again next game.",
  laningDeathsTitleMajor: "The lane was lost at the respawn timer",
  laningDeathsTitleMinor: "Early deaths cost lane momentum",
  laningDeathsEvidence: (count, clocks) =>
    `Died ${count}× before 10:00 (at ${clocks}).`,
  laningDeathsFocus: "Die at most once before the 10:00 mark next game.",
  lastHitsTitleMajor: "Laning economy fell behind",
  lastHitsTitleMinor: "Last hits at 10:00 have room",
  lastHitsTitleStrength: "Strong lane economy",
  lastHitsEvidence: (cs, role) => `${cs} last hits by 10:00 as ${role}.`,
  lastHitsBenchmarkEvidence: (cs, bench, pairLabel, role, sample, deltaPct) =>
    `${cs} cs@10 vs ~${bench} for the ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} pool on this hero ` +
    `(${role === undefined ? "all roles, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  lastHitsFocus: (target) => `Hit ${target} last hits by 10:00 next game.`,
  farmTitleStrength: "Farm speed above your bracket",
  farmTitleDeficit: "Farm speed below your bracket",
  farmEvidence: (lastHits, clock, bench, pairLabel, role, sample, deltaPct) =>
    `${lastHits} last hits at ${clock} vs ~${bench} for the ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} pool on this hero ` +
    `(${role === undefined ? "all roles, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  xpTitle: "Level curve fell behind",
  xpEvidence: (xpm, bench, bracket, deltaPct) =>
    `${xpm} XPM vs ~${bench} average for ${bracket} on this hero (${deltaPct}%).`,
  xpFocus: (bench) => `Finish at or above ${bench} XPM next game.`,
  deathsTitleStrength: "You gave the enemy very little",
  deathsTitleDeficit: "Deaths fed the enemy's tempo",
  deathsEvidence: (deaths, bench, bracket, clock) =>
    `${deaths} deaths by ${clock} vs ~${bench} average for ${bracket} on this hero.`,
  deathsFocus: (bench, clock) =>
    `Keep it to at most ${bench} deaths by ${clock} next game.`,
  killParticipationTitleStrength: "You were in the fights that mattered",
  killParticipationTitleDeficit: "The map moved without you",
  killParticipationEvidence: (involved, teamKills, sharePct) =>
    `Part of ${involved} of the team's ${teamKills} kills (${sharePct}%).`,
  killParticipationFocus:
    "Be part of at least half of your team's kills next game.",
  impTitlePositive: "Above-expectation impact",
  impTitleNegative: "Impact landed below expectation",
  impEvidence: (imp) =>
    `IMP ${imp > 0 ? `+${imp}` : imp} for this match (STRATZ contribution score, −100..100).`,
  visionTitleStrength: "The map stayed lit",
  visionTitleDeficit: "The team played blind",
  visionEvidence: (wards, clock, per10, role) =>
    `${wards} observer wards in ${clock} (~${per10} per 10 min) as ${role}.`,
  visionFocus: "Place at least 2 observer wards every 10 minutes next game.",
};

const deathsUk = (n: number): string =>
  ukPlural(n, "смерть", "смерті", "смертей");
const lastHitsUk = (n: number): string =>
  ukPlural(n, "ластхіт", "ластхіти", "ластхітів");

const uk: DetectorMessages = {
  deathlessLaningTitle: "Лайнінг без жодної смерті",
  deathlessLaningEvidence: "Жодної смерті до 10:00.",
  deathlessLaningFocus:
    "Знову лайнінг без жодної смерті наступної гри — утримай власний стандарт.",
  laningDeathsTitleMajor: "Лінія програлася на таймері відродження",
  laningDeathsTitleMinor: "Ранні смерті коштували темпу на лінії",
  laningDeathsEvidence: (count, clocks) =>
    `${count} ${deathsUk(count)} до 10:00 (о ${clocks}).`,
  laningDeathsFocus: "Щонайбільше 1 смерть до позначки 10:00 наступної гри.",
  lastHitsTitleMajor: "Економіка лайнінгу відстала",
  lastHitsTitleMinor: "Ластхіти на 10:00 мають запас",
  lastHitsTitleStrength: "Сильна економіка на лінії",
  lastHitsEvidence: (cs, role) =>
    `${cs} ${lastHitsUk(cs)} до 10:00 на ролі ${role}.`,
  lastHitsBenchmarkEvidence: (cs, bench, pairLabel, role, sample, deltaPct) =>
    `${cs} cs@10 проти ~${bench} у пулі ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} на цьому герої ` +
    `(${role === undefined ? "усі ролі, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  lastHitsFocus: (target) =>
    `${target} ${lastHitsUk(target)} до 10:00 наступної гри.`,
  farmTitleStrength: "Швидкість фарму вища за твій брекет",
  farmTitleDeficit: "Швидкість фарму нижча за твій брекет",
  farmEvidence: (lastHits, clock, bench, pairLabel, role, sample, deltaPct) =>
    `${lastHits} ластхітів на ${clock} проти ~${bench} у пулі ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} на цьому герої ` +
    `(${role === undefined ? "усі ролі, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  xpTitle: "Крива рівнів відстала",
  xpEvidence: (xpm, bench, bracket, deltaPct) =>
    `${xpm} XPM проти ~${bench} у середньому для ${bracket} на цьому герої (${deltaPct}%).`,
  xpFocus: (bench) => `Фініш наступної гри з XPM не нижче ${bench}.`,
  deathsTitleStrength: "Ти віддав ворогу дуже мало",
  deathsTitleDeficit: "Смерті годували темп ворога",
  deathsEvidence: (deaths, bench, bracket, clock) =>
    `${deaths} ${deathsUk(deaths)} до ${clock} проти ~${bench} у середньому для ${bracket} на цьому герої.`,
  deathsFocus: (bench, clock) =>
    `Щонайбільше ${bench} ${deathsUk(bench)} до ${clock} наступної гри.`,
  killParticipationTitleStrength: "Ти був у файтах, які вирішували",
  killParticipationTitleDeficit: "Карта рухалася без тебе",
  killParticipationEvidence: (involved, teamKills, sharePct) =>
    `Участь у ${involved} з ${teamKills} вбивств команди (${sharePct}%).`,
  killParticipationFocus:
    "Участь щонайменше в половині вбивств команди наступної гри.",
  impTitlePositive: "Вплив вище очікування",
  impTitleNegative: "Вплив нижче очікування",
  impEvidence: (imp) =>
    `IMP ${imp > 0 ? `+${imp}` : imp} за цей матч (оцінка внеску STRATZ, −100..100).`,
  visionTitleStrength: "Карта лишалася підсвіченою",
  visionTitleDeficit: "Команда грала наосліп",
  visionEvidence: (wards, clock, per10, role) =>
    `${wards} обсерверів за ${clock} (~${per10} на 10 хв) на ролі ${role}.`,
  visionFocus: "Щонайменше 2 обсервери кожні 10 хвилин наступної гри.",
};

export const detectorMessages: Record<Locale, DetectorMessages> = { en, uk };
