/**
 * The four meanings, and the classes that carry them.
 *
 * Extracted on the third duplication, not the second (`.claude/rules/
 * code-quality.md`): the same text-ink map had appeared in `StatCell`,
 * `Callout` and `Input` by the time this file existed. The point is not brevity
 * — it is that two warnings can no longer end up different colours because
 * someone typed the map out again slightly differently.
 *
 * The class strings must stay LITERAL here. Tailwind scans source files for
 * names it can see; a map built from a template string would emit nothing, and
 * only a production build would notice.
 */
export type Tone = "positive" | "negative" | "attention" | "neutral";

/** The ink a tone speaks in. */
export const TONE_TEXT: Record<Tone, string> = {
  positive: "text-positive",
  negative: "text-negative",
  attention: "text-attention",
  neutral: "text-neutral",
};

/** The line a tone draws. */
export const TONE_BORDER: Record<Tone, string> = {
  positive: "border-positive-line",
  negative: "border-negative-line",
  attention: "border-attention-line",
  neutral: "border-neutral-line",
};

/** The surface a tone fills. */
export const TONE_FILL: Record<Tone, string> = {
  positive: "bg-positive-fill",
  negative: "bg-negative-fill",
  attention: "bg-attention-fill",
  neutral: "bg-neutral-fill",
};

/** The tone's ink as a SURFACE — the chronology axis marker (SPEC-0075). */
export const TONE_MARK_BG: Record<Tone, string> = {
  positive: "bg-positive",
  negative: "bg-negative",
  attention: "bg-attention",
  neutral: "bg-neutral",
};

/** The tone's line as a SURFACE — the axis rail segment (SPEC-0075). */
export const TONE_LINE_BG: Record<Tone, string> = {
  positive: "bg-positive-line",
  negative: "bg-negative-line",
  attention: "bg-attention-line",
  neutral: "bg-neutral-line",
};
