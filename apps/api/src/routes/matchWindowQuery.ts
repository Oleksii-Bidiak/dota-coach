import { z } from "zod";

/**
 * D-07's page-wide window (07.1-04, ROADMAP criterion 8) as a QUERY
 * contract — optional, and bounded. Absent (neither `from` nor `to`) means
 * «the whole match», the byte-identical shipped behaviour.
 *
 * **Shared by every detail route rather than copied into each, and that is a
 * correctness argument rather than a tidiness one** (07.1-07 Task 4). Since
 * the founder's 2026-09-11 ruling the tabs, the lens and the window live in
 * ONE pinned band: the reader drags one slider and whichever view is open
 * receives the result. Two definitions of the bound would mean the same
 * slider position is accepted on «Ефекти» and refused on «Шкода» — one
 * control that behaves differently depending on which tab is underneath it,
 * which is the exact thing a single band exists to stop.
 *
 * The rule of three normally says duplicate at the second use and extract at
 * the third (`.claude/rules/code-quality.md`). It is cleared here the same
 * way `abilityMatrix.ts` clears it: the ROADMAP commits the third consumer
 * in writing («Лікування», 07.1-08) and the shape is not a guess about what
 * they will need — `07.1-07-PLAN.md` requires damage to take «the same
 * `from`/`to` pair `effects` already takes, with the same zod validation».
 * «The same» is only provable if there is one of it.
 *
 * The bounds below are a coarse SANITY check, not a game constant
 * (`.claude/rules/analysis-quality.md` category 3 — a calibrated threshold,
 * not a fact about Dota): no real match runs 4 hours and no pre-horn
 * strategy period runs 10 minutes, so a value outside `[-600, 14_400]`
 * is a malformed request (a typo, an overflowed timestamp) refused at the
 * boundary rather than carried into the clip. `clipSpanToWindow` itself
 * would answer any such value safely (never throws), but a value this
 * obviously wrong is a better 400 than a silent, confusing empty table.
 */
const MIN_WINDOW_SECONDS = -600;
const MAX_WINDOW_SECONDS = 14_400;

export const matchWindowQuerySchema = z
  .object({
    from: z.coerce
      .number()
      .min(MIN_WINDOW_SECONDS)
      .max(MAX_WINDOW_SECONDS)
      .optional(),
    to: z.coerce
      .number()
      .min(MIN_WINDOW_SECONDS)
      .max(MAX_WINDOW_SECONDS)
      .optional(),
  })
  .refine(
    (value) =>
      value.from === undefined ||
      value.to === undefined ||
      value.from <= value.to,
    {
      // `clipSpanToWindow` answers an inverted window safely (no overlap for
      // any span), but a silent empty table is a worse answer to the reader
      // than a 400 that names the mistake.
      message: "from must not be after to",
      path: ["from"],
    },
  );

/**
 * The window a service takes, or `undefined` for the whole match.
 *
 * **The untouched-slider rule lives HERE, in one place.** Neither bound
 * present means the request is the byte-identical unwindowed one — never the
 * match's own full bounds dressed up as a window, which would make an
 * untouched slider produce a different query key and a second fetch of the
 * same answer.
 */
export function matchWindowFrom(query: {
  from?: number;
  to?: number;
}): { fromSeconds?: number; toSeconds?: number } | undefined {
  if (query.from === undefined && query.to === undefined) return undefined;
  return { fromSeconds: query.from, toSeconds: query.to };
}
