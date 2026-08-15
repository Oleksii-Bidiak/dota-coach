/**
 * Render-ref vocabulary (SPEC-0031 / ADR-0011) — pure types, no imports, so
 * `domain/report.ts` can carry refs without a cycle through the renderer.
 * A ref describes WHERE a template string comes from (catalog key + locale-
 * neutral args, composites, committed bilingual card content, literals);
 * `analysis/render.ts` owns turning one into text.
 */

export type CatalogId =
  | "detector"
  | "analyze"
  | "lesson"
  | "progress"
  // SPEC-0032. Registered for completeness of the catalog set, and NOT used
  // through a ref today: the block's strings take no locale-neutral args, so
  // a ref would carry a catalog key and nothing else. `renderStoryEngagement`
  // looks the catalog up directly — same re-render-per-locale guarantee, one
  // indirection less. Named here because three comments once claimed the ref
  // path was in use and it never was.
  | "story";

/** Ref-valued argument, wrapped so it can never be confused with a plain
 * object argument (e.g. a responders list). */
export interface RefArg {
  $ref: RenderRef;
}

export type RenderArg =
  | string
  | number
  | boolean
  | null
  | undefined
  | RefArg
  | readonly unknown[]
  | Record<string, unknown>;

export type RenderRef =
  | { msg: CatalogId; key: string; args?: RenderArg[] }
  | { concat: RenderRef[]; sep?: string }
  | { card: string; field: "why" | "action" }
  // Committed bilingual EPISODE-RULE content by rule id (SPEC-0070) — the
  // `{card}` mechanism applied to the knowledge base. Same tombstone
  // consequence: a rule that ever shipped is append-only, because persisted
  // reports hold these refs and `renderRef` throws on an unknown id.
  | { rule: string; field: "why" | "action" }
  | { lit: string };

/**
 * The refs a report's strings were rendered from — internal plumbing,
 * stripped before serving/judging so the outward `Report` is unchanged.
 */
export interface InsightRenderRefs {
  title: RenderRef;
  evidence: RenderRef;
  lessonWhy?: RenderRef;
  lessonAction?: RenderRef;
}
