import { BudgetExhaustedError } from "../budget/callBudget";
import { MaxCallsReachedError } from "./meteredFetch";

/**
 * A run that hits its per-run call ceiling or the daily vendor budget stops
 * cleanly: whatever was stored stays stored, and the next run resumes from
 * there. Anything else is a real error and must surface.
 *
 * One home for the classification every corpus CLI carried its own copy of
 * (rule of three crossed at the fourth copy — code-reviewer finding on
 * SPEC-0026). Generic over the summary so each CLI keeps its own summary
 * type and `stoppedEarly` union: the helper only ever adds the two stop
 * reasons every run shares. Vendor-specific stops (publicIngest's
 * RATE_LIMITED) stay at their call site, checked BEFORE delegating here.
 */
export function stopOrThrow<S>(
  error: unknown,
  summary: S,
  log: (message: string) => void,
): S & { stoppedEarly: "max-calls" | "budget" } {
  if (error instanceof MaxCallsReachedError) {
    log(error.message);
    return { ...summary, stoppedEarly: "max-calls" };
  }
  if (error instanceof BudgetExhaustedError) {
    log(error.message);
    return { ...summary, stoppedEarly: "budget" };
  }
  throw error;
}
