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
  // SPEC-0032: the story-engagement block renders from refs like everything
  // else, so a locale switch re-renders it instead of replaying stored prose.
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
