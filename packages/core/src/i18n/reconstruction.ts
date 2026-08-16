import type { Locale } from "./locale";

/**
 * Mark labels for the episode reconstruction (SPEC-0072 §A). A closed
 * vocabulary — widening the mark kinds is a spec change, and the label
 * catalog failing to name a kind is a compile error, not a blank pin.
 */
export type ReconstructionMarkKind = "death" | "burst-start";

const LABELS: Record<Locale, Record<ReconstructionMarkKind, string>> = {
  en: { death: "death", "burst-start": "burst start" },
  uk: { death: "смерть", "burst-start": "початок вибуху" },
};

export function reconstructionMarkLabel(
  kind: ReconstructionMarkKind,
  locale: Locale,
): string {
  return LABELS[locale][kind];
}
