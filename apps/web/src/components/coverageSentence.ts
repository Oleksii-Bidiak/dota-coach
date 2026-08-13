import type { MyCoverage } from "../api";
import type { UiStrings } from "../i18n";

/**
 * The three honest coverage states (SPEC-0036 §f). Not entitled comes first:
 * without a subscription the numbers are not a measurement of anything, they
 * are just how much of the corpus happens to overlap with this account.
 *
 * Its own module because two screens say this sentence — the account panel and
 * the subscription surface — and a coverage line that drifts between them would
 * be two different answers to the same question.
 *
 * **A deliberate exception to the rule of three, not an oversight** (code
 * review, 2026-08-13): this was extracted on the SECOND consumer. The rule
 * guards against inventing an abstraction from one use; the risk here is the
 * opposite one, two screens quietly disagreeing about a user's coverage. Do not
 * re-inline it by reading the rule literally.
 */
export function coverageSentence(coverage: MyCoverage, t: UiStrings): string {
  if (!coverage.entitled) return t.coverageNotEntitled;
  if (coverage.status === "no-data")
    return t.coverageNoData(coverage.windowDays);
  return t.coverageLine(
    coverage.captured!,
    coverage.inWindow!,
    coverage.pct!,
    coverage.windowDays,
  );
}
