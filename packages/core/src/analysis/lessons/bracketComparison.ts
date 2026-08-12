import type { Bracket } from "../../domain/player";
import { bracketPairLabel, bracketPairUp } from "../../domain/player";
import type { Locale } from "../../i18n/locale";
import { benchmarkAtMinute, type HeroBenchmark } from "../benchmark";
import type { RenderedLesson } from "../detectors";
import { formatMatchClock } from "../phases";
import { refRenderer } from "../render";

/** Both aggregates need this many matches behind them (SPEC-0005 §3). */
const MIN_SAMPLE = 100;

/**
 * Synthesizes the higher-bracket comparison lesson for the deaths finding
 * (SPEC-0005 §3, full-lesson form per founder decision 2026-07-13):
 * why = direction with BOTH sample sizes, action = a concrete target taken
 * from the higher pair's average. Phrasing is direction, never cause — no
 * "because", no invented reasons.
 *
 * Every number here is read AT `minute` (SPEC-0009 §E): the vendor aggregate is
 * cumulative-at-a-minute, so comparing a whole-game death total against it
 * measured a 50-minute game against a 35-minute benchmark and systematically
 * told players they die more than their bracket.
 *
 * Silent (undefined) when: there is no rank on record, the player is already
 * in the top pair, either benchmark is missing that minute or its deaths
 * average, either sample AT THAT MINUTE is under 100, the two pools are not
 * the same kind of population, or the player is not actually behind the
 * higher pair's average — a lesson must point somewhere real.
 */
export function bracketComparisonLesson(
  playerDeaths: number,
  minute: number,
  bracket: Bracket | undefined,
  ownBenchmark: HeroBenchmark | undefined,
  higherBenchmark: HeroBenchmark | undefined,
  locale: Locale = "en",
): RenderedLesson | undefined {
  // No rank on record ⇒ no pair to point one up from (SPEC-0054). This is the
  // same silence the top pair already gets, one line above.
  if (bracket === undefined) return undefined;
  const higherPair = bracketPairUp(bracket);
  if (higherPair === undefined) return undefined; // top pair — silence
  if (ownBenchmark === undefined || higherBenchmark === undefined)
    return undefined;

  // Pool symmetry: comparing a role-filtered pool against an all-roles pool
  // would put two different populations in one sentence.
  if (ownBenchmark.role !== higherBenchmark.role) return undefined;

  const own = benchmarkAtMinute(ownBenchmark, minute);
  const higher = benchmarkAtMinute(higherBenchmark, minute);
  const ownAvg = own?.deaths;
  const higherAvg = higher?.deaths;
  if (ownAvg === undefined || higherAvg === undefined) return undefined;
  const ownSample = own?.matchCount;
  const higherSample = higher?.matchCount;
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
  const clock = formatMatchClock(minute * 60);
  const r = refRenderer("lesson", locale);
  return {
    why: r(
      "bracketComparisonWhy",
      higherLabel,
      higherAvg.toFixed(1),
      higherSample,
      bracketPairLabel(bracket),
      ownAvg.toFixed(1),
      ownSample,
      playerDeaths,
      clock,
    ),
    action: r("bracketComparisonAction", target, higherLabel, clock),
    source: "bracket-comparison",
  };
}
