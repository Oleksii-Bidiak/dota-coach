import type { Bracket } from "../../domain/player";
import { bracketPairLabel, bracketPairUp } from "../../domain/player";
import type { Lesson } from "../../domain/report";
import { lessonMessages } from "../../i18n/lessons";
import type { Locale } from "../../i18n/locale";
import type { HeroBenchmark } from "../benchmark";

/** Both aggregates need this many matches behind them (SPEC-0005 §3). */
const MIN_SAMPLE = 100;

/**
 * Synthesizes the higher-bracket comparison lesson for the total-deaths
 * finding (SPEC-0005 §3, full-lesson form per founder decision 2026-07-13):
 * why = direction with BOTH sample sizes, action = a concrete target taken
 * from the higher pair's average. Phrasing is direction, never cause — no
 * "because", no invented reasons.
 *
 * Silent (undefined) when: the player is already in the top pair, either
 * benchmark is missing its deaths average, either sample is under 100, or
 * the player is not actually behind the higher pair's average — a lesson
 * must point somewhere real.
 */
export function bracketComparisonLesson(
  playerDeaths: number,
  bracket: Bracket,
  ownBenchmark: HeroBenchmark | undefined,
  higherBenchmark: HeroBenchmark | undefined,
  locale: Locale = "en",
): Lesson | undefined {
  const higherPair = bracketPairUp(bracket);
  if (higherPair === undefined) return undefined; // top pair — silence
  if (ownBenchmark === undefined || higherBenchmark === undefined)
    return undefined;

  const ownAvg = ownBenchmark.metrics.deaths;
  const higherAvg = higherBenchmark.metrics.deaths;
  if (ownAvg === undefined || higherAvg === undefined) return undefined;
  const ownSample = ownBenchmark.sampleSize;
  const higherSample = higherBenchmark.sampleSize;
  if (
    ownSample === undefined ||
    higherSample === undefined ||
    ownSample < MIN_SAMPLE ||
    higherSample < MIN_SAMPLE
  ) {
    return undefined;
  }

  // The source's mechanism is DIRECTION — the higher pair doing visibly
  // better. When the averages coincide at the 0.1 precision we print
  // (adjacent pairs are often within noise of each other), there is no
  // direction to teach and "5.2 vs 5.2" is banal filler — stay silent
  // (analysis-quality: technically correct but banal is a defect).
  if (Number(higherAvg.toFixed(1)) >= Number(ownAvg.toFixed(1)))
    return undefined;

  const target = Math.round(higherAvg);
  if (playerDeaths <= target) return undefined;

  // No thousands separators: "n=4210" — a comma would break the narrative
  // gate's number tracing when the LLM rephrases the token.
  const higherLabel = bracketPairLabel(higherPair);
  const m = lessonMessages[locale];
  return {
    why: m.bracketComparisonWhy(
      higherLabel,
      higherAvg.toFixed(1),
      higherSample,
      bracketPairLabel(bracket),
      ownAvg.toFixed(1),
      ownSample,
      playerDeaths,
    ),
    action: m.bracketComparisonAction(target, higherLabel),
    source: "bracket-comparison",
  };
}
