import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * User-facing text of the analyzer itself (SPEC-0007): narrative connectives,
 * the fallback strength, and the data-coverage note. See i18n/detectors.ts
 * for the catalog conventions (noun phrasing, English hero/bracket names).
 */
export interface AnalyzeMessages {
  /** "The biggest observation: <title lowercased>. <evidence>" */
  biggestObservation: (titleLower: string, evidence: string) => string;
  noMajorGaps: string;
  nextGame: (focusText: string) => string;
  victoryTitle: string;
  victoryEvidence: (clock: string) => string;
  persistenceTitle: string;
  persistenceEvidence: (
    kills: number,
    assists: number,
    clock: string,
  ) => string;
  gapDeathTimings: string;
  gapLastHitsAtTen: string;
  gapImp: string;
  gapBracketBenchmarks: string;
  limitedDataTitle: string;
  limitedDataEvidence: (gaps: string) => string;
  noGapsTitle: string;
  noGapsEvidence: string;
}

const en: AnalyzeMessages = {
  biggestObservation: (titleLower, evidence) =>
    `The biggest observation: ${titleLower}. ${evidence}`,
  noMajorGaps:
    "No major gaps stood out from the data available for this match.",
  nextGame: (focusText) => `Next game: ${focusText}`,
  victoryTitle: "You closed it out",
  victoryEvidence: (clock) => `Victory in ${clock}.`,
  persistenceTitle: "You kept playing for the win",
  persistenceEvidence: (kills, assists, clock) =>
    `${kills} kills and ${assists} assists over ${clock}.`,
  gapDeathTimings: "death timings",
  gapLastHitsAtTen: "last hits at 10:00",
  gapImp: "IMP",
  gapBracketBenchmarks: "bracket benchmarks",
  limitedDataTitle: "Limited data for this match",
  limitedDataEvidence: (gaps) =>
    `Unavailable from the data source for this match: ${gaps}.`,
  noGapsTitle: "No standout gaps in this match",
  noGapsEvidence:
    "All tracked metrics sat inside the normal range for your bracket.",
};

const uk: AnalyzeMessages = {
  biggestObservation: (titleLower, evidence) =>
    `Головне спостереження: ${titleLower}. ${evidence}`,
  noMajorGaps: "За доступними даними цього матчу суттєвих прогалин не видно.",
  nextGame: (focusText) => `Наступна гра: ${focusText}`,
  victoryTitle: "Ти закрив гру",
  victoryEvidence: (clock) => `Перемога за ${clock}.`,
  persistenceTitle: "Ти грав на перемогу до кінця",
  persistenceEvidence: (kills, assists, clock) =>
    `${kills} ${ukPlural(kills, "вбивство", "вбивства", "вбивств")} і ` +
    `${assists} ${ukPlural(assists, "асист", "асисти", "асистів")} за ${clock}.`,
  gapDeathTimings: "таймінги смертей",
  gapLastHitsAtTen: "ластхіти на 10:00",
  gapImp: "IMP",
  gapBracketBenchmarks: "бенчмарки брекету",
  limitedDataTitle: "Обмежені дані по цьому матчу",
  limitedDataEvidence: (gaps) =>
    `Джерело даних не віддало для цього матчу: ${gaps}.`,
  noGapsTitle: "Без помітних прогалин у цьому матчі",
  noGapsEvidence: "Усі відстежувані метрики в межах норми для твого брекету.",
};

export const analyzeMessages: Record<Locale, AnalyzeMessages> = { en, uk };
