/**
 * The caster-relation colour axis (07.1-06.1 Task 3, founder ruling
 * 2026-09-05, item 2) — «червони(негативні/ворожі) ефекти і зелений(свої
 * союзні)», read structurally: enemy-cast reads red, self- and ally-cast
 * read green. This is NOT polarity and NOT a fifth tone
 * (`packages/ui/CLAUDE.md` § The token layer — four is the ceiling): it is a
 * SECOND AXIS, keyed on WHO cast an effect rather than on a verdict about it.
 * D-05's polarity refusal is unaffected — nothing here claims an effect
 * helped or hurt, only who applied it. `theme.css`'s own `--color-relation-*`
 * tokens carry the same doc comment.
 *
 * `CasterRelation` is declared LOCALLY, not imported from `@dotacoach/core`:
 * `packages/ui` has no dependency on core (`.claude/rules/core-portability.md`
 * / `packages/ui/CLAUDE.md`), and gaining one to borrow a three-member union
 * would be the portability seam leaking for nothing.
 *
 * The four maps below carry LITERAL class strings, for the same
 * Tailwind-scanning reason `tones.ts` states about itself — a map built from
 * a template string would emit nothing, and only a production build would
 * notice. `self` and `ally` both resolve to the FRIENDLY classes; `enemy`
 * resolves to the enemy ones.
 *
 * Withheld from `index.ts`, exactly as `tones.ts` is (see the comment there):
 * a caller that can import this map is a caller that can pick its own
 * colour. `RelationValue` and `RelationBreakdown` are the only places these
 * classes ever reach a screen (07.1-06.5 Task 2 — `RelationPanel`, the
 * original third consumer, is deleted: a merged table has no per-panel
 * region left to colour, only per-cell and per-breakdown-row values).
 */
export type CasterRelation = "self" | "ally" | "enemy";

/** The ink a relation speaks in. */
export const RELATION_TEXT: Record<CasterRelation, string> = {
  self: "text-relation-friendly",
  ally: "text-relation-friendly",
  enemy: "text-relation-enemy",
};

/** The line a relation draws. */
export const RELATION_LINE: Record<CasterRelation, string> = {
  self: "border-relation-friendly-line",
  ally: "border-relation-friendly-line",
  enemy: "border-relation-enemy-line",
};

/** The subdued surface a relation fills — `tones.ts`'s `TONE_FILL` shape. */
export const RELATION_FILL: Record<CasterRelation, string> = {
  self: "bg-relation-friendly-fill",
  ally: "bg-relation-friendly-fill",
  enemy: "bg-relation-enemy-fill",
};

/** The relation's ink as a SATURATED surface — a filled bar or mark, `tones.ts`'s `TONE_MARK_BG` shape. */
export const RELATION_BAR_BG: Record<CasterRelation, string> = {
  self: "bg-relation-friendly",
  ally: "bg-relation-friendly",
  enemy: "bg-relation-enemy",
};
