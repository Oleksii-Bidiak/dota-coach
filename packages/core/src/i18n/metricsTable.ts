import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * Metrics-table content strings (SPEC-0071 §B) — the aggregate label and the
 * coverage line, the two sentences that carry numbers. Column headers reuse
 * `focusMessages.metricLabel`; screen chrome stays in `apps/web/src/i18n.tsx`
 * (the SPEC-0016/0017 split).
 */
export interface MetricsTableMessages {
  /** «медіана 4.5 · n=23» — always the sample beside the number. */
  aggregate: (value: string, n: number) => string;
  /** Names a metric the stored rows only partially carry. */
  coverage: (label: string, carrying: number, total: number) => string;
}

const gamesUk = (n: number): string => ukPlural(n, "гри", "ігор", "ігор");

export const metricsTableMessages: Record<Locale, MetricsTableMessages> = {
  en: {
    aggregate: (value, n) => `median ${value} · n=${n}`,
    coverage: (label, carrying, total) =>
      `${label}: data in ${carrying} of ${total} games`,
  },
  uk: {
    aggregate: (value, n) => `медіана ${value} · n=${n}`,
    coverage: (label, carrying, total) =>
      `${label}: дані є у ${carrying} з ${total} ${gamesUk(total)}`,
  },
};
