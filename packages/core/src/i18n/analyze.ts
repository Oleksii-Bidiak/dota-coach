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
  /** Supports only: without it both vision detectors are silent (SPEC-0025). */
  gapWardEvents: string;
  gapBracketBenchmarks: string;
  /**
   * The uncalibrated player (SPEC-0054). DISTINCT from
   * `gapBracketBenchmarks` and never listed beside it: «the benchmarks are
   * missing» and «this player has no rank» are different truths, and for an
   * uncalibrated player the first is merely a consequence of the second.
   */
  gapNoRankOnRecord: string;
  limitedDataTitle: string;
  limitedDataEvidence: (gaps: string) => string;
  noGapsTitle: string;
  noGapsEvidence: string;
  /**
   * The episode-verdict insight (SPEC-0070): N of the player's deaths matched
   * one knowledge-base rule. The count and the clocks are this match's own
   * numbers; the why/action come from the rule via `{rule}` refs.
   */
  episodePatternTitle: (count: number) => string;
  episodePatternEvidence: (count: number, clocks: string) => string;
  /**
   * The SPEC-0018 acknowledgment: quotes the player's story VERBATIM and
   * promises numbers, judging nothing. The groundedness gate strips the
   * byte-exact output of this builder before scanning — change the wording
   * here and the strip follows automatically; never re-phrase it anywhere
   * else.
   */
  storyAcknowledgment: (story: string) => string;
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
  gapWardEvents: "ward placements",
  gapBracketBenchmarks: "bracket benchmarks",
  gapNoRankOnRecord: "no rank on record (bracket comparisons omitted)",
  limitedDataTitle: "Limited data for this match",
  limitedDataEvidence: (gaps) =>
    `Unavailable from the data source for this match: ${gaps}.`,
  // Data-availability statement ONLY — an earlier wording ("all tracked
  // metrics sat inside the normal range") could sit next to a major deaths
  // finding and contradict it (judge-experiment find, 2026-07-18).
  noGapsTitle: "Full data for this match",
  noGapsEvidence:
    "Every tracked metric was available from the data source for this match.",
  episodePatternTitle: (count) =>
    count === 1
      ? "A death with a recognizable pattern"
      : `${count} deaths — one pattern`,
  episodePatternEvidence: (count, clocks) =>
    count === 1
      ? `The moment: ${clocks} — see the episode below.`
      : `The moments: ${clocks} — see the episodes below.`,
  storyAcknowledgment: (story) =>
    `Your read on this game: "${story}" — below is what the numbers show.`,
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
  gapWardEvents: "постановки вардів",
  gapBracketBenchmarks: "бенчмарки брекету",
  gapNoRankOnRecord: "немає рангу в записі (порівняння з брекетом пропущено)",
  limitedDataTitle: "Обмежені дані по цьому матчу",
  limitedDataEvidence: (gaps) =>
    `Джерело даних не віддало для цього матчу: ${gaps}.`,
  noGapsTitle: "Повні дані по цьому матчу",
  noGapsEvidence: "Джерело даних віддало всі відстежувані метрики цього матчу.",
  episodePatternTitle: (count) =>
    count === 1
      ? "Смерть із впізнаваним патерном"
      : `${count} ${ukPlural(count, "смерть", "смерті", "смертей")} — один патерн`,
  episodePatternEvidence: (count, clocks) =>
    count === 1
      ? `Момент: ${clocks} — розбір в епізоді нижче.`
      : `Моменти: ${clocks} — розбір в епізодах нижче.`,
  storyAcknowledgment: (story) =>
    `Твоя версія гри: „${story}“ — нижче те, що показують цифри цього матчу.`,
};

export const analyzeMessages: Record<Locale, AnalyzeMessages> = { en, uk };
